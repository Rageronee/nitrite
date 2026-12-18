"""Unit tests for the configurable synthetic CV signal generator."""

import numpy as np
import pytest

from nitrit.io import (
    EXTENDED_METADATA_COLUMNS,
    REQUIRED_COLUMNS,
    SYNTHETIC_ORIGIN_LABEL,
    validate_cv_dataframe,
)
from nitrit.synth import (
    SyntheticCVConfig,
    brin_like_stress_test_config,
    electrochemically_plausible_config,
    generate_synthetic_cv_dataset,
)


def test_synthetic_generator_structure_and_origin_label() -> None:
    cfg = SyntheticCVConfig(
        random_seed=123,
        n_electrodes=3,
        n_batches=2,
        concentrations_uM=(0.0, 10.0, 50.0),
        replicates_per_concentration=2,
        n_points_per_half=50,
    )
    df = generate_synthetic_cv_dataset(cfg)

    for col in REQUIRED_COLUMNS:
        assert col in df.columns

    expected_curves = 3 * 3 * 2
    assert df["curve_id"].nunique() == expected_curves
    assert len(df) == expected_curves * (50 * 2)
    assert set(df["data_origin"].unique()) == {SYNTHETIC_ORIGIN_LABEL}
    assert np.isfinite(df["potential_v"]).all()
    assert np.isfinite(df["current_a"]).all()
    assert (df["concentration_uM"] >= 0.0).all()

    validated = validate_cv_dataframe(df)
    assert len(validated) == len(df)


def test_synthetic_generator_reproducibility() -> None:
    cfg_a = SyntheticCVConfig(random_seed=99, n_electrodes=2, concentrations_uM=(0.0, 20.0))
    cfg_b = SyntheticCVConfig(random_seed=99, n_electrodes=2, concentrations_uM=(0.0, 20.0))
    cfg_c = SyntheticCVConfig(random_seed=100, n_electrodes=2, concentrations_uM=(0.0, 20.0))

    df_a = generate_synthetic_cv_dataset(cfg_a)
    df_b = generate_synthetic_cv_dataset(cfg_b)
    df_c = generate_synthetic_cv_dataset(cfg_c)

    assert df_a.equals(df_b)
    assert not df_a["current_a"].equals(df_c["current_a"])


def test_synthetic_peak_scales_with_concentration() -> None:
    cfg = SyntheticCVConfig(
        random_seed=7,
        n_electrodes=1,
        n_batches=1,
        concentrations_uM=(0.0, 100.0),
        noise_std_a=0.0,
        drift_variation_std_a=0.0,
        peak_shift_std_v=0.0,
    )
    df = generate_synthetic_cv_dataset(cfg)
    max_zero = df.loc[df["concentration_uM"] == 0.0, "current_a"].max()
    max_high = df.loc[df["concentration_uM"] == 100.0, "current_a"].max()
    assert max_high > max_zero


def test_synthetic_config_validation() -> None:
    with pytest.raises(ValueError, match="n_electrodes"):
        generate_synthetic_cv_dataset(SyntheticCVConfig(n_electrodes=0))

    with pytest.raises(ValueError, match="v_max"):
        generate_synthetic_cv_dataset(SyntheticCVConfig(v_min=1.0, v_max=0.5))

    with pytest.raises(ValueError, match="negative"):
        generate_synthetic_cv_dataset(SyntheticCVConfig(concentrations_uM=(-5.0, 10.0)))


def test_brin_like_stress_test_preset_multi_scan_and_modifications() -> None:
    cfg = brin_like_stress_test_config(random_seed=77)
    df = generate_synthetic_cv_dataset(cfg)

    for col in REQUIRED_COLUMNS + EXTENDED_METADATA_COLUMNS:
        assert col in df.columns

    assert df["electrode_id"].nunique() == 1
    assert df["modification_id"].nunique() == 6
    assert set(df["scan_rate_v_s"].unique()) == {0.02, 0.05, 0.10}
    assert set(df["data_origin"].unique()) == {SYNTHETIC_ORIGIN_LABEL}
    assert df.loc[df["concentration_uM"] == 0.0, "is_blank"].all()
    assert not df.loc[df["concentration_uM"] > 0.0, "is_blank"].any()

    validated = validate_cv_dataframe(df, require_extended_columns=True)
    assert validated["curve_id"].nunique() == 1 * 6 * 3 * 5 * 3


def test_electrochemically_plausible_config_and_validation() -> None:
    cfg = electrochemically_plausible_config(
        random_seed=5,
        n_electrodes=2,
        n_batches=1,
        concentrations_uM=(0.0, 50.0),
    )
    df = generate_synthetic_cv_dataset(cfg)
    assert set(df["data_origin"].unique()) == {SYNTHETIC_ORIGIN_LABEL}
    assert df["curve_id"].nunique() == 4
    assert np.isfinite(df["current_a"]).all()

    with pytest.raises(ValueError, match="noise_correlation"):
        generate_synthetic_cv_dataset(SyntheticCVConfig(noise_correlation=1.0))
