"""Streamlit dashboard entrypoint for Nitrit-CV-ML."""

from __future__ import annotations

import sys
from pathlib import Path

import streamlit as st

_ROOT = str(Path(__file__).resolve().parents[1])
if _ROOT not in sys.path:
    sys.path.insert(0, _ROOT)

from app.components.analysis_pages import (  # noqa: E402
    render_experiment_history_page,
    render_explainability_page,
)
from app.components.data_pages import (  # noqa: E402
    render_cv_visualization_page,
    render_data_explorer_page,
    render_overview_page,
    render_preprocessing_page,
)
from app.components.model_pages import (  # noqa: E402
    render_model_evaluation_page,
    render_model_training_page,
)
from app.components.state import init_session_state  # noqa: E402
from app.components.theme import apply_scientific_theme, render_origin_banner  # noqa: E402

PAGES = {
    "Overview": render_overview_page,
    "Data Explorer": render_data_explorer_page,
    "CV Visualization": render_cv_visualization_page,
    "Preprocessing": render_preprocessing_page,
    "Model Training": render_model_training_page,
    "Model Evaluation": render_model_evaluation_page,
    "Explainability": render_explainability_page,
    "Experiment History": render_experiment_history_page,
}


def main() -> None:
    """Configure page layout, scientific theme, navigation, and render active page."""
    st.set_page_config(
        page_title="Nitrit-CV-ML | RGO Voltammetry Analysis",
        layout="wide",
        initial_sidebar_state="expanded",
    )
    apply_scientific_theme()
    init_session_state()

    with st.sidebar:
        st.markdown("### Nitrit-CV-ML")
        st.caption("Analisis Regresi Voltametri Elektroda RGO")
        selected_page = st.radio(
            "Navigasi",
            options=list(PAGES.keys()),
            label_visibility="collapsed",
        )
        st.divider()
        st.caption("Komputasi CPU-only | Validasi berkelompok anti-leakage")

    summary = st.session_state["dataset_summary"]
    render_origin_banner(
        data_origin=summary.data_origin if summary else None,
        n_curves=summary.n_curves if summary else 0,
    )

    PAGES[selected_page]()


if __name__ == "__main__":
    main()
