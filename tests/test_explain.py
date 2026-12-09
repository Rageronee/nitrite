"""Unit tests for SHAP explainability and permutation control."""

import numpy as np
import pytest

from nitrit.explain import (
    COLLINEARITY_LIMITATION_NOTE,
    compute_shap_values,
    run_permutation_control,
)
from nitrit.models import get_model_spec
from nitrit.synth import SyntheticCVConfig, generate_synthetic_cv_dataset


@pytest.mark.parametrize(
    ("model_name", "expected_explainer"),
    [
        ("linear_regression_multifeature", "LinearExplainer"),
        ("random_forest", "TreeExplainer"),
        ("svr_rbf", "KernelExplainer"),
    ],
)
def test_compute_shap_values_across_model_families(
    model_name: str,
    expected_explainer: str,
) -> None:
    rng = np.random.default_rng(7)
    X_train = rng.normal(size=(24, 5))
    y_train = 4.0 * X_train[:, 1] - 2.0 * X_train[:, 3] + rng.normal(0.0, 0.1, size=24)
    X_explain = rng.normal(size=(6, 5))
    feature_names = [f"f_{i}" for i in range(5)]

    spec = get_model_spec(model_name)  # type: ignore[arg-type]
    fitted = spec.pipeline.fit(X_train, y_train)

    explanation = compute_shap_values(
        fitted,
        X_background=X_train,
        X_explain=X_explain,
        feature_names=feature_names,
        kernel_nsamples=40,
    )

    assert explanation.explainer_type == expected_explainer
    assert explanation.shap_values.shape == (6, 5)
    assert np.isfinite(explanation.shap_values).all()
    assert explanation.limitations_note == COLLINEARITY_LIMITATION_NOTE

    if expected_explainer in {"LinearExplainer", "TreeExplainer"}:
        preds = fitted.predict(X_explain)
        reconstructed = explanation.base_values + explanation.shap_values.sum(axis=1)
        np.testing.assert_allclose(reconstructed, preds, atol=1e-4)


def test_permutation_control_destroys_predictive_skill() -> None:
    df = generate_synthetic_cv_dataset(
        SyntheticCVConfig(
            random_seed=42,
            n_electrodes=4,
            n_batches=2,
            concentrations_uM=(0.0, 20.0, 50.0, 100.0),
            n_points_per_half=25,
            noise_std_a=1.0e-6,
            electrode_sensitivity_std=0.05,
            batch_sensitivity_std=0.03,
        )
    )

    ctrl = run_permutation_control(
        df,
        model_name="baseline_single_peak",
        n_permutations=4,
        n_splits=4,
        nested_cv=False,
        n_points=30,
        random_state=42,
    )

    assert ctrl.real_r2 > 0.7
    assert ctrl.mean_permuted_r2 < 0.25
    assert ctrl.mean_permuted_rmse > ctrl.real_rmse
    assert len(ctrl.permuted_r2_scores) == 4
