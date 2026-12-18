"""Unit tests for CV feature extraction (peak features and curve vectors)."""

import numpy as np
import pytest

from nitrit.features import (
    PEAK_FEATURE_COLUMNS,
    PeakFeatureTransformer,
    extract_curve_features,
    extract_peak_features,
)
from nitrit.preprocess import CVSignalPreprocessor
from nitrit.synth import SyntheticCVConfig, generate_synthetic_cv_dataset


def test_extract_peak_features_recovers_known_peak() -> None:
    grid = np.linspace(0.0, 1.0, 101)
    c1 = 1e-4 * np.exp(-0.5 * ((grid - 0.70) / 0.05) ** 2)
    c2 = 2e-4 * np.exp(-0.5 * ((grid - 0.75) / 0.05) ** 2)
    matrix = np.vstack([c1, c2])

    feats = extract_peak_features(matrix, grid)
    assert list(feats.columns) == list(PEAK_FEATURE_COLUMNS)
    assert feats.shape == (2, 5)
    assert np.isfinite(feats.to_numpy()).all()
    assert np.isclose(feats.loc[0, "peak_potential_v"], 0.70, atol=1e-6)
    assert np.isclose(feats.loc[1, "peak_potential_v"], 0.75, atol=1e-6)
    assert feats.loc[1, "peak_current_a"] > feats.loc[0, "peak_current_a"]


def test_extract_peak_features_with_window() -> None:
    grid = np.linspace(0.0, 1.0, 101)
    # Put a large artifact at 0.1 V and a real nitrite peak at 0.72 V.
    curve = 5e-4 * np.exp(-0.5 * ((grid - 0.10) / 0.02) ** 2) + 1e-4 * np.exp(
        -0.5 * ((grid - 0.72) / 0.05) ** 2
    )
    feats = extract_peak_features(curve[None, :], grid, peak_window_v=(0.50, 0.90))
    assert np.isclose(feats.loc[0, "peak_potential_v"], 0.72, atol=0.01)


def test_extract_curve_features_consistent_dimensions() -> None:
    df = generate_synthetic_cv_dataset(
        SyntheticCVConfig(random_seed=42, n_electrodes=2, concentrations_uM=(0.0, 10.0, 50.0))
    )
    prep = CVSignalPreprocessor(branch="forward", n_points=80, baseline_method="airpls").fit(df)
    bundle = prep.transform_to_bundle(df)

    curve_df = extract_curve_features(bundle.currents_a, bundle.potential_grid_v)
    assert curve_df.shape == (6, 80)
    assert np.isfinite(curve_df.to_numpy()).all()
    assert curve_df.columns[0].startswith("pt_000_")


def test_peak_feature_transformer_single_and_multi() -> None:
    grid = np.linspace(0.0, 1.0, 51)
    matrix = np.vstack([grid * 1e-5, grid * 2e-5])

    t_single = PeakFeatureTransformer(grid, single_feature_only=True).fit(matrix)
    out_single = t_single.transform(matrix)
    assert out_single.shape == (2, 1)

    t_multi = PeakFeatureTransformer(grid, single_feature_only=False).fit(matrix)
    out_multi = t_multi.transform(matrix)
    assert out_multi.shape == (2, len(PEAK_FEATURE_COLUMNS))


def test_feature_extraction_validation_errors() -> None:
    grid = np.linspace(0.0, 1.0, 50)
    with pytest.raises(ValueError, match="Column count"):
        extract_peak_features(np.zeros((2, 40)), grid)

    with pytest.raises(ValueError, match="No potential points"):
        extract_peak_features(np.zeros((2, 50)), grid, peak_window_v=(1.5, 2.0))

    bad = np.zeros((2, 50))
    bad[0, 10] = np.nan
    with pytest.raises(ValueError, match="finite"):
        extract_curve_features(bad, grid)


def test_extract_features_with_scan_rates() -> None:
    grid = np.linspace(0.0, 1.0, 30)
    matrix = np.vstack([grid * 1e-5, grid * 2e-5])
    scan_rates = np.array([0.02, 0.10])

    peak_df = extract_peak_features(matrix, grid, scan_rates_v_s=scan_rates)
    assert "scan_rate_v_s" in peak_df.columns
    assert peak_df.shape == (2, len(PEAK_FEATURE_COLUMNS) + 1)

    curve_df = extract_curve_features(matrix, grid, scan_rates_v_s=scan_rates)
    assert curve_df.columns[-1] == "scan_rate_v_s"
    assert curve_df.shape == (2, 31)

    with pytest.raises(ValueError, match="length 2"):
        extract_peak_features(matrix, grid, scan_rates_v_s=[0.05])
