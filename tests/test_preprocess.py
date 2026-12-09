"""Unit tests for CV signal preprocessing (cubic spline, airPLS, transformer)."""

import numpy as np
import pytest

from nitrit.preprocess import (
    CVSignalPreprocessor,
    apply_airpls_baseline,
    resample_curve_cubic_spline,
)
from nitrit.synth import SyntheticCVConfig, generate_synthetic_cv_dataset


def test_cubic_spline_resampling_no_nan_and_accurate() -> None:
    x = np.linspace(-0.2, 1.0, 40)
    y = np.sin(2.0 * x) + 0.5 * x
    target_grid = np.linspace(-0.2, 1.0, 120)

    resampled = resample_curve_cubic_spline(x, y, target_grid)
    assert resampled.shape == (120,)
    assert np.isfinite(resampled).all()
    np.testing.assert_allclose(resampled, np.sin(2.0 * target_grid) + 0.5 * target_grid, atol=1e-4)


def test_airpls_reduces_linear_baseline_drift() -> None:
    x = np.linspace(0.0, 1.0, 200)
    peak = 5e-5 * np.exp(-0.5 * ((x - 0.7) / 0.05) ** 2)
    drift = 1e-5 + 4e-5 * x
    signal = peak + drift

    corrected, baseline = apply_airpls_baseline(x, signal, lam=1e6)
    assert corrected.shape == signal.shape
    assert baseline.shape == signal.shape
    assert np.isfinite(corrected).all()
    assert np.isfinite(baseline).all()

    # After airPLS, off-peak baseline region should be much closer to 0 than raw signal.
    off_peak_mask = x < 0.3
    assert np.mean(np.abs(corrected[off_peak_mask])) < np.mean(np.abs(signal[off_peak_mask])) * 0.2


@pytest.mark.parametrize("branch", ["forward", "both"])
@pytest.mark.parametrize("baseline_method", ["none", "airpls"])
def test_cv_signal_preprocessor_pipeline_modes(
    branch: str,
    baseline_method: str,
) -> None:
    cfg = SyntheticCVConfig(
        random_seed=42,
        n_electrodes=2,
        n_batches=1,
        concentrations_uM=(0.0, 25.0, 50.0),
        n_points_per_half=60,
    )
    df = generate_synthetic_cv_dataset(cfg)

    prep = CVSignalPreprocessor(
        branch=branch,  # type: ignore[arg-type]
        n_points=100,
        baseline_method=baseline_method,  # type: ignore[arg-type]
    )
    bundle = prep.fit(df).transform_to_bundle(df)

    assert bundle.currents_a.shape == (6, 100)
    assert bundle.potential_grid_v.shape == (100,)
    assert np.isfinite(bundle.currents_a).all()
    assert len(bundle.curve_ids) == 6
    assert len(bundle.metadata) == 6


def test_preprocessor_locks_bounds_from_train_only() -> None:
    train_df = generate_synthetic_cv_dataset(
        SyntheticCVConfig(random_seed=1, n_electrodes=1, concentrations_uM=(10.0,), v_min=-0.2, v_max=0.8)
    )
    test_df = generate_synthetic_cv_dataset(
        SyntheticCVConfig(random_seed=2, n_electrodes=1, concentrations_uM=(10.0,), v_min=-0.4, v_max=1.2)
    )

    prep = CVSignalPreprocessor(branch="forward", n_points=50).fit(train_df)
    assert np.isclose(prep.fitted_v_min_, -0.2)
    assert np.isclose(prep.fitted_v_max_, 0.8)

    test_matrix = prep.transform(test_df)
    assert test_matrix.shape == (1, 50)
    assert np.isfinite(test_matrix).all()


def test_preprocessor_error_handling() -> None:
    df = generate_synthetic_cv_dataset(
        SyntheticCVConfig(random_seed=5, n_electrodes=1, concentrations_uM=(10.0,))
    )
    unfitted = CVSignalPreprocessor()
    with pytest.raises(RuntimeError, match="fitted"):
        unfitted.transform(df)

    with pytest.raises(ValueError, match="baseline_method"):
        CVSignalPreprocessor(baseline_method="invalid").fit(df)  # type: ignore[arg-type]

    with pytest.raises(ValueError, match="n_points"):
        CVSignalPreprocessor(n_points=5).fit(df)

    with pytest.raises(ValueError, match="finite"):
        apply_airpls_baseline(np.array([0.0, 0.5, 1.0]), np.array([1.0, np.nan, 2.0]))
