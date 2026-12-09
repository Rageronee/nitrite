"""Model explainability (SHAP) and negative-control permutation testing.

Methodological notes:
- SHAP values are computed on the exact scaled feature space seen by the
  regressor (by applying ``fitted_pipeline.named_steps['scaler'].transform``
  to both background and explanation samples).
- Background samples MUST come from the training fold only.
- Adjacent potential points in a CV curve are strongly correlated (collinear);
  SHAP attributions should therefore be interpreted by potential region rather
  than treating individual adjacent points as independent causal factors.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np
import pandas as pd
import shap
from sklearn.ensemble import ExtraTreesRegressor, RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.pipeline import Pipeline

from nitrit.evaluate import compute_regression_metrics
from nitrit.io import validate_cv_dataframe
from nitrit.models import FeatureRepresentation, ModelName, run_group_cv_experiment
from nitrit.preprocess import BaselineMethod, BranchMode
from nitrit.splits import ValidationStrategy

COLLINEARITY_LIMITATION_NOTE = (
    "Potential-grid features in Cyclic Voltammetry are strongly correlated across "
    "adjacent potentials. SHAP attributions reflect model-internal feature usage "
    "and should be interpreted at the level of electrochemical redox potential "
    "regions rather than isolated individual points."
)


@dataclass(frozen=True)
class ShapExplanation:
    """Structured SHAP attribution results for a fitted regression pipeline."""

    explainer_type: str
    feature_names: list[str]
    shap_values: np.ndarray
    base_values: np.ndarray
    mean_abs_shap: pd.Series
    limitations_note: str = COLLINEARITY_LIMITATION_NOTE


@dataclass(frozen=True)
class PermutationControlResult:
    """Negative control comparing real-label CV performance against permuted labels."""

    model_name: ModelName
    real_r2: float
    real_rmse: float
    permuted_r2_scores: list[float]
    permuted_rmse_scores: list[float]
    mean_permuted_r2: float
    mean_permuted_rmse: float
    empirical_p_value_rmse: float


def compute_shap_values(
    fitted_pipeline: Pipeline,
    X_background: np.ndarray,
    X_explain: np.ndarray,
    feature_names: list[str],
    *,
    max_background: int = 50,
    kernel_nsamples: int = 100,
    random_state: int = 42,
) -> ShapExplanation:
    """Compute SHAP attributions consistent with the fitted pipeline's scaler."""
    if "scaler" not in fitted_pipeline.named_steps or "regressor" not in fitted_pipeline.named_steps:
        raise ValueError(
            "fitted_pipeline must contain 'scaler' and 'regressor' named steps."
        )

    X_bg = np.asarray(X_background, dtype=float)
    X_exp = np.asarray(X_explain, dtype=float)
    if X_bg.ndim != 2 or X_exp.ndim != 2:
        raise ValueError("X_background and X_explain must be 2D arrays.")
    if X_bg.shape[1] != len(feature_names) or X_exp.shape[1] != len(feature_names):
        raise ValueError("Feature count must match length of feature_names.")

    scaler = fitted_pipeline.named_steps["scaler"]
    regressor = fitted_pipeline.named_steps["regressor"]

    X_bg_scaled = scaler.transform(X_bg)
    X_exp_scaled = scaler.transform(X_exp)

    if len(X_bg_scaled) > max_background:
        rng = np.random.default_rng(random_state)
        sub_idx = rng.choice(len(X_bg_scaled), size=max_background, replace=False)
        X_bg_scaled = X_bg_scaled[sub_idx]

    if isinstance(regressor, LinearRegression):
        explainer: Any = shap.LinearExplainer(regressor, X_bg_scaled)
        raw_shap = explainer.shap_values(X_exp_scaled)
        base_vals = np.broadcast_to(
            np.asarray(explainer.expected_value, dtype=float),
            (len(X_exp_scaled),),
        ).copy()
        explainer_type = "LinearExplainer"
    elif isinstance(regressor, RandomForestRegressor | ExtraTreesRegressor):
        explainer = shap.TreeExplainer(regressor)
        raw_shap = explainer.shap_values(X_exp_scaled)
        base_vals = np.broadcast_to(
            np.asarray(explainer.expected_value, dtype=float).ravel()[0],
            (len(X_exp_scaled),),
        ).copy()
        explainer_type = "TreeExplainer"
    else:
        bg_summary = (
            shap.kmeans(X_bg_scaled, min(10, len(X_bg_scaled)))
            if len(X_bg_scaled) > 10
            else X_bg_scaled
        )
        explainer = shap.KernelExplainer(regressor.predict, bg_summary)
        raw_shap = explainer.shap_values(X_exp_scaled, nsamples=kernel_nsamples, silent=True)
        base_vals = np.broadcast_to(
            np.asarray(explainer.expected_value, dtype=float).ravel()[0],
            (len(X_exp_scaled),),
        ).copy()
        explainer_type = "KernelExplainer"

    shap_arr = np.asarray(raw_shap, dtype=float)
    if shap_arr.ndim == 1:
        shap_arr = shap_arr.reshape(-1, len(feature_names))

    mean_abs = pd.Series(
        np.mean(np.abs(shap_arr), axis=0),
        index=feature_names,
        name="mean_abs_shap",
    ).sort_values(ascending=False)

    return ShapExplanation(
        explainer_type=explainer_type,
        feature_names=list(feature_names),
        shap_values=shap_arr,
        base_values=base_vals,
        mean_abs_shap=mean_abs,
    )


def run_permutation_control(
    df: pd.DataFrame,
    *,
    model_name: ModelName,
    n_permutations: int = 5,
    group_column: str = "electrode_id",
    strategy: ValidationStrategy = "group_kfold",
    n_splits: int = 5,
    fallback_strategy: ValidationStrategy = "leave_one_group_out",
    nested_cv: bool = False,
    feature_representation: FeatureRepresentation | None = None,
    branch: BranchMode = "forward",
    n_points: int = 100,
    baseline_method: BaselineMethod = "none",
    random_state: int = 42,
    param_grid_override: dict[str, list[Any]] | None = None,
) -> PermutationControlResult:
    """Run negative-control target permutation test using the full leakage-free CV pipeline."""
    if n_permutations < 1:
        raise ValueError("n_permutations must be >= 1.")

    validated = validate_cv_dataframe(df)
    real_res = run_group_cv_experiment(
        validated,
        model_name=model_name,
        group_column=group_column,
        strategy=strategy,
        n_splits=n_splits,
        fallback_strategy=fallback_strategy,
        nested_cv=nested_cv,
        feature_representation=feature_representation,
        branch=branch,
        n_points=n_points,
        baseline_method=baseline_method,
        random_state=random_state,
        param_grid_override=param_grid_override,
    )
    real_metrics = compute_regression_metrics(real_res.y_true, real_res.y_pred)

    curve_concs = (
        validated.groupby("curve_id", sort=False)["concentration_uM"].first()
    )
    curve_ids = curve_concs.index.to_numpy()
    orig_values = curve_concs.to_numpy(dtype=float)

    rng = np.random.default_rng(random_state)
    perm_r2: list[float] = []
    perm_rmse: list[float] = []

    for _ in range(n_permutations):
        shuffled_values = rng.permutation(orig_values)
        mapping = dict(zip(curve_ids, shuffled_values, strict=True))
        perm_df = validated.copy()
        perm_df["concentration_uM"] = perm_df["curve_id"].map(mapping).astype(float)

        perm_res = run_group_cv_experiment(
            perm_df,
            model_name=model_name,
            group_column=group_column,
            strategy=strategy,
            n_splits=n_splits,
            fallback_strategy=fallback_strategy,
            nested_cv=nested_cv,
            feature_representation=feature_representation,
            branch=branch,
            n_points=n_points,
            baseline_method=baseline_method,
            random_state=random_state,
            param_grid_override=param_grid_override,
        )
        m = compute_regression_metrics(perm_res.y_true, perm_res.y_pred)
        perm_r2.append(m.r2)
        perm_rmse.append(m.rmse)

    n_better_or_equal = sum(1 for r in perm_rmse if r <= real_metrics.rmse)
    p_val = float((1 + n_better_or_equal) / (1 + n_permutations))

    return PermutationControlResult(
        model_name=model_name,
        real_r2=real_metrics.r2,
        real_rmse=real_metrics.rmse,
        permuted_r2_scores=perm_r2,
        permuted_rmse_scores=perm_rmse,
        mean_permuted_r2=float(np.mean(perm_r2)),
        mean_permuted_rmse=float(np.mean(perm_rmse)),
        empirical_p_value_rmse=p_val,
    )
