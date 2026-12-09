"""Pages 5-6: Model Training (leakage-free group CV) and Model Evaluation."""

from __future__ import annotations

import warnings

import matplotlib.pyplot as plt
import pandas as pd
import streamlit as st
from app.components.plots import plot_pred_vs_actual, plot_residuals
from app.components.state import REPORTS_EXPERIMENTS_DIR

from nitrit.evaluate import (
    compare_model_results,
    compute_regression_metrics,
    compute_residual_table,
    save_experiment_record,
)
from nitrit.models import ModelName, run_group_cv_experiment


def render_model_training_page() -> None:
    """Page 5: Model selection, group validation setup, and training execution."""
    st.header("Model Training")
    df: pd.DataFrame | None = st.session_state["cv_dataframe"]
    if df is None:
        st.info("Muat dataset terlebih dahulu pada halaman Data Explorer.")
        return

    c1, c2 = st.columns(2, gap="large")
    with c1:
        selected_models = st.multiselect(
            "Pilih model regresi",
            options=[
                "baseline_single_peak",
                "linear_regression_multifeature",
                "svr_rbf",
                "random_forest",
                "extra_trees",
            ],
            default=["baseline_single_peak", "svr_rbf", "random_forest", "extra_trees"],
        )
        feature_rep = st.selectbox(
            "Representasi fitur (untuk model non-baseline)",
            options=["curve", "peak"],
        )
        save_records = st.checkbox("Simpan log eksperimen ke reports/experiments/", value=True)

    with c2:
        group_col = st.selectbox("Kolom kelompok validasi", options=["electrode_id", "batch_id"])
        strategy = st.selectbox("Strategi validasi luar", options=["group_kfold", "leave_one_group_out"])
        n_splits = st.number_input("Jumlah fold (Group K-Fold)", min_value=2, max_value=10, value=5)
        nested_cv = st.checkbox("Aktifkan Nested CV (tuning inner group fold)", value=True)
        seed = st.number_input("Random seed pelatihan", min_value=0, max_value=99999, value=42)

    prep_cfg = st.session_state["preprocess_params"]

    if st.button("Jalankan Pelatihan & Validasi Berkelompok", type="primary"):
        if not selected_models:
            st.warning("Pilih minimal satu model untuk dilatih.")
            return

        results = []
        progress = st.progress(0.0, text="Mempersiapkan pelatihan...")
        captured_warnings: list[str] = []

        with warnings.catch_warnings(record=True) as w_list:
            warnings.simplefilter("always")
            for idx, m_name in enumerate(selected_models):
                progress.progress(
                    idx / len(selected_models),
                    text=f"Melatih {m_name} (split first, fit later)...",
                )
                rep = "single_peak" if m_name == "baseline_single_peak" else feature_rep
                res = run_group_cv_experiment(
                    df,
                    model_name=m_name,  # type: ignore[arg-type]
                    group_column=group_col,
                    strategy=strategy,  # type: ignore[arg-type]
                    n_splits=int(n_splits),
                    nested_cv=bool(nested_cv),
                    feature_representation=rep,  # type: ignore[arg-type]
                    branch=prep_cfg["branch"],
                    n_points=prep_cfg["n_points"],
                    baseline_method=prep_cfg["baseline_method"],
                    airpls_lam=prep_cfg["airpls_lam"],
                    random_state=int(seed),
                )
                results.append(res)
                if save_records:
                    save_experiment_record(res, REPORTS_EXPERIMENTS_DIR, random_seed=int(seed))
            captured_warnings = sorted({str(w.message) for w in w_list})

        progress.progress(1.0, text="Pelatihan selesai.")
        st.session_state["cv_results"] = results

        for msg in captured_warnings:
            st.warning(msg)
        st.success(f"{len(results)} model selesai dievaluasi dengan validasi berkelompok.")


def render_model_evaluation_page() -> None:
    """Page 6: Quantitative metrics comparison, predicted vs actual, and residuals."""
    st.header("Model Evaluation")
    results = st.session_state["cv_results"]
    if not results:
        st.info("Belum ada hasil pelatihan. Jalankan pelatihan pada halaman Model Training.")
        return

    comp_df = compare_model_results(results)
    st.subheader("Tabel Perbandingan Model")
    st.dataframe(
        comp_df.style.format({"mae": "{:.4f}", "rmse": "{:.4f}", "r2": "{:.4f}", "nrmse": "{:.4f}"}),
        use_container_width=True,
    )

    model_map: dict[ModelName, object] = {r.model_name: r for r in results}
    chosen_name = st.selectbox("Pilih model untuk inspeksi residual", options=list(model_map.keys()))
    chosen = results[[r.model_name for r in results].index(chosen_name)]
    metrics = compute_regression_metrics(chosen.y_true, chosen.y_pred)

    m1, m2, m3, m4 = st.columns(4)
    m1.metric("MAE (uM)", f"{metrics.mae:.4f}")
    m2.metric("RMSE (uM)", f"{metrics.rmse:.4f}")
    m3.metric("R2", f"{metrics.r2:.4f}")
    m4.metric("NRMSE", f"{metrics.nrmse:.4f}")

    p1, p2 = st.columns(2)
    with p1:
        fig_pa = plot_pred_vs_actual(chosen)
        st.pyplot(fig_pa, use_container_width=True)
        plt.close(fig_pa)
    with p2:
        fig_res = plot_residuals(chosen)
        st.pyplot(fig_res, use_container_width=True)
        plt.close(fig_res)

    st.subheader("Tabel Residual Per Kurva")
    st.dataframe(compute_residual_table(chosen), use_container_width=True, height=240)
