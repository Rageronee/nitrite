"""Unit tests for evaluation metrics, bootstrap CI, residuals, and experiment records."""

import json
from pathlib import Path

import numpy as np
import pytest

from nitrit.evaluate import (
    bootstrap_metrics_ci,
    compare_model_results,
    compute_recovery_percent,
    compute_regression_metrics,
    compute_residual_table,
    compute_rsd_percent,
    save_experiment_record,
)
from nitrit.models import run_group_cv_experiment
from nitrit.synth import SyntheticCVConfig, generate_synthetic_cv_dataset


def test_regression_metrics_exact_simple_case() -> None:
    y_true = np.array([0.0, 10.0, 20.0])
    y_pred = np.array([0.0, 12.0, 18.0])

    m = compute_regression_metrics(y_true, y_pred)
    assert np.isclose(m.mae, 4.0 / 3.0)
    assert np.isclose(m.rmse, np.sqrt(8.0 / 3.0))
    assert np.isclose(m.r2, 1.0 - (8.0 / 200.0))
    assert np.isclose(m.nrmse, m.rmse / 20.0)


def test_recovery_and_rsd_percent() -> None:
    rec = compute_recovery_percent([10.0, 20.0], [9.5, 21.0])
    np.testing.assert_allclose(rec, [95.0, 105.0])

    rsd = compute_rsd_percent([10.0, 10.0, 10.0])
    assert np.isclose(rsd, 0.0)

    with pytest.raises(ValueError, match="strictly positive"):
        compute_recovery_percent([0.0, 10.0], [1.0, 10.0])

    with pytest.raises(ValueError, match="At least 2"):
        compute_rsd_percent([10.0])


def test_bootstrap_ci_contains_point_estimate() -> None:
    rng = np.random.default_rng(42)
    y_true = np.linspace(5.0, 100.0, 30)
    y_pred = y_true + rng.normal(0.0, 2.0, size=30)

    point = compute_regression_metrics(y_true, y_pred)
    ci = bootstrap_metrics_ci(y_true, y_pred, n_bootstrap=100, random_state=42)

    assert ci["mae"][0] <= point.mae <= ci["mae"][1]
    assert ci["rmse"][0] <= point.rmse <= ci["rmse"][1]
    assert ci["r2"][0] <= point.r2 <= ci["r2"][1]


def test_comparison_residuals_and_save_record(tmp_path: Path) -> None:
    df = generate_synthetic_cv_dataset(
        SyntheticCVConfig(
            random_seed=42,
            n_electrodes=4,
            n_batches=2,
            concentrations_uM=(0.0, 25.0, 50.0, 100.0),
            n_points_per_half=30,
        )
    )
    res_base = run_group_cv_experiment(
        df,
        model_name="baseline_single_peak",
        n_splits=4,
        nested_cv=False,
        n_points=40,
    )
    res_rf = run_group_cv_experiment(
        df,
        model_name="random_forest",
        n_splits=4,
        nested_cv=False,
        n_points=40,
        param_grid_override={"n_estimators": [20]},
    )

    comp = compare_model_results([res_base, res_rf])
    assert len(comp) == 2
    assert list(comp["rmse"]) == sorted(comp["rmse"].tolist())

    residuals = compute_residual_table(res_base)
    assert len(residuals) == len(res_base.y_true)
    assert np.allclose(residuals["residual"], residuals["y_true"] - residuals["y_pred"])

    record_path = save_experiment_record(res_base, tmp_path)
    assert record_path.exists()
    payload = json.loads(record_path.read_text(encoding="utf-8"))
    assert payload["model_name"] == "baseline_single_peak"
    assert "metrics" in payload and "library_versions" in payload
