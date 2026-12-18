"""Signal preprocessing for Cyclic Voltammetry (CV) curves.

Methodological distinction (anti-data-leakage):
- Per-curve operations (branch extraction, cubic spline resampling onto a fixed
  potential grid, and ``airPLS`` baseline correction) use only local information
  from each individual curve.
- Cross-sample operations (such as inferring global potential grid bounds when
  not explicitly fixed, or ``StandardScaler`` normalization) MUST be fit only
  on the training partition inside each cross-validation fold.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

import numpy as np
import pandas as pd
from pybaselines import Baseline
from scipy.interpolate import CubicSpline
from sklearn.base import BaseEstimator, TransformerMixin

from nitrit.io import validate_cv_dataframe

BranchMode = Literal["forward", "both"]
BaselineMethod = Literal["none", "airpls"]


@dataclass(frozen=True)
class PreprocessedCurves:
    """Container for resampled and optionally baseline-corrected CV curves."""

    curve_ids: list[str]
    potential_grid_v: np.ndarray
    currents_a: np.ndarray
    metadata: pd.DataFrame


def _extract_branch_arrays(
    curve_df: pd.DataFrame,
    branch: BranchMode,
) -> tuple[np.ndarray, np.ndarray] | tuple[tuple[np.ndarray, np.ndarray], tuple[np.ndarray, np.ndarray]]:
    """Extract monotonic potential/current arrays for the requested CV branch."""
    if "point_index" in curve_df.columns:
        ordered = curve_df.sort_values("point_index", kind="mergesort")
    else:
        ordered = curve_df

    pot = ordered["potential_v"].to_numpy(dtype=float)
    cur = ordered["current_a"].to_numpy(dtype=float)

    if "sweep_direction" in ordered.columns:
        directions = ordered["sweep_direction"].astype(str).str.lower()
        fwd_mask = directions == "forward"
        rev_mask = directions == "reverse"
        if fwd_mask.any():
            v_fwd, i_fwd = pot[fwd_mask], cur[fwd_mask]
        else:
            split_idx = int(np.argmax(pot)) + 1
            v_fwd, i_fwd = pot[:split_idx], cur[:split_idx]
        if rev_mask.any():
            v_rev, i_rev = pot[rev_mask], cur[rev_mask]
        else:
            split_idx = int(np.argmax(pot))
            v_rev, i_rev = pot[split_idx:], cur[split_idx:]
    else:
        split_idx = int(np.argmax(pot))
        v_fwd, i_fwd = pot[: split_idx + 1], cur[: split_idx + 1]
        v_rev, i_rev = pot[split_idx:], cur[split_idx:]

    if branch == "forward":
        return v_fwd, i_fwd
    if branch == "both":
        return (v_fwd, i_fwd), (v_rev, i_rev)
    raise ValueError(f"Unsupported branch mode '{branch}'. Expected 'forward' or 'both'.")


def _prepare_monotonic_spline_inputs(
    potential_v: np.ndarray,
    current_a: np.ndarray,
) -> tuple[np.ndarray, np.ndarray]:
    """Sort by potential and average duplicate potential points for CubicSpline."""
    if len(potential_v) < 4:
        raise ValueError(
            f"At least 4 points are required for cubic spline interpolation; got {len(potential_v)}."
        )
    if not (np.isfinite(potential_v).all() and np.isfinite(current_a).all()):
        raise ValueError("Input potential_v and current_a must be finite (no NaN or Inf).")

    order = np.argsort(potential_v, kind="mergesort")
    v_sorted = potential_v[order]
    i_sorted = current_a[order]

    unique_v, inverse_idx = np.unique(v_sorted, return_inverse=True)
    if len(unique_v) < 4:
        raise ValueError(
            "At least 4 unique potential points are required for cubic spline interpolation."
        )
    if len(unique_v) < len(v_sorted):
        summed = np.bincount(inverse_idx, weights=i_sorted)
        counts = np.bincount(inverse_idx)
        i_unique = summed / counts
        return unique_v, i_unique
    return v_sorted, i_sorted


def resample_curve_cubic_spline(
    potential_v: np.ndarray,
    current_a: np.ndarray,
    target_grid_v: np.ndarray,
) -> np.ndarray:
    """Resample a single monotonic CV branch onto ``target_grid_v`` using CubicSpline."""
    v_mono, i_mono = _prepare_monotonic_spline_inputs(potential_v, current_a)
    spline = CubicSpline(v_mono, i_mono, bc_type="not-a-knot", extrapolate=True)
    resampled = spline(target_grid_v)
    if not np.isfinite(resampled).all():
        raise ValueError("Cubic spline resampling produced non-finite values.")
    return np.asarray(resampled, dtype=float)


def apply_airpls_baseline(
    potential_v: np.ndarray,
    current_a: np.ndarray,
    *,
    lam: float = 1_000_000.0,
    diff_order: int = 2,
    max_iter: int = 50,
    tol: float = 0.001,
) -> tuple[np.ndarray, np.ndarray]:
    """Apply airPLS baseline correction to a single curve using ``pybaselines.Baseline.airpls``.

    Returns:
        Tuple of ``(corrected_current_a, estimated_baseline_a)``.
    """
    if len(potential_v) != len(current_a):
        raise ValueError("potential_v and current_a must have the same length.")
    if not (np.isfinite(potential_v).all() and np.isfinite(current_a).all()):
        raise ValueError("Inputs to airPLS must be finite (no NaN or Inf).")
    if lam <= 0:
        raise ValueError("airPLS parameter 'lam' must be > 0.")

    fitter = Baseline(x_data=potential_v)
    baseline_a, _ = fitter.airpls(
        data=current_a,
        lam=lam,
        diff_order=diff_order,
        max_iter=max_iter,
        tol=tol,
    )
    corrected_a = np.asarray(current_a - baseline_a, dtype=float)
    baseline_arr = np.asarray(baseline_a, dtype=float)
    if not (np.isfinite(corrected_a).all() and np.isfinite(baseline_arr).all()):
        raise ValueError("airPLS baseline correction produced non-finite values.")
    return corrected_a, baseline_arr


class CVSignalPreprocessor(BaseEstimator, TransformerMixin):
    """Scikit-learn compatible transformer for CV resampling and baseline correction.

    During ``fit``, only the potential grid bounds (if not explicitly fixed) are
    learned from the training DataFrame. No target or cross-sample current statistics
    are ever learned here.
    """

    def __init__(
        self,
        *,
        branch: BranchMode = "forward",
        n_points: int = 200,
        potential_min_v: float | None = None,
        potential_max_v: float | None = None,
        baseline_method: BaselineMethod = "none",
        airpls_lam: float = 1_000_000.0,
        airpls_diff_order: int = 2,
        airpls_max_iter: int = 50,
        airpls_tol: float = 0.001,
    ) -> None:
        self.branch = branch
        self.n_points = n_points
        self.potential_min_v = potential_min_v
        self.potential_max_v = potential_max_v
        self.baseline_method = baseline_method
        self.airpls_lam = airpls_lam
        self.airpls_diff_order = airpls_diff_order
        self.airpls_max_iter = airpls_max_iter
        self.airpls_tol = airpls_tol

    def fit(self, X: pd.DataFrame, y: np.ndarray | None = None) -> CVSignalPreprocessor:
        """Determine the fixed potential grid from training curves (or explicit bounds)."""
        if self.n_points < 10:
            raise ValueError("n_points must be >= 10.")
        if self.baseline_method not in {"none", "airpls"}:
            raise ValueError(
                f"Unsupported baseline_method '{self.baseline_method}'. "
                "Expected 'none' or 'airpls'."
            )

        validated = validate_cv_dataframe(X)
        v_min = (
            float(self.potential_min_v)
            if self.potential_min_v is not None
            else float(validated["potential_v"].min())
        )
        v_max = (
            float(self.potential_max_v)
            if self.potential_max_v is not None
            else float(validated["potential_v"].max())
        )
        if v_max <= v_min:
            raise ValueError("potential_max_v must be strictly greater than potential_min_v.")

        self.fitted_v_min_ = v_min
        self.fitted_v_max_ = v_max

        if self.branch == "forward":
            self.potential_grid_v_ = np.linspace(v_min, v_max, self.n_points)
        elif self.branch == "both":
            n_fwd = self.n_points // 2
            n_rev = self.n_points - n_fwd
            grid_fwd = np.linspace(v_min, v_max, n_fwd)
            grid_rev = np.linspace(v_max, v_min, n_rev)
            self.potential_grid_v_ = np.concatenate([grid_fwd, grid_rev])
        else:
            raise ValueError(f"Unsupported branch '{self.branch}'.")

        return self

    def transform_to_bundle(self, X: pd.DataFrame) -> PreprocessedCurves:
        """Transform a validated CV DataFrame into a ``PreprocessedCurves`` bundle."""
        if not hasattr(self, "potential_grid_v_"):
            raise RuntimeError("CVSignalPreprocessor must be fitted before calling transform.")

        validated = validate_cv_dataframe(X)
        curve_ids: list[str] = []
        rows_currents: list[np.ndarray] = []
        meta_records: list[dict[str, object]] = []

        for curve_id, group in validated.groupby("curve_id", sort=False):
            curve_ids.append(str(curve_id))
            first = group.iloc[0]
            record: dict[str, object] = {
                "curve_id": str(curve_id),
                "concentration_uM": float(first["concentration_uM"]),
                "electrode_id": str(first["electrode_id"]),
                "batch_id": str(first["batch_id"]),
                "data_origin": str(first["data_origin"]),
            }
            for opt_str in ("modification_id", "replicate_id"):
                if opt_str in validated.columns:
                    record[opt_str] = str(first[opt_str])
            if "scan_rate_v_s" in validated.columns:
                record["scan_rate_v_s"] = float(first["scan_rate_v_s"])
            if "is_blank" in validated.columns:
                record["is_blank"] = bool(first["is_blank"])
            if "cycle_number" in validated.columns:
                record["cycle_number"] = int(first["cycle_number"])
            meta_records.append(record)

            if self.branch == "forward":
                v_arr, i_arr = _extract_branch_arrays(group, "forward")  # type: ignore[misc]
                resampled = resample_curve_cubic_spline(v_arr, i_arr, self.potential_grid_v_)
                if self.baseline_method == "airpls":
                    resampled, _ = apply_airpls_baseline(
                        self.potential_grid_v_,
                        resampled,
                        lam=self.airpls_lam,
                        diff_order=self.airpls_diff_order,
                        max_iter=self.airpls_max_iter,
                        tol=self.airpls_tol,
                    )
            else:
                (v_fwd, i_fwd), (v_rev, i_rev) = _extract_branch_arrays(group, "both")  # type: ignore[misc]
                n_fwd = self.n_points // 2
                grid_fwd = self.potential_grid_v_[:n_fwd]
                grid_rev = self.potential_grid_v_[n_fwd:]
                res_fwd = resample_curve_cubic_spline(v_fwd, i_fwd, grid_fwd)
                res_rev = resample_curve_cubic_spline(v_rev, i_rev, grid_rev[::-1])[::-1]
                if self.baseline_method == "airpls":
                    res_fwd, _ = apply_airpls_baseline(
                        grid_fwd,
                        res_fwd,
                        lam=self.airpls_lam,
                        diff_order=self.airpls_diff_order,
                        max_iter=self.airpls_max_iter,
                        tol=self.airpls_tol,
                    )
                    res_rev, _ = apply_airpls_baseline(
                        grid_rev[::-1],
                        res_rev[::-1],
                        lam=self.airpls_lam,
                        diff_order=self.airpls_diff_order,
                        max_iter=self.airpls_max_iter,
                        tol=self.airpls_tol,
                    )
                    res_rev = res_rev[::-1]
                resampled = np.concatenate([res_fwd, res_rev])

            rows_currents.append(resampled)

        currents_matrix = np.vstack(rows_currents)
        metadata_df = pd.DataFrame(meta_records)
        return PreprocessedCurves(
            curve_ids=curve_ids,
            potential_grid_v=self.potential_grid_v_.copy(),
            currents_a=currents_matrix,
            metadata=metadata_df,
        )

    def transform(self, X: pd.DataFrame) -> np.ndarray:
        """Transform a validated CV DataFrame into a 2D array ``(n_curves, n_points)``."""
        return self.transform_to_bundle(X).currents_a
