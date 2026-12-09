"""Session state management and YAML configuration loading for the dashboard."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import streamlit as st
import yaml

PROJECT_ROOT = Path(__file__).resolve().parents[2]
CONFIGS_DIR = PROJECT_ROOT / "configs"
REPORTS_EXPERIMENTS_DIR = PROJECT_ROOT / "reports" / "experiments"


def init_session_state() -> None:
    """Initialize required Streamlit session state keys safely."""
    defaults: dict[str, Any] = {
        "cv_dataframe": None,
        "dataset_summary": None,
        "preprocessed_bundle": None,
        "preprocess_params": {
            "branch": "forward",
            "n_points": 200,
            "baseline_method": "none",
            "airpls_lam": 1_000_000.0,
        },
        "cv_results": [],
        "shap_explanation": None,
        "shap_model_name": None,
        "permutation_result": None,
    }
    for key, val in defaults.items():
        if key not in st.session_state:
            st.session_state[key] = val


def load_yaml_config(filename: str) -> dict[str, Any]:
    """Load a YAML configuration file from ``configs/``."""
    cfg_path = CONFIGS_DIR / filename
    if not cfg_path.exists():
        return {}
    return yaml.safe_load(cfg_path.read_text(encoding="utf-8")) or {}
