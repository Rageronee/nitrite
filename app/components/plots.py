"""Pure Matplotlib figure builders for CV visualization, evaluation, and SHAP."""

from __future__ import annotations

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from matplotlib.figure import Figure

from nitrit.explain import ShapExplanation
from nitrit.models import ModelCVResult


def plot_cv_curves(
    df: pd.DataFrame,
    *,
    max_curves: int = 12,
    color_by: str = "concentration_uM",
) -> Figure:
    """Plot raw Potential (V) vs Current (A) CV curves."""
    fig, ax = plt.subplots(figsize=(7.2, 4.2), dpi=140)
    curve_ids = df["curve_id"].unique()[:max_curves]
    cmap = plt.get_cmap("viridis")
    n_c = max(len(curve_ids) - 1, 1)

    for idx, cid in enumerate(curve_ids):
        sub = df[df["curve_id"] == cid]
        if "point_index" in sub.columns:
            sub = sub.sort_values("point_index")
        label_val = sub[color_by].iloc[0]
        label = (
            f"{cid} ({label_val:.1f} uM)"
            if color_by == "concentration_uM"
            else f"{cid} ({label_val})"
        )
        ax.plot(
            sub["potential_v"],
            sub["current_a"] * 1e6,
            linewidth=1.35,
            alpha=0.88,
            color=cmap(idx / n_c),
            label=label,
        )

    ax.set_xlabel("Potensial (V)")
    ax.set_ylabel("Arus (uA)")
    ax.set_title("Kurva Cyclic Voltammetry (Maks. 12 Kurva Ditampilkan)")
    ax.legend(fontsize=7.2, frameon=False, ncol=2, loc="best")
    fig.tight_layout()
    return fig


def plot_preprocessing_comparison(
    potential_grid_v: np.ndarray,
    raw_current_a: np.ndarray,
    processed_current_a: np.ndarray,
    baseline_a: np.ndarray | None,
    curve_id: str,
) -> Figure:
    """Plot a single resampled curve before and after baseline correction."""
    fig, ax = plt.subplots(figsize=(7.2, 4.0), dpi=140)
    ax.plot(
        potential_grid_v,
        raw_current_a * 1e6,
        color="#64748B",
        linewidth=1.3,
        label="Resampled (tanpa koreksi)",
    )
    if baseline_a is not None:
        ax.plot(
            potential_grid_v,
            baseline_a * 1e6,
            color="#B45309",
            linestyle="--",
            linewidth=1.2,
            label="Estimasi baseline airPLS",
        )
    ax.plot(
        potential_grid_v,
        processed_current_a * 1e6,
        color="#1D4ED8",
        linewidth=1.6,
        label="Setelah koreksi",
    )
    ax.set_xlabel("Potensial (V)")
    ax.set_ylabel("Arus (uA)")
    ax.set_title(f"Perbandingan Pra-pemrosesan ({curve_id})")
    ax.legend(fontsize=8.0, frameon=False)
    fig.tight_layout()
    return fig


def plot_pred_vs_actual(result: ModelCVResult) -> Figure:
    """Plot out-of-fold predicted vs actual nitrite concentrations."""
    fig, ax = plt.subplots(figsize=(5.4, 4.3), dpi=140)
    ax.scatter(
        result.y_true,
        result.y_pred,
        color="#1D4ED8",
        alpha=0.82,
        edgecolors="#FFFFFF",
        linewidth=0.6,
        s=46,
    )
    lo = float(min(result.y_true.min(), result.y_pred.min()))
    hi = float(max(result.y_true.max(), result.y_pred.max()))
    ax.plot([lo, hi], [lo, hi], color="#475569", linestyle="--", linewidth=1.1, label="Ideal y = x")
    ax.set_xlabel("Konsentrasi Aktual (uM)")
    ax.set_ylabel("Konsentrasi Prediksi (uM)")
    ax.set_title(f"Aktual vs Prediksi: {result.model_name}")
    ax.legend(frameon=False, fontsize=8.0)
    fig.tight_layout()
    return fig


def plot_residuals(result: ModelCVResult) -> Figure:
    """Plot out-of-fold residuals against predicted values."""
    residuals = result.y_true - result.y_pred
    fig, ax = plt.subplots(figsize=(5.4, 4.3), dpi=140)
    ax.axhline(0.0, color="#475569", linestyle="--", linewidth=1.1)
    ax.scatter(
        result.y_pred,
        residuals,
        color="#0F766E",
        alpha=0.82,
        edgecolors="#FFFFFF",
        linewidth=0.6,
        s=46,
    )
    ax.set_xlabel("Konsentrasi Prediksi (uM)")
    ax.set_ylabel("Residual (Aktual - Prediksi, uM)")
    ax.set_title(f"Analisis Residual: {result.model_name}")
    fig.tight_layout()
    return fig


def plot_shap_summary_bar(explanation: ShapExplanation, *, top_k: int = 15) -> Figure:
    """Plot top-k features ranked by mean absolute SHAP attribution."""
    top = explanation.mean_abs_shap.head(top_k).iloc[::-1]
    fig, ax = plt.subplots(figsize=(6.8, max(3.4, 0.26 * len(top) + 1.2)), dpi=140)
    ax.barh(top.index.tolist(), top.to_numpy(), color="#1D4ED8", height=0.65)
    ax.set_xlabel("Mean |SHAP value|")
    ax.set_title(f"Atribusi Fitur Teratas ({explanation.explainer_type})")
    fig.tight_layout()
    return fig
