"""Evaluation metrics, residual analysis, model comparison, and experiment logging.

Metric definitions:
- MAE: Mean Absolute Error (same unit as target, e.g., uM).
- RMSE: Root Mean Squared Error (same unit as target).
- R2: Coefficient of Determination (unitless).
- NRMSE: RMSE normalized by target range ``(y_max - y_min)`` (unitless).
- Recovery (%): ``100 * (y_pred / y_true)``; only valid when ``y_true > 0`` and
  experimental design supports spiking/reference recovery analysis.
- %RSD: ``100 * (std / mean)`` across replicate measurements (ddof=1).
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import UTC, datetime
from importlib.metadata import version as pkg_version
from pathlib import Path
from typing import Any, Literal

import numpy as np
import pandas as pd
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error

from nitrit.models import ModelCVResult

NRMSEMode = Literal["range", "mean"]


@dataclass(frozen=True)
class RegressionMetrics:
    """Core regression evaluation metrics."""

    mae: float
    rmse: float
    r2: float
    nrmse: float


def _validate_prediction_arrays(
    y_true: np.ndarray | list[float],
    y_pred: np.ndarray | list[float],
) -> tuple[np.ndarray, np.ndarray]:
    """Validate 1D finite target and prediction arrays of matching length."""
    yt = np.asarray(y_true, dtype=float)
    yp = np.asarray(y_pred, dtype=float)
    if yt.ndim != 1 or yp.ndim != 1:
        raise ValueError("y_true and y_pred must be 1D arrays.")
    if yt.size == 0:
        raise ValueError("y_true and y_pred must not be empty.")
    if yt.shape != yp.shape:
        raise ValueError(
            f"Shape mismatch: y_true {yt.shape} vs y_pred {yp.shape}."
        )
    if not (np.isfinite(yt).all() and np.isfinite(yp).all()):
        raise ValueError("y_true and y_pred must be finite (no NaN or Inf).")
    return yt, yp


def compute_regression_metrics(
    y_true: np.ndarray | list[float],
    y_pred: np.ndarray | list[float],
    *,
    nrmse_mode: NRMSEMode = "range",
) -> RegressionMetrics:
    """Compute MAE, RMSE, R2, and NRMSE for regression predictions."""
    yt, yp = _validate_prediction_arrays(y_true, y_pred)
    if yt.size < 2:
        raise ValueError("At least 2 samples are required to compute R2 and NRMSE.")

    mae = float(mean_absolute_error(yt, yp))
    rmse = float(root_mean_squared_error(yt, yp))
    r2 = float(r2_score(yt, yp))

    if nrmse_mode == "range":
        denom = float(np.max(yt) - np.min(yt))
        if denom <= 0.0:
            raise ValueError("Cannot compute range-normalized NRMSE when y_true is constant.")
    elif nrmse_mode == "mean":
        denom = float(np.mean(yt))
        if np.isclose(denom, 0.0):
            raise ValueError("Cannot compute mean-normalized NRMSE when mean(y_true) == 0.")
    else:
        raise ValueError(f"Unsupported nrmse_mode '{nrmse_mode}'.")

    nrmse = float(rmse / denom)
    return RegressionMetrics(mae=mae, rmse=rmse, r2=r2, nrmse=nrmse)


def compute_recovery_percent(
    y_true: np.ndarray | list[float],
    y_pred: np.ndarray | list[float],
) -> np.ndarray:
    """Compute per-sample Recovery (%) = 100 * y_pred / y_true for non-zero targets."""
    yt, yp = _validate_prediction_arrays(y_true, y_pred)
    if (yt <= 0.0).any():
        raise ValueError(
            "Recovery (%) requires strictly positive y_true values (> 0). "
            "Exclude blank (0 uM) samples before computing recovery."
        )
    return 100.0 * (yp / yt)


def compute_rsd_percent(values: np.ndarray | list[float]) -> float:
    """Compute Relative Standard Deviation (%RSD = 100 * std / mean) for replicates."""
    arr = np.asarray(values, dtype=float)
    if arr.ndim != 1 or arr.size < 2:
        raise ValueError("At least 2 replicate values are required to compute %RSD.")
    if not np.isfinite(arr).all():
        raise ValueError("Replicate values must be finite.")
    mean_val = float(np.mean(arr))
    if np.isclose(mean_val, 0.0):
        raise ValueError("Cannot compute %RSD when replicate mean is 0.")
    std_val = float(np.std(arr, ddof=1))
    return float(100.0 * std_val / abs(mean_val))


def bootstrap_metrics_ci(
    y_true: np.ndarray | list[float],
    y_pred: np.ndarray | list[float],
    *,
    n_bootstrap: int = 500,
    ci: float = 0.95,
    random_state: int = 42,
) -> dict[str, tuple[float, float]]:
    """Compute percentile bootstrap confidence intervals for MAE, RMSE, R2, and NRMSE."""
    yt, yp = _validate_prediction_arrays(y_true, y_pred)
    if n_bootstrap < 50:
        raise ValueError("n_bootstrap must be >= 50.")
    if not (0.0 < ci < 1.0):
        raise ValueError("ci must be strictly between 0 and 1.")

    rng = np.random.default_rng(random_state)
    n = yt.size
    maes, rmses, r2s, nrmses = [], [], [], []

    for _ in range(n_bootstrap):
        idx = rng.integers(0, n, size=n)
        yt_b, yp_b = yt[idx], yp[idx]
        if np.ptp(yt_b) <= 0.0:
            continue
        m = compute_regression_metrics(yt_b, yp_b)
        maes.append(m.mae)
        rmses.append(m.rmse)
        r2s.append(m.r2)
        nrmses.append(m.nrmse)

    if not maes:
        raise ValueError("Bootstrap resampling produced only constant target samples.")

    alpha = 1.0 - ci
    low_q = 100.0 * (alpha / 2.0)
    high_q = 100.0 * (1.0 - alpha / 2.0)

    return {
        "mae": (float(np.percentile(maes, low_q)), float(np.percentile(maes, high_q))),
        "rmse": (float(np.percentile(rmses, low_q)), float(np.percentile(rmses, high_q))),
        "r2": (float(np.percentile(r2s, low_q)), float(np.percentile(r2s, high_q))),
        "nrmse": (float(np.percentile(nrmses, low_q)), float(np.percentile(nrmses, high_q))),
    }


def compute_residual_table(result: ModelCVResult) -> pd.DataFrame:
    """Build a per-curve residual analysis DataFrame from ``ModelCVResult``."""
    residuals = result.y_true - result.y_pred
    return pd.DataFrame(
        {
            "curve_id": result.curve_ids,
            "group": result.groups.tolist(),
            "fold": result.fold_assignments.tolist(),
            "y_true": result.y_true,
            "y_pred": result.y_pred,
            "residual": residuals,
            "abs_error": np.abs(residuals),
        }
    )


def compare_model_results(results: list[ModelCVResult]) -> pd.DataFrame:
    """Summarize and compare multiple ``ModelCVResult`` runs sorted by RMSE ascending."""
    if not results:
        raise ValueError("results list must not be empty.")

    rows: list[dict[str, Any]] = []
    for res in results:
        metrics = compute_regression_metrics(res.y_true, res.y_pred)
        rows.append(
            {
                "model_name": res.model_name,
                "feature_representation": res.feature_representation,
                "baseline_method": res.baseline_method,
                "validation_strategy": res.resolved_outer_strategy,
                "n_folds": res.n_folds,
                "n_samples": int(res.y_true.size),
                "mae": metrics.mae,
                "rmse": metrics.rmse,
                "r2": metrics.r2,
                "nrmse": metrics.nrmse,
                "data_origin": res.data_origin,
            }
        )

    df = pd.DataFrame(rows)
    return df.sort_values("rmse", ascending=True, kind="mergesort").reset_index(drop=True)


def save_experiment_record(
    result: ModelCVResult,
    output_dir: str | Path,
    *,
    random_seed: int = 42,
    extra_config: dict[str, Any] | None = None,
) -> Path:
    """Persist a reproducible JSON experiment record to ``output_dir``."""
    metrics = compute_regression_metrics(result.y_true, result.y_pred)
    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    timestamp = datetime.now(UTC).strftime("%Y%m%dT%H%M%SZ")
    filename = f"{timestamp}_{result.model_name}_{result.baseline_method}.json"
    out_path = out_dir / filename

    lib_versions: dict[str, str] = {}
    for pkg in ("numpy", "scipy", "pandas", "scikit-learn", "shap", "pybaselines"):
        try:
            lib_versions[pkg] = pkg_version(pkg)
        except Exception:
            lib_versions[pkg] = "unknown"

    payload = {
        "timestamp_utc": timestamp,
        "data_origin": result.data_origin,
        "random_seed": random_seed,
        "model_name": result.model_name,
        "feature_representation": result.feature_representation,
        "baseline_method": result.baseline_method,
        "validation_strategy": result.resolved_outer_strategy,
        "n_folds": result.n_folds,
        "n_samples": int(result.y_true.size),
        "metrics": {
            "mae": metrics.mae,
            "rmse": metrics.rmse,
            "r2": metrics.r2,
            "nrmse": metrics.nrmse,
        },
        "best_params_per_fold": result.best_params_per_fold,
        "library_versions": lib_versions,
        "extra_config": extra_config or {},
    }
    out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return out_path
