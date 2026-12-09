"""Restrained scientific-instrument visual theme for Streamlit and Matplotlib."""

from __future__ import annotations

import matplotlib as mpl
import streamlit as st


def apply_scientific_theme() -> None:
    """Inject clean laboratory CSS and configure Matplotlib defaults."""
    mpl.rcParams.update(
        {
            "figure.facecolor": "#FFFFFF",
            "axes.facecolor": "#FFFFFF",
            "axes.edgecolor": "#CBD5E1",
            "axes.labelcolor": "#141B24",
            "axes.titlecolor": "#141B24",
            "xtick.color": "#475569",
            "ytick.color": "#475569",
            "grid.color": "#E2E8F0",
            "grid.linestyle": "-",
            "grid.linewidth": 0.6,
            "axes.grid": True,
            "axes.spines.top": False,
            "axes.spines.right": False,
            "font.size": 9.5,
            "axes.titlesize": 10.5,
            "axes.labelsize": 9.5,
        }
    )

    st.markdown(
        """
        <style>
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap');

        .stApp {
            background-color: #F7F8FA;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        }
        [data-testid="stSidebar"] {
            background-color: #FFFFFF;
            border-right: 1px solid #E2E6EC;
        }
        header[data-testid="stHeader"] {
            background-color: rgba(247, 248, 250, 0.9);
            backdrop-filter: blur(6px);
            border-bottom: 1px solid #E2E6EC;
        }
        .block-container {
            padding-top: 4.25rem;
            padding-bottom: 3rem;
            max-width: 1180px;
        }
        h1, h2, h3 {
            font-weight: 600;
            letter-spacing: -0.015em;
            color: #141B24;
        }
        .lab-card {
            background: #FFFFFF;
            border: 1px solid #E2E6EC;
            border-radius: 6px;
            padding: 1.05rem 1.2rem;
            margin-bottom: 0.9rem;
        }
        .lab-label {
            font-size: 0.72rem;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.06em;
            color: #5A6577;
            margin-bottom: 0.25rem;
        }
        .lab-value {
            font-family: 'JetBrains Mono', monospace;
            font-size: 1.3rem;
            font-weight: 500;
            color: #141B24;
        }
        .lab-sub {
            font-size: 0.8rem;
            color: #5A6577;
            margin-top: 0.2rem;
        }
        .stage-grid {
            display: grid;
            grid-template-columns: repeat(5, 1fr);
            gap: 0.6rem;
            margin: 0.75rem 0 1.25rem 0;
        }
        .stage-item {
            background: #FFFFFF;
            border: 1px solid #E2E6EC;
            border-radius: 6px;
            padding: 0.75rem 0.85rem;
        }
        .stage-done {
            border-left: 3px solid #0F766E;
        }
        .stage-pending {
            border-left: 3px solid #CBD5E1;
        }
        .stage-title {
            font-size: 0.78rem;
            font-weight: 600;
            color: #141B24;
        }
        .stage-status {
            font-size: 0.72rem;
            color: #5A6577;
            margin-top: 0.15rem;
        }
        .origin-banner {
            border-radius: 6px;
            padding: 0.65rem 1rem;
            margin-bottom: 1.25rem;
            font-size: 0.84rem;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        .origin-synthetic {
            background: #FEF3C7;
            border: 1px solid #F59E0B;
            color: #78350F;
        }
        .origin-empty {
            background: #FFFFFF;
            border: 1px solid #E2E6EC;
            color: #475569;
        }
        .origin-brin {
            background: #ECFDF5;
            border: 1px solid #10B981;
            color: #065F46;
        }
        div[data-testid="stMetricValue"] {
            font-family: 'JetBrains Mono', monospace;
            font-size: 1.35rem;
        }
        </style>
        """,
        unsafe_allow_html=True,
    )


def render_origin_banner(data_origin: str | None, n_curves: int = 0) -> None:
    """Render an explicit dataset provenance banner at the top of each page."""
    if data_origin is None:
        st.markdown(
            '<div class="origin-banner origin-empty">'
            "<span>Dataset aktif: belum ada data dimuat. Data eksperimen BRIN belum tersedia.</span>"
            "<span>Menunggu Data</span>"
            "</div>",
            unsafe_allow_html=True,
        )
    elif "SYNTHETIC" in data_origin:
        st.markdown(
            f'<div class="origin-banner origin-synthetic">'
            f"<span>Mode uji: <strong>{data_origin}</strong> ({n_curves} kurva). "
            "Hanya untuk verifikasi pipeline, bukan hasil penelitian.</span>"
            "<span>NON-RISET</span>"
            "</div>",
            unsafe_allow_html=True,
        )
    else:
        st.markdown(
            f'<div class="origin-banner origin-brin">'
            f"<span>Dataset aktif: <strong>{data_origin}</strong> ({n_curves} kurva).</span>"
            "<span>DATA EKSPERIMEN</span>"
            "</div>",
            unsafe_allow_html=True,
        )
