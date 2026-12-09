"""Pages 7-8: Explainability (SHAP & Permutation Control) and Experiment History."""

from __future__ import annotations

import json

import matplotlib.pyplot as plt
import pandas as pd
import streamlit as st
from app.components.plots import plot_shap_summary_bar
from app.components.state import REPORTS_EXPERIMENTS_DIR

from nitrit.explain import (
    COLLINEARITY_LIMITATION_NOTE,
    compute_shap_values,
    run_permutation_control,
)
from nitrit.features import (
    PEAK_FEATURE_COLUMNS,
    build_curve_feature_names,
    extract_curve_features,
    extract_peak_features,
)
from nitrit.models import get_model_spec
from nitrit.preprocess import CVSignalPreprocessor


def render_explainability_page() -> None:
    """Page 7: SHAP attribution analysis, limitations, and negative permutation control."""
    st.header("Explainability")
    df: pd.DataFrame | None = st.session_state["cv_dataframe"]
    if df is None:
        st.info("Muat dataset terlebih dahulu pada halaman Data Explorer.")
        return

    st.markdown(
        f'<div class="lab-card"><div class="lab-label">Keterbatasan Interpretasi</div>'
        f"{COLLINEARITY_LIMITATION_NOTE}</div>",
        unsafe_allow_html=True,
    )

    left, right = st.columns(2, gap="large")
    with left:
        st.subheader("Analisis Atribusi SHAP")
        shap_model = st.selectbox(
            "Model untuk SHAP",
            options=["linear_regression_multifeature", "random_forest", "extra_trees", "svr_rbf"],
        )
        rep = st.selectbox("Representasi fitur SHAP", options=["curve", "peak"])

        if st.button("Hitung Atribusi SHAP"):
            prep_cfg = st.session_state["preprocess_params"]
            prep = CVSignalPreprocessor(
                branch=prep_cfg["branch"],
                n_points=prep_cfg["n_points"],
                baseline_method=prep_cfg["baseline_method"],
                airpls_lam=prep_cfg["airpls_lam"],
            ).fit(df)
            bundle = prep.transform_to_bundle(df)
            if rep == "curve":
                X = extract_curve_features(bundle.currents_a, bundle.potential_grid_v).to_numpy()
                feat_names = build_curve_feature_names(bundle.potential_grid_v)
            else:
                X = extract_peak_features(bundle.currents_a, bundle.potential_grid_v).to_numpy()
                feat_names = list(PEAK_FEATURE_COLUMNS)

            y = bundle.metadata["concentration_uM"].to_numpy(dtype=float)
            spec = get_model_spec(shap_model)  # type: ignore[arg-type]
            fitted = spec.pipeline.fit(X, y)
            explanation = compute_shap_values(fitted, X, X, feat_names)
            st.session_state["shap_explanation"] = explanation
            st.session_state["shap_model_name"] = shap_model

        if st.session_state["shap_explanation"] is not None:
            exp = st.session_state["shap_explanation"]
            fig = plot_shap_summary_bar(exp)
            st.pyplot(fig, use_container_width=True)
            plt.close(fig)

    with right:
        st.subheader("Kontrol Negatif (Permutation Test)")
        perm_model = st.selectbox(
            "Model kontrol negatif",
            options=["baseline_single_peak", "linear_regression_multifeature", "random_forest", "extra_trees"],
        )
        n_perm = st.slider("Jumlah permutasi", min_value=3, max_value=20, value=5)

        if st.button("Jalankan Permutation Test"):
            prep_cfg = st.session_state["preprocess_params"]
            ctrl = run_permutation_control(
                df,
                model_name=perm_model,  # type: ignore[arg-type]
                n_permutations=int(n_perm),
                n_points=min(80, prep_cfg["n_points"]),
                baseline_method=prep_cfg["baseline_method"],
            )
            st.session_state["permutation_result"] = ctrl

        ctrl = st.session_state["permutation_result"]
        if ctrl is not None:
            c1, c2 = st.columns(2)
            c1.metric("R2 Label Asli", f"{ctrl.real_r2:.4f}")
            c2.metric("Rata-rata R2 Acak", f"{ctrl.mean_permuted_r2:.4f}")
            c3, c4 = st.columns(2)
            c3.metric("RMSE Label Asli", f"{ctrl.real_rmse:.4f}")
            c4.metric("Rata-rata RMSE Acak", f"{ctrl.mean_permuted_rmse:.4f}")
            st.caption(f"Empirical p-value (RMSE): {ctrl.empirical_p_value_rmse:.4f}")


def render_experiment_history_page() -> None:
    """Page 8: Real JSON experiment records from reports/experiments/."""
    st.header("Experiment History")
    if not REPORTS_EXPERIMENTS_DIR.exists():
        st.info("Direktori riwayat eksperimen belum memiliki catatan.")
        return

    files = sorted(REPORTS_EXPERIMENTS_DIR.glob("*.json"), reverse=True)
    if not files:
        st.info("Belum ada riwayat eksperimen tersimpan di reports/experiments/.")
        return

    rows = []
    for f in files:
        try:
            data = json.loads(f.read_text(encoding="utf-8"))
            metrics = data.get("metrics", {})
            rows.append(
                {
                    "timestamp_utc": data.get("timestamp_utc"),
                    "model_name": data.get("model_name"),
                    "feature_representation": data.get("feature_representation"),
                    "baseline_method": data.get("baseline_method"),
                    "validation_strategy": data.get("validation_strategy"),
                    "mae": metrics.get("mae"),
                    "rmse": metrics.get("rmse"),
                    "r2": metrics.get("r2"),
                    "nrmse": metrics.get("nrmse"),
                    "data_origin": data.get("data_origin"),
                    "file": f.name,
                }
            )
        except Exception:
            continue

    if not rows:
        st.info("Belum ada berkas log eksperimen yang valid.")
        return

    history_df = pd.DataFrame(rows)
    st.dataframe(history_df, use_container_width=True, height=340)
