"""Smoke tests for dashboard plotting and Streamlit AppTest entrypoint."""

import matplotlib.pyplot as plt
from app.components.plots import plot_cv_curves, plot_pred_vs_actual, plot_residuals
from streamlit.testing.v1 import AppTest

from nitrit.models import run_group_cv_experiment
from nitrit.synth import SyntheticCVConfig, generate_synthetic_cv_dataset


def test_dashboard_plots_render_without_error() -> None:
    df = generate_synthetic_cv_dataset(
        SyntheticCVConfig(
            random_seed=42,
            n_electrodes=3,
            n_batches=1,
            concentrations_uM=(0.0, 25.0, 50.0),
            n_points_per_half=25,
        )
    )
    fig_cv = plot_cv_curves(df)
    assert len(fig_cv.axes) == 1
    plt.close(fig_cv)

    res = run_group_cv_experiment(
        df,
        model_name="baseline_single_peak",
        n_splits=3,
        nested_cv=False,
        n_points=30,
    )
    fig_pa = plot_pred_vs_actual(res)
    fig_res = plot_residuals(res)
    assert len(fig_pa.axes) == 1
    assert len(fig_res.axes) == 1
    plt.close(fig_pa)
    plt.close(fig_res)


def test_streamlit_app_boots_cleanly_in_empty_state() -> None:
    at = AppTest.from_file("app/main.py", default_timeout=15)
    at.run()
    assert not at.exception
    assert len(at.header) >= 1
    assert at.header[0].value == "Overview"
