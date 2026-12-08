"""Smoke tests for PHASE 1 project foundation and core dependency imports."""

import importlib

import pytest


@pytest.mark.parametrize(
    "module_name",
    [
        "nitrit",
        "numpy",
        "scipy",
        "pandas",
        "sklearn",
        "shap",
        "pybaselines",
        "matplotlib",
        "seaborn",
        "streamlit",
        "yaml",
    ],
)
def test_core_imports(module_name: str) -> None:
    """Verify that all required core dependencies can be imported."""
    mod = importlib.import_module(module_name)
    assert mod is not None
