"""Data I/O and schema validation for Cyclic Voltammetry (CV) datasets.

This module defines the internal provisional tabular schema for CV curves and
provides strict validation so malformed files or mixed synthetic/experimental
datasets are rejected with clear error messages.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Final

import numpy as np
import pandas as pd

SYNTHETIC_ORIGIN_LABEL: Final[str] = "SYNTHETIC / TEST ONLY"
EXPERIMENTAL_ORIGIN_LABEL: Final[str] = "BRIN_EXPERIMENTAL"
ALLOWED_DATA_ORIGINS: Final[frozenset[str]] = frozenset(
    {SYNTHETIC_ORIGIN_LABEL, EXPERIMENTAL_ORIGIN_LABEL}
)

REQUIRED_COLUMNS: Final[tuple[str, ...]] = (
    "curve_id",
    "potential_v",
    "current_a",
    "concentration_uM",
    "electrode_id",
    "batch_id",
    "data_origin",
)

EXTENDED_METADATA_COLUMNS: Final[tuple[str, ...]] = (
    "scan_rate_v_s",
    "modification_id",
    "replicate_id",
    "is_blank",
    "cycle_number",
)

NUMERIC_COLUMNS: Final[tuple[str, ...]] = (
    "potential_v",
    "current_a",
    "concentration_uM",
)


class DataValidationError(ValueError):
    """Raised when an input CV dataset violates schema or integrity rules."""


@dataclass(frozen=True)
class CVDatasetSummary:
    """Concise summary metadata extracted from a validated CV DataFrame."""

    n_rows: int
    n_curves: int
    n_electrodes: int
    n_batches: int
    data_origin: str
    concentration_min_uM: float
    concentration_max_uM: float
    n_modifications: int = 0
    scan_rates_v_s: tuple[float, ...] = ()


def validate_cv_dataframe(
    df: pd.DataFrame,
    *,
    min_points_per_curve: int = 10,
    allow_mixed_origins: bool = False,
    require_extended_columns: bool = False,
) -> pd.DataFrame:
    """Validate an internal-format CV DataFrame and return a normalized copy.

    Args:
        df: Input DataFrame expected to follow the internal CV schema.
        min_points_per_curve: Minimum number of measurement points required per curve.
        allow_mixed_origins: Whether to allow mixing synthetic and experimental rows.
            Defaults to False to enforce strict separation.

    Returns:
        A validated copy of the DataFrame with standardized dtypes.

    Raises:
        DataValidationError: If any schema, type, completeness, or origin rule fails.
    """
    if df.empty:
        raise DataValidationError("Dataset is empty; at least one CV curve is required.")

    expected_cols = (
        REQUIRED_COLUMNS + EXTENDED_METADATA_COLUMNS
        if require_extended_columns
        else REQUIRED_COLUMNS
    )
    missing_cols = [col for col in expected_cols if col not in df.columns]
    if missing_cols:
        raise DataValidationError(
            f"Missing required column(s): {missing_cols}. "
            f"Expected columns: {list(expected_cols)}."
        )

    validated = df.copy()

    for col in ("curve_id", "electrode_id", "batch_id", "data_origin"):
        if validated[col].isna().any():
            raise DataValidationError(f"Column '{col}' contains missing (NaN/None) values.")
        validated[col] = validated[col].astype(str).str.strip()
        if (validated[col] == "").any():
            raise DataValidationError(f"Column '{col}' contains empty string values.")

    for col in NUMERIC_COLUMNS:
        coerced = pd.to_numeric(validated[col], errors="coerce")
        if coerced.isna().any():
            raise DataValidationError(
                f"Column '{col}' contains non-numeric or missing values."
            )
        if not np.isfinite(coerced.to_numpy(dtype=float)).all():
            raise DataValidationError(
                f"Column '{col}' contains non-finite values (NaN or +/-Inf)."
            )
        validated[col] = coerced.astype(float)

    if (validated["concentration_uM"] < 0.0).any():
        raise DataValidationError("Column 'concentration_uM' cannot contain negative values.")

    origins = set(validated["data_origin"].unique())
    unknown_origins = origins - ALLOWED_DATA_ORIGINS
    if unknown_origins:
        raise DataValidationError(
            f"Unknown 'data_origin' value(s): {sorted(unknown_origins)}. "
            f"Allowed values: {sorted(ALLOWED_DATA_ORIGINS)}."
        )
    if not allow_mixed_origins and len(origins) > 1:
        raise DataValidationError(
            f"Mixed 'data_origin' values detected ({sorted(origins)}). "
            "Synthetic and experimental datasets must never be mixed."
        )

    curve_counts = validated.groupby("curve_id").size()
    too_short = curve_counts[curve_counts < min_points_per_curve]
    if not too_short.empty:
        bad_id = too_short.index[0]
        raise DataValidationError(
            f"Curve '{bad_id}' has only {int(too_short.iloc[0])} points; "
            f"minimum required is {min_points_per_curve}."
        )

    # Validate optional/extended metadata columns whenever present.
    for opt_str_col in ("modification_id", "replicate_id"):
        if opt_str_col in validated.columns:
            if validated[opt_str_col].isna().any():
                raise DataValidationError(
                    f"Column '{opt_str_col}' contains missing (NaN/None) values."
                )
            validated[opt_str_col] = validated[opt_str_col].astype(str).str.strip()
            if (validated[opt_str_col] == "").any():
                raise DataValidationError(
                    f"Column '{opt_str_col}' contains empty string values."
                )

    if "scan_rate_v_s" in validated.columns:
        sr = pd.to_numeric(validated["scan_rate_v_s"], errors="coerce")
        if sr.isna().any() or not np.isfinite(sr.to_numpy(dtype=float)).all():
            raise DataValidationError(
                "Column 'scan_rate_v_s' contains non-numeric, missing, or non-finite values."
            )
        if (sr <= 0.0).any():
            raise DataValidationError(
                "Column 'scan_rate_v_s' must be strictly positive (> 0)."
            )
        validated["scan_rate_v_s"] = sr.astype(float)

    if "cycle_number" in validated.columns:
        cyc = pd.to_numeric(validated["cycle_number"], errors="coerce")
        if cyc.isna().any() or not np.isfinite(cyc.to_numpy(dtype=float)).all():
            raise DataValidationError(
                "Column 'cycle_number' contains non-numeric, missing, or non-finite values."
            )
        cyc_arr = cyc.to_numpy(dtype=float)
        if not np.all(np.floor(cyc_arr) == cyc_arr) or (cyc_arr < 1).any():
            raise DataValidationError(
                "Column 'cycle_number' must contain integers >= 1."
            )
        validated["cycle_number"] = cyc.astype(int)

    if "is_blank" in validated.columns:
        if validated["is_blank"].isna().any():
            raise DataValidationError("Column 'is_blank' contains missing (NaN/None) values.")
        if validated["is_blank"].dtype != bool:
            mapped = validated["is_blank"].map(
                {True: True, False: False, "true": True, "false": False, "True": True, "False": False}
            )
            if mapped.isna().any():
                raise DataValidationError(
                    "Column 'is_blank' must contain boolean values."
                )
            validated["is_blank"] = mapped.astype(bool)

    # Each curve_id must map to a single value for all curve-level metadata columns.
    meta_cols_to_check = ["concentration_uM", "electrode_id", "batch_id"]
    for opt_meta in EXTENDED_METADATA_COLUMNS:
        if opt_meta in validated.columns:
            meta_cols_to_check.append(opt_meta)

    for meta_col in meta_cols_to_check:
        nunique_per_curve = validated.groupby("curve_id")[meta_col].nunique()
        inconsistent = nunique_per_curve[nunique_per_curve > 1]
        if not inconsistent.empty:
            raise DataValidationError(
                f"Curve '{inconsistent.index[0]}' has inconsistent '{meta_col}' values."
            )

    return validated


def summarize_cv_dataframe(df: pd.DataFrame) -> CVDatasetSummary:
    """Compute a summary from a validated CV DataFrame."""
    validated = validate_cv_dataframe(df)
    n_modifications = (
        int(validated["modification_id"].nunique())
        if "modification_id" in validated.columns
        else 0
    )
    scan_rates_v_s = (
        tuple(sorted(float(v) for v in validated["scan_rate_v_s"].unique()))
        if "scan_rate_v_s" in validated.columns
        else ()
    )
    return CVDatasetSummary(
        n_rows=len(validated),
        n_curves=int(validated["curve_id"].nunique()),
        n_electrodes=int(validated["electrode_id"].nunique()),
        n_batches=int(validated["batch_id"].nunique()),
        data_origin=str(validated["data_origin"].iloc[0]),
        concentration_min_uM=float(validated["concentration_uM"].min()),
        concentration_max_uM=float(validated["concentration_uM"].max()),
        n_modifications=n_modifications,
        scan_rates_v_s=scan_rates_v_s,
    )


def load_cv_file(
    path: str | Path,
    *,
    min_points_per_curve: int = 10,
    allow_mixed_origins: bool = False,
) -> pd.DataFrame:
    """Load a CV dataset from CSV or TSV and validate its schema.

    Note:
        This reader currently supports internal CSV/TSV tabular files. Dedicated
        adapters for raw BRIN potentiostat exports will be added once the
        instrument export format is confirmed.
    """
    file_path = Path(path)
    if not file_path.exists():
        raise FileNotFoundError(f"CV data file not found: {file_path}")
    if not file_path.is_file():
        raise DataValidationError(f"Path is not a file: {file_path}")

    suffix = file_path.suffix.lower()
    if suffix == ".csv":
        sep = ","
    elif suffix in {".tsv", ".txt"}:
        sep = "\t"
    else:
        raise DataValidationError(
            f"Unsupported file extension '{suffix}' for '{file_path.name}'. "
            "Supported extensions: .csv, .tsv, .txt."
        )

    try:
        raw_df = pd.read_csv(file_path, sep=sep)
    except pd.errors.EmptyDataError as exc:
        raise DataValidationError(f"File '{file_path.name}' is empty.") from exc
    except Exception as exc:
        raise DataValidationError(
            f"Failed to parse '{file_path.name}' as delimited text: {exc}"
        ) from exc

    return validate_cv_dataframe(
        raw_df,
        min_points_per_curve=min_points_per_curve,
        allow_mixed_origins=allow_mixed_origins,
    )


def save_cv_csv(df: pd.DataFrame, path: str | Path) -> Path:
    """Validate and save a CV DataFrame to CSV."""
    validated = validate_cv_dataframe(df)
    out_path = Path(path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    validated.to_csv(out_path, index=False)
    return out_path
