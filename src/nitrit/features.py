"""Feature extraction for Cyclic Voltammetry (CV) curves.

Provides two representations aligned with the comparative experimental design:
1. Explicit peak features (e.g. ``peak_current_a`` for single-peak baseline).
2. Fixed-length resampled curve vectors (``extract_curve_features``) for
   multivariate ML regression and SHAP potential-region attribution.
"""

from __future__ import annotations

from typing import Final

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, TransformerMixin

PEAK_FEATURE_COLUMNS: Final[tuple[str, ...]] = (
    "peak_current_a",
    "peak_potential_v",
    "peak_area_av",
    "mean_current_a",
    "std_current_a",
)


def _validate_curve_matrix(
    currents_a: np.ndarray,
    potential_grid_v: np.ndarray,
) -> tuple[np.ndarray, np.ndarray]:
    """Validate 2D current matrix and 1D potential grid alignment."""
    currents = np.asarray(currents_a, dtype=float)
    potentials = np.asarray(potential_grid_v, dtype=float)

    if currents.ndim != 2:
        raise ValueError(f"currents_a must be a 2D array; got shape {currents.shape}.")
    if potentials.ndim != 1:
        raise ValueError(
            f"potential_grid_v must be a 1D array; got shape {potentials.shape}."
        )
    if currents.shape[0] == 0:
        raise ValueError("currents_a must contain at least one curve.")
    if currents.shape[1] != potentials.shape[0]:
        raise ValueError(
            f"Column count of currents_a ({currents.shape[1]}) does not match "
            f"length of potential_grid_v ({potentials.shape[0]})."
        )
    if not (np.isfinite(currents).all() and np.isfinite(potentials).all()):
        raise ValueError("currents_a and potential_grid_v must be finite (no NaN or Inf).")
    return currents, potentials


def _validate_scan_rates(
    scan_rates_v_s: np.ndarray | list[float] | pd.Series,
    expected_len: int,
) -> np.ndarray:
    """Validate per-curve scan-rate array aligned with curve matrix rows."""
    sr = np.asarray(scan_rates_v_s, dtype=float)
    if sr.ndim != 1 or sr.shape[0] != expected_len:
        raise ValueError(
            f"scan_rates_v_s must be 1D of length {expected_len}; got shape {sr.shape}."
        )
    if not np.isfinite(sr).all() or (sr <= 0.0).any():
        raise ValueError("scan_rates_v_s must contain finite positive values (> 0).")
    return sr


def extract_peak_features(
    currents_a: np.ndarray,
    potential_grid_v: np.ndarray,
    *,
    peak_window_v: tuple[float, float] | None = None,
    scan_rates_v_s: np.ndarray | list[float] | pd.Series | None = None,
) -> pd.DataFrame:
    """Extract interpretable peak and summary features from preprocessed CV curves.

    Args:
        currents_a: 2D array of shape ``(n_curves, n_points)``.
        potential_grid_v: 1D array of potential values of shape ``(n_points,)``.
        peak_window_v: Optional ``(v_low, v_high)`` window restricting peak search.

    Returns:
        DataFrame of shape ``(n_curves, 5)`` with columns ``PEAK_FEATURE_COLUMNS``.
    """
    currents, potentials = _validate_curve_matrix(currents_a, potential_grid_v)

    if peak_window_v is not None:
        v_low, v_high = peak_window_v
        if v_high <= v_low:
            raise ValueError("peak_window_v must satisfy v_high > v_low.")
        mask = (potentials >= v_low) & (potentials <= v_high)
        if not mask.any():
            raise ValueError(
                f"No potential points fall inside peak_window_v={peak_window_v}."
            )
    else:
        mask = np.ones_like(potentials, dtype=bool)

    win_potentials = potentials[mask]
    win_currents = currents[:, mask]

    peak_indices = np.argmax(win_currents, axis=1)
    peak_current_a = win_currents[np.arange(win_currents.shape[0]), peak_indices]
    peak_potential_v = win_potentials[peak_indices]

    # Sort by potential before trapezoidal integration in case grid includes reverse sweep.
    sort_idx = np.argsort(win_potentials, kind="mergesort")
    peak_area_av = np.trapezoid(win_currents[:, sort_idx], x=win_potentials[sort_idx], axis=1)
    mean_current_a = np.mean(win_currents, axis=1)
    std_current_a = np.std(win_currents, axis=1)

    out = pd.DataFrame(
        {
            "peak_current_a": peak_current_a,
            "peak_potential_v": peak_potential_v,
            "peak_area_av": peak_area_av,
            "mean_current_a": mean_current_a,
            "std_current_a": std_current_a,
        },
        columns=list(PEAK_FEATURE_COLUMNS),
    )
    if scan_rates_v_s is not None:
        out["scan_rate_v_s"] = _validate_scan_rates(scan_rates_v_s, currents.shape[0])
    return out


def build_curve_feature_names(potential_grid_v: np.ndarray) -> list[str]:
    """Create deterministic feature names for fixed-length curve vectors."""
    potentials = np.asarray(potential_grid_v, dtype=float)
    return [f"pt_{idx:03d}_{v:+.4f}V" for idx, v in enumerate(potentials)]


def extract_curve_features(
    currents_a: np.ndarray,
    potential_grid_v: np.ndarray,
    *,
    scan_rates_v_s: np.ndarray | list[float] | pd.Series | None = None,
) -> pd.DataFrame:
    """Wrap a preprocessed curve matrix into a labeled feature DataFrame."""
    currents, potentials = _validate_curve_matrix(currents_a, potential_grid_v)
    columns = build_curve_feature_names(potentials)
    out = pd.DataFrame(currents, columns=columns)
    if scan_rates_v_s is not None:
        out["scan_rate_v_s"] = _validate_scan_rates(scan_rates_v_s, currents.shape[0])
    return out


class PeakFeatureTransformer(BaseEstimator, TransformerMixin):
    """Scikit-learn transformer converting curve matrices into peak feature arrays."""

    def __init__(
        self,
        potential_grid_v: np.ndarray,
        *,
        peak_window_v: tuple[float, float] | None = None,
        single_feature_only: bool = False,
    ) -> None:
        self.potential_grid_v = potential_grid_v
        self.peak_window_v = peak_window_v
        self.single_feature_only = single_feature_only

    def fit(self, X: np.ndarray, y: np.ndarray | None = None) -> PeakFeatureTransformer:
        """Stateless fit; stores feature names for downstream inspection."""
        self.feature_names_in_ = build_curve_feature_names(self.potential_grid_v)
        self.feature_names_out_ = (
            ["peak_current_a"] if self.single_feature_only else list(PEAK_FEATURE_COLUMNS)
        )
        return self

    def transform(self, X: np.ndarray) -> np.ndarray:
        """Extract peak features as a 2D numpy array."""
        df = extract_peak_features(
            X,
            self.potential_grid_v,
            peak_window_v=self.peak_window_v,
        )
        if self.single_feature_only:
            return df[["peak_current_a"]].to_numpy(dtype=float)
        return df.to_numpy(dtype=float)
