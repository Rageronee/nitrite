"""Unit tests for regression models and nested group cross-validation."""

import numpy as np
import pytest

from nitrit.io import SYNTHETIC_ORIGIN_LABEL
from nitrit.models import (
    ModelName,
    filter_by_scan_rate,
    fit_with_group_tuning,
    get_model_spec,
    run_group_cv_experiment,
)
from nitrit.synth import (
    SyntheticCVConfig,
    brin_like_stress_test_config,
    generate_synthetic_cv_dataset,
)


@pytest.mark.parametrize(
    "model_name",
    [
        "baseline_single_peak",
        "linear_regression_multifeature",
        "svr_rbf",
        "random_forest",
        "extra_trees",
    ],
)
def test_all_models_fit_and_predict_in_group_cv(model_name: ModelName) -> None:
    df = generate_synthetic_cv_dataset(
        SyntheticCVConfig(
            random_seed=42,
            n_electrodes=4,
            n_batches=2,
            concentrations_uM=(0.0, 20.0, 50.0, 100.0),
            n_points_per_half=30,
        )
    )

    small_grid = None
    if model_name == "svr_rbf":
        small_grid = {"C": [1.0, 10.0], "gamma": ["scale"]}
    elif model_name in {"random_forest", "extra_trees"}:
        small_grid = {"n_estimators": [20], "max_depth": [None, 3]}

    result = run_group_cv_experiment(
        df,
        model_name=model_name,
        group_column="electrode_id",
        strategy="group_kfold",
        n_splits=4,
        nested_cv=True,
        inner_n_splits=3,
        n_points=40,
        param_grid_override=small_grid,
    )

    assert result.data_origin == SYNTHETIC_ORIGIN_LABEL
    assert result.n_folds == 4
    assert result.y_true.shape == (16,)
    assert result.y_pred.shape == (16,)
    assert np.isfinite(result.y_pred).all()
    assert len(result.best_params_per_fold) == 4


def test_fit_with_group_tuning_returns_best_estimator() -> None:
    rng = np.random.default_rng(7)
    X = rng.normal(size=(12, 4))
    y = 3.0 * X[:, 0] + 10.0 + rng.normal(0.0, 0.1, size=12)
    groups = np.array(["G1"] * 4 + ["G2"] * 4 + ["G3"] * 4)

    spec = get_model_spec(
        "svr_rbf",
        param_grid_override={"C": [0.1, 10.0], "gamma": ["scale"]},
    )
    fitted, best_params = fit_with_group_tuning(
        spec.pipeline,
        spec.param_grid,
        X,
        y,
        groups,
        inner_strategy="group_kfold",
        inner_n_splits=3,
    )
    preds = fitted.predict(X)
    assert preds.shape == (12,)
    assert "regressor__C" in best_params


def test_fixed_scan_rate_and_multi_scan_rate_with_modification_logo() -> None:
    cfg = brin_like_stress_test_config(random_seed=21)
    df = generate_synthetic_cv_dataset(cfg)

    filtered = filter_by_scan_rate(df, 0.05)
    assert set(filtered["scan_rate_v_s"].unique()) == {0.05}

    res_fixed = run_group_cv_experiment(
        df,
        model_name="baseline_single_peak",
        group_column="modification_id",
        strategy="leave_one_group_out",
        nested_cv=False,
        n_points=40,
        scan_rate_filter_v_s=0.05,
    )
    assert res_fixed.resolved_outer_strategy == "leave_one_group_out"
    assert res_fixed.n_folds == 6
    assert res_fixed.feature_names == ["peak_current_a"]

    res_multi = run_group_cv_experiment(
        df,
        model_name="linear_regression_multifeature",
        group_column="modification_id",
        strategy="leave_one_group_out",
        nested_cv=True,
        inner_strategy="group_kfold",
        inner_n_splits=3,
        feature_representation="peak",
        n_points=40,
        include_scan_rate_feature=True,
    )
    assert res_multi.n_folds == 6
    assert "scan_rate_v_s" in res_multi.feature_names

    with pytest.raises(ValueError, match="baseline_single_peak cannot include"):
        run_group_cv_experiment(
            df,
            model_name="baseline_single_peak",
            group_column="modification_id",
            include_scan_rate_feature=True,
        )
