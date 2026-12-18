"""Regression models and leakage-free nested group cross-validation runner.

Supported models (CPU-only, classic ML regression):
1. ``baseline_single_peak``: 1-feature Linear Regression using ``peak_current_a``.
2. ``linear_regression_multifeature``: Multivariate Linear Regression.
3. ``svr_rbf``: Support Vector Regression with RBF kernel.
4. ``random_forest``: Random Forest Regressor.
5. ``extra_trees``: Extra Trees Regressor.

All cross-sample preprocessing (``CVSignalPreprocessor`` grid bounds and
``StandardScaler``) and hyperparameter tuning (inner group CV) are executed
strictly inside each outer training fold (split first, fit later).
"""

from __future__ import annotations

import warnings
from dataclasses import dataclass
from typing import Any, Literal

import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.ensemble import ExtraTreesRegressor, RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import GridSearchCV
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVR

from nitrit.features import (
    extract_curve_features,
    extract_peak_features,
)
from nitrit.io import validate_cv_dataframe
from nitrit.preprocess import BaselineMethod, BranchMode, CVSignalPreprocessor
from nitrit.splits import ValidationStrategy, generate_group_splits

ModelName = Literal[
    "baseline_single_peak",
    "linear_regression_multifeature",
    "svr_rbf",
    "random_forest",
    "extra_trees",
]
FeatureRepresentation = Literal["single_peak", "peak", "curve"]


@dataclass(frozen=True)
class ModelSpec:
    """Specification for a regression pipeline and its default tuning grid."""

    name: ModelName
    pipeline: Pipeline
    param_grid: dict[str, list[Any]]
    default_feature_representation: FeatureRepresentation


@dataclass(frozen=True)
class ModelCVResult:
    """Out-of-fold predictions and metadata from a group-CV experiment."""

    model_name: ModelName
    feature_representation: FeatureRepresentation
    baseline_method: BaselineMethod
    data_origin: str
    resolved_outer_strategy: ValidationStrategy
    n_folds: int
    curve_ids: list[str]
    groups: np.ndarray
    y_true: np.ndarray
    y_pred: np.ndarray
    fold_assignments: np.ndarray
    best_params_per_fold: list[dict[str, Any]]
    feature_names: list[str]


def get_model_spec(
    model_name: ModelName,
    *,
    random_state: int = 42,
    param_grid_override: dict[str, list[Any]] | None = None,
) -> ModelSpec:
    """Construct a leakage-safe ``Pipeline`` and tuning grid for ``model_name``."""
    if model_name == "baseline_single_peak":
        estimator: Any = LinearRegression()
        default_grid: dict[str, list[Any]] = {}
        default_rep: FeatureRepresentation = "single_peak"
    elif model_name == "linear_regression_multifeature":
        estimator = LinearRegression()
        default_grid = {}
        default_rep = "curve"
    elif model_name == "svr_rbf":
        estimator = SVR(kernel="rbf")
        default_grid = {
            "regressor__C": [0.1, 1.0, 10.0, 100.0],
            "regressor__gamma": ["scale", "auto", 0.01, 0.1],
            "regressor__epsilon": [0.01, 0.1, 0.5],
        }
        default_rep = "curve"
    elif model_name == "random_forest":
        estimator = RandomForestRegressor(random_state=random_state, n_jobs=1)
        default_grid = {
            "regressor__n_estimators": [100, 200],
            "regressor__max_depth": [None, 5, 10],
            "regressor__min_samples_leaf": [1, 2],
        }
        default_rep = "curve"
    elif model_name == "extra_trees":
        estimator = ExtraTreesRegressor(random_state=random_state, n_jobs=1)
        default_grid = {
            "regressor__n_estimators": [100, 200],
            "regressor__max_depth": [None, 5, 10],
            "regressor__min_samples_leaf": [1, 2],
        }
        default_rep = "curve"
    else:
        raise ValueError(f"Unsupported model_name '{model_name}'.")

    pipeline = Pipeline(
        steps=[
            ("scaler", StandardScaler()),
            ("regressor", estimator),
        ]
    )

    if param_grid_override is not None:
        param_grid = {
            (k if k.startswith("regressor__") else f"regressor__{k}"): v
            for k, v in param_grid_override.items()
        }
    else:
        param_grid = default_grid

    return ModelSpec(
        name=model_name,
        pipeline=pipeline,
        param_grid=param_grid,
        default_feature_representation=default_rep,
    )


def fit_with_group_tuning(
    pipeline: Pipeline,
    param_grid: dict[str, list[Any]],
    X_train: np.ndarray,
    y_train: np.ndarray,
    groups_train: np.ndarray,
    *,
    inner_strategy: ValidationStrategy = "group_kfold",
    inner_n_splits: int = 3,
    n_jobs: int = 1,
) -> tuple[Pipeline, dict[str, Any]]:
    """Fit ``pipeline`` on training data with optional inner group-CV hyperparameter tuning."""
    base_pipe = clone(pipeline)
    unique_groups = np.unique(groups_train)

    if not param_grid:
        base_pipe.fit(X_train, y_train)
        return base_pipe, {}

    if len(unique_groups) < 2:
        warnings.warn(
            "Fewer than 2 groups in outer training fold; skipping inner CV tuning "
            "and fitting default hyperparameters.",
            UserWarning,
            stacklevel=2,
        )
        base_pipe.fit(X_train, y_train)
        return base_pipe, {}

    inner_plan = generate_group_splits(
        groups_train,
        strategy=inner_strategy,
        n_splits=inner_n_splits,
        fallback_strategy="leave_one_group_out",
    )
    search = GridSearchCV(
        estimator=base_pipe,
        param_grid=param_grid,
        cv=inner_plan.folds,
        scoring="neg_root_mean_squared_error",
        n_jobs=n_jobs,
        refit=True,
    )
    search.fit(X_train, y_train)
    return search.best_estimator_, dict(search.best_params_)


def filter_by_scan_rate(
    df: pd.DataFrame,
    scan_rate_v_s: float,
    *,
    atol: float = 1e-9,
) -> pd.DataFrame:
    """Filter a validated CV DataFrame to a single scan rate (V/s)."""
    if scan_rate_v_s <= 0.0 or not np.isfinite(scan_rate_v_s):
        raise ValueError("scan_rate_v_s must be a finite positive number (> 0).")
    if "scan_rate_v_s" not in df.columns:
        raise ValueError(
            "Cannot filter by scan_rate_v_s because column 'scan_rate_v_s' is missing."
        )
    mask = np.isclose(
        df["scan_rate_v_s"].to_numpy(dtype=float),
        float(scan_rate_v_s),
        atol=atol,
        rtol=0.0,
    )
    filtered = df.loc[mask].copy()
    if filtered.empty:
        available = sorted(float(v) for v in df["scan_rate_v_s"].unique())
        raise ValueError(
            f"No curves found for scan_rate_v_s={scan_rate_v_s}. "
            f"Available scan rates: {available}."
        )
    return filtered


def _extract_feature_matrix(
    currents_a: np.ndarray,
    potential_grid_v: np.ndarray,
    representation: FeatureRepresentation,
    peak_window_v: tuple[float, float] | None,
    scan_rates_v_s: np.ndarray | None = None,
) -> tuple[np.ndarray, list[str]]:
    """Convert preprocessed curve matrix into the requested ML feature matrix."""
    if representation == "single_peak":
        peak_df = extract_peak_features(
            currents_a, potential_grid_v, peak_window_v=peak_window_v
        )
        return peak_df[["peak_current_a"]].to_numpy(dtype=float), ["peak_current_a"]
    if representation == "peak":
        peak_df = extract_peak_features(
            currents_a,
            potential_grid_v,
            peak_window_v=peak_window_v,
            scan_rates_v_s=scan_rates_v_s,
        )
        return peak_df.to_numpy(dtype=float), list(peak_df.columns)
    if representation == "curve":
        curve_df = extract_curve_features(
            currents_a,
            potential_grid_v,
            scan_rates_v_s=scan_rates_v_s,
        )
        return curve_df.to_numpy(dtype=float), list(curve_df.columns)
    raise ValueError(f"Unsupported feature_representation '{representation}'.")


def run_group_cv_experiment(
    df: pd.DataFrame,
    *,
    model_name: ModelName,
    group_column: str = "electrode_id",
    strategy: ValidationStrategy = "group_kfold",
    n_splits: int = 5,
    fallback_strategy: ValidationStrategy = "leave_one_group_out",
    nested_cv: bool = True,
    inner_strategy: ValidationStrategy = "group_kfold",
    inner_n_splits: int = 3,
    feature_representation: FeatureRepresentation | None = None,
    branch: BranchMode = "forward",
    n_points: int = 200,
    potential_min_v: float | None = None,
    potential_max_v: float | None = None,
    baseline_method: BaselineMethod = "none",
    airpls_lam: float = 1_000_000.0,
    peak_window_v: tuple[float, float] | None = None,
    scan_rate_filter_v_s: float | None = None,
    include_scan_rate_feature: bool = False,
    random_state: int = 42,
    param_grid_override: dict[str, list[Any]] | None = None,
) -> ModelCVResult:
    """Run leakage-free outer group CV (and optional inner tuning) on a CV dataset."""
    validated = validate_cv_dataframe(df)
    if scan_rate_filter_v_s is not None:
        validated = filter_by_scan_rate(validated, scan_rate_filter_v_s)
    if group_column not in validated.columns:
        raise ValueError(f"group_column '{group_column}' not found in dataset.")

    spec = get_model_spec(
        model_name,
        random_state=random_state,
        param_grid_override=param_grid_override,
    )
    resolved_rep = feature_representation or spec.default_feature_representation
    if model_name == "baseline_single_peak" and resolved_rep != "single_peak":
        raise ValueError(
            "baseline_single_peak requires feature_representation='single_peak'."
        )
    if include_scan_rate_feature:
        if model_name == "baseline_single_peak":
            raise ValueError(
                "baseline_single_peak cannot include scan_rate_v_s (single-feature baseline)."
            )
        if "scan_rate_v_s" not in validated.columns:
            raise ValueError(
                "include_scan_rate_feature=True requires column 'scan_rate_v_s' in dataset."
            )

    curve_meta = (
        validated.groupby("curve_id", sort=False)
        .first()
        .reset_index()[["curve_id", "concentration_uM", group_column, "data_origin"]]
    )
    curve_ids = curve_meta["curve_id"].astype(str).tolist()
    y_all = curve_meta["concentration_uM"].to_numpy(dtype=float)
    groups_all = curve_meta[group_column].astype(str).to_numpy()
    data_origin = str(curve_meta["data_origin"].iloc[0])

    outer_plan = generate_group_splits(
        groups_all,
        strategy=strategy,
        n_splits=n_splits,
        fallback_strategy=fallback_strategy,
    )

    y_pred_oof = np.full(len(curve_ids), np.nan, dtype=float)
    fold_assignments = np.full(len(curve_ids), -1, dtype=int)
    best_params_per_fold: list[dict[str, Any]] = []
    feature_names: list[str] = []

    for fold_idx, (train_idx, test_idx) in enumerate(outer_plan.folds):
        train_ids = set(np.asarray(curve_ids, dtype=object)[train_idx].tolist())
        test_ids = set(np.asarray(curve_ids, dtype=object)[test_idx].tolist())

        train_df = validated[validated["curve_id"].isin(train_ids)].copy()
        test_df = validated[validated["curve_id"].isin(test_ids)].copy()

        # Split first, fit later: fit preprocessor strictly on train_df.
        prep = CVSignalPreprocessor(
            branch=branch,
            n_points=n_points,
            potential_min_v=potential_min_v,
            potential_max_v=potential_max_v,
            baseline_method=baseline_method,
            airpls_lam=airpls_lam,
        ).fit(train_df)

        train_bundle = prep.transform_to_bundle(train_df)
        test_bundle = prep.transform_to_bundle(test_df)

        train_sr = (
            train_bundle.metadata["scan_rate_v_s"].to_numpy(dtype=float)
            if include_scan_rate_feature
            else None
        )
        test_sr = (
            test_bundle.metadata["scan_rate_v_s"].to_numpy(dtype=float)
            if include_scan_rate_feature
            else None
        )

        X_train, feat_names = _extract_feature_matrix(
            train_bundle.currents_a,
            train_bundle.potential_grid_v,
            resolved_rep,
            peak_window_v,
            scan_rates_v_s=train_sr,
        )
        X_test, _ = _extract_feature_matrix(
            test_bundle.currents_a,
            test_bundle.potential_grid_v,
            resolved_rep,
            peak_window_v,
            scan_rates_v_s=test_sr,
        )
        feature_names = feat_names

        y_train = train_bundle.metadata["concentration_uM"].to_numpy(dtype=float)
        groups_train = train_bundle.metadata[group_column].astype(str).to_numpy()

        if nested_cv:
            fitted_pipe, best_params = fit_with_group_tuning(
                spec.pipeline,
                spec.param_grid,
                X_train,
                y_train,
                groups_train,
                inner_strategy=inner_strategy,
                inner_n_splits=inner_n_splits,
            )
        else:
            fitted_pipe = clone(spec.pipeline).fit(X_train, y_train)
            best_params = {}

        preds_test = fitted_pipe.predict(X_test)
        test_id_to_pred = dict(zip(test_bundle.curve_ids, preds_test, strict=True))

        for idx in test_idx:
            cid = curve_ids[idx]
            y_pred_oof[idx] = float(test_id_to_pred[cid])
            fold_assignments[idx] = fold_idx

        best_params_per_fold.append(best_params)

    if not np.isfinite(y_pred_oof).all():
        raise RuntimeError("Out-of-fold predictions contain missing or non-finite values.")

    return ModelCVResult(
        model_name=model_name,
        feature_representation=resolved_rep,
        baseline_method=baseline_method,
        data_origin=data_origin,
        resolved_outer_strategy=outer_plan.resolved_strategy,
        n_folds=outer_plan.n_folds,
        curve_ids=curve_ids,
        groups=groups_all,
        y_true=y_all,
        y_pred=y_pred_oof,
        fold_assignments=fold_assignments,
        best_params_per_fold=best_params_per_fold,
        feature_names=feature_names,
    )
