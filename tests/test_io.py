"""Unit tests for CV data I/O and schema validation."""

from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from nitrit.io import (
    EXPERIMENTAL_ORIGIN_LABEL,
    REQUIRED_COLUMNS,
    SYNTHETIC_ORIGIN_LABEL,
    DataValidationError,
    load_cv_file,
    save_cv_csv,
    summarize_cv_dataframe,
    validate_cv_dataframe,
)


def _make_valid_df(n_points: int = 20) -> pd.DataFrame:
    return pd.DataFrame(
        {
            "curve_id": ["C1"] * n_points,
            "potential_v": np.linspace(-0.2, 1.0, n_points),
            "current_a": np.linspace(1e-6, 5e-5, n_points),
            "concentration_uM": [25.0] * n_points,
            "electrode_id": ["E1"] * n_points,
            "batch_id": ["B1"] * n_points,
            "data_origin": [SYNTHETIC_ORIGIN_LABEL] * n_points,
        }
    )


def test_validate_and_roundtrip_csv(tmp_path: Path) -> None:
    df = _make_valid_df()
    csv_path = tmp_path / "valid_cv.csv"
    save_cv_csv(df, csv_path)

    loaded = load_cv_file(csv_path)
    assert list(loaded.columns) == list(REQUIRED_COLUMNS)
    assert len(loaded) == 20

    summary = summarize_cv_dataframe(loaded)
    assert summary.n_curves == 1
    assert summary.n_electrodes == 1
    assert summary.n_batches == 1
    assert summary.data_origin == SYNTHETIC_ORIGIN_LABEL
    assert summary.concentration_min_uM == 25.0


def test_load_cv_file_missing_and_bad_extension(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError):
        load_cv_file(tmp_path / "does_not_exist.csv")

    bad_ext = tmp_path / "data.json"
    bad_ext.write_text("{}", encoding="utf-8")
    with pytest.raises(DataValidationError, match="Unsupported file extension"):
        load_cv_file(bad_ext)


def test_reject_empty_and_missing_columns(tmp_path: Path) -> None:
    empty_df = pd.DataFrame()
    with pytest.raises(DataValidationError, match="empty"):
        validate_cv_dataframe(empty_df)

    empty_file = tmp_path / "empty.csv"
    empty_file.write_text("", encoding="utf-8")
    with pytest.raises(DataValidationError, match="empty"):
        load_cv_file(empty_file)

    missing_col_df = _make_valid_df().drop(columns=["electrode_id"])
    with pytest.raises(DataValidationError, match="Missing required column"):
        validate_cv_dataframe(missing_col_df)


def test_reject_nan_inf_negative_concentration() -> None:
    df_nan = _make_valid_df()
    df_nan.loc[3, "current_a"] = np.nan
    with pytest.raises(DataValidationError, match="non-numeric or missing"):
        validate_cv_dataframe(df_nan)

    df_inf = _make_valid_df()
    df_inf.loc[5, "potential_v"] = np.inf
    with pytest.raises(DataValidationError, match="non-finite"):
        validate_cv_dataframe(df_inf)

    df_neg = _make_valid_df()
    df_neg["concentration_uM"] = -1.0
    with pytest.raises(DataValidationError, match="negative"):
        validate_cv_dataframe(df_neg)


def test_reject_mixed_origins_and_inconsistent_curve_metadata() -> None:
    df1 = _make_valid_df()
    df2 = _make_valid_df()
    df2["curve_id"] = "C2"
    df2["data_origin"] = EXPERIMENTAL_ORIGIN_LABEL
    mixed = pd.concat([df1, df2], ignore_index=True)

    with pytest.raises(DataValidationError, match="Mixed 'data_origin'"):
        validate_cv_dataframe(mixed)

    inconsistent = _make_valid_df()
    inconsistent.loc[0, "concentration_uM"] = 50.0
    with pytest.raises(DataValidationError, match="inconsistent 'concentration_uM'"):
        validate_cv_dataframe(inconsistent)


def test_reject_too_short_curve() -> None:
    short_df = _make_valid_df(n_points=5)
    with pytest.raises(DataValidationError, match="minimum required is 10"):
        validate_cv_dataframe(short_df, min_points_per_curve=10)


def test_extended_metadata_validation_and_summary() -> None:
    df = _make_valid_df()
    with pytest.raises(DataValidationError, match="Missing required column"):
        validate_cv_dataframe(df, require_extended_columns=True)

    df["scan_rate_v_s"] = 0.05
    df["modification_id"] = "MOD_01"
    df["replicate_id"] = "R1"
    df["is_blank"] = False
    df["cycle_number"] = 1

    validated = validate_cv_dataframe(df, require_extended_columns=True)
    assert len(validated) == 20

    summary = summarize_cv_dataframe(validated)
    assert summary.n_modifications == 1
    assert summary.scan_rates_v_s == (0.05,)

    bad_sr = df.copy()
    bad_sr["scan_rate_v_s"] = 0.0
    with pytest.raises(DataValidationError, match="strictly positive"):
        validate_cv_dataframe(bad_sr)

    bad_cyc = df.copy()
    bad_cyc["cycle_number"] = 0
    with pytest.raises(DataValidationError, match="integers >= 1"):
        validate_cv_dataframe(bad_cyc)

    bad_mod = df.copy()
    bad_mod.loc[0, "modification_id"] = "MOD_02"
    with pytest.raises(DataValidationError, match="inconsistent 'modification_id'"):
        validate_cv_dataframe(bad_mod)
