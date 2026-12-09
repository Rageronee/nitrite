"""Pages 1-4: Overview, Data Explorer, CV Visualization, and Preprocessing."""

from __future__ import annotations

import io

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import streamlit as st
from app.components.plots import plot_cv_curves, plot_preprocessing_comparison

from nitrit.io import (
    DataValidationError,
    summarize_cv_dataframe,
    validate_cv_dataframe,
)
from nitrit.preprocess import CVSignalPreprocessor, apply_airpls_baseline
from nitrit.synth import SyntheticCVConfig, generate_synthetic_cv_dataset


def _card(label: str, value: str, sub: str = "") -> None:
    st.markdown(
        f'<div class="lab-card">'
        f'<div class="lab-label">{label}</div>'
        f'<div class="lab-value">{value}</div>'
        f'<div class="lab-sub">{sub}</div>'
        f"</div>",
        unsafe_allow_html=True,
    )


def render_overview_page() -> None:
    """Page 1: Project overview, dataset status, and experiment summary."""
    st.header("Overview")
    st.caption(
        "Purwarupa instrumen analisis regresi machine learning untuk prediksi konsentrasi "
        "nitrit dari sinyal Cyclic Voltammetry elektroda Reduced Graphene Oxide."
    )

    summary = st.session_state["dataset_summary"]
    results = st.session_state["cv_results"]
    shap_exp = st.session_state["shap_explanation"]

    c1, c2, c3, c4 = st.columns(4)
    with c1:
        _card(
            "Status Data BRIN",
            "Pending" if summary is None or "SYNTHETIC" in summary.data_origin else "Loaded",
            "Data eksperimen sekunder PRSN BRIN",
        )
    with c2:
        _card(
            "Kurva Aktif",
            str(summary.n_curves) if summary else "0",
            f"{summary.n_electrodes} elektroda, {summary.n_batches} batch" if summary else "Belum ada dataset",
        )
    with c3:
        _card(
            "Rentang Konsentrasi",
            f"{summary.concentration_min_uM:.1f} - {summary.concentration_max_uM:.1f}" if summary else "-",
            "Satuan uM" if summary else "Menunggu data",
        )
    with c4:
        _card(
            "Model Terlatih (Sesi)",
            str(len(results)),
            "Validasi berkelompok bebas kebocoran",
        )

    st.subheader("Status Alur Kerja Pipeline")
    stages = [
        ("1. Data Input", "Siap" if summary is not None else "Belum dimuat", summary is not None),
        ("2. Preprocessing", "Terkonfigurasi", True),
        ("3. Group Validation", f"{len(results)} model" if results else "Menunggu latih", bool(results)),
        ("4. Evaluation", "Tersedia" if results else "Menunggu latih", bool(results)),
        ("5. Explainability", "Selesai" if shap_exp is not None else "Opsional", shap_exp is not None),
    ]
    stage_html = '<div class="stage-grid">' + "".join(
        f'<div class="stage-item {"stage-done" if ok else "stage-pending"}">'
        f'<div class="stage-title">{title}</div>'
        f'<div class="stage-status">{status}</div>'
        f"</div>"
        for title, status, ok in stages
    ) + "</div>"
    st.markdown(stage_html, unsafe_allow_html=True)

    col_a, col_b = st.columns([1.2, 1.0], gap="large")
    with col_a:
        st.subheader("Spesifikasi Eksperimen Terdaftar")
        spec_df = pd.DataFrame(
            [
                {"Komponen": "Baseline", "Konfigurasi": "Linear Regression 1-fitur (peak_current_a)"},
                {"Komponen": "Model Pembanding", "Konfigurasi": "Linear Multivariat, SVR-RBF, Random Forest, Extra Trees"},
                {"Komponen": "Pra-pemrosesan", "Konfigurasi": "Cubic Spline resampling + eksperimen baseline airPLS"},
                {"Komponen": "Validasi", "Konfigurasi": "Group K-Fold / Leave-One-Group-Out + Nested CV"},
                {"Komponen": "Interpretabilitas", "Konfigurasi": "SHAP + Permutation Test (kontrol negatif)"},
            ]
        )
        st.dataframe(spec_df, use_container_width=True, hide_index=True)

    with col_b:
        st.subheader("Mulai Cepat Pengujian")
        st.markdown(
            '<div class="lab-card">'
            "Sambil menunggu berkas eksperimen BRIN, Anda dapat memuat dataset uji sintetis "
            "(berlabel SYNTHETIC / TEST ONLY) untuk mencoba seluruh halaman visualisasi, "
            "preprocessing airPLS, pelatihan model, dan SHAP."
            "</div>",
            unsafe_allow_html=True,
        )
        if st.button("Muat Dataset Uji Sintetis (5 Elektroda)", type="primary"):
            synth_df = generate_synthetic_cv_dataset(SyntheticCVConfig(random_seed=42))
            st.session_state["cv_dataframe"] = synth_df
            st.session_state["dataset_summary"] = summarize_cv_dataframe(synth_df)
            st.session_state["preprocessed_bundle"] = None
            st.session_state["cv_results"] = []
            st.rerun()


def render_data_explorer_page() -> None:
    """Page 2: Upload CV file or generate synthetic test-only data, preview, quality checks."""
    st.header("Data Explorer")

    left, right = st.columns([1.15, 1.0], gap="large")
    with left:
        st.subheader("Unggah Berkas CV")
        uploaded = st.file_uploader(
            "Pilih berkas CSV atau TSV sesuai skema internal",
            type=["csv", "tsv", "txt"],
        )
        if uploaded is not None:
            try:
                sep = "," if uploaded.name.lower().endswith(".csv") else "\t"
                raw_df = pd.read_csv(io.BytesIO(uploaded.getvalue()), sep=sep)
                validated = validate_cv_dataframe(raw_df)
                st.session_state["cv_dataframe"] = validated
                st.session_state["dataset_summary"] = summarize_cv_dataframe(validated)
                st.session_state["preprocessed_bundle"] = None
                st.session_state["cv_results"] = []
                st.success(f"Berkas {uploaded.name} valid dan berhasil dimuat.")
            except (DataValidationError, Exception) as exc:
                st.error(f"Validasi berkas gagal: {exc}")

    with right:
        st.subheader("Generator Uji Sintetis")
        st.caption("Khusus verifikasi teknis pipeline saat data BRIN belum tersedia.")
        col_a, col_b = st.columns(2)
        with col_a:
            n_elec = st.number_input("Jumlah elektroda", min_value=2, max_value=20, value=5)
            n_batch = st.number_input("Jumlah batch", min_value=1, max_value=10, value=2)
        with col_b:
            seed = st.number_input("Random seed", min_value=0, max_value=99999, value=42)
            noise_ua = st.number_input("Noise std (uA)", min_value=0.0, max_value=20.0, value=1.5)

        if st.button("Buat Dataset Uji Sintetis", type="primary"):
            cfg = SyntheticCVConfig(
                random_seed=int(seed),
                n_electrodes=int(n_elec),
                n_batches=int(n_batch),
                noise_std_a=float(noise_ua) * 1e-6,
            )
            synth_df = generate_synthetic_cv_dataset(cfg)
            st.session_state["cv_dataframe"] = synth_df
            st.session_state["dataset_summary"] = summarize_cv_dataframe(synth_df)
            st.session_state["preprocessed_bundle"] = None
            st.session_state["cv_results"] = []
            st.info("Dataset uji sintetis (SYNTHETIC / TEST ONLY) telah dimuat.")

    df: pd.DataFrame | None = st.session_state["cv_dataframe"]
    if df is None:
        st.info("Belum ada data untuk diperiksa. Unggah berkas atau buat data uji sintetis.")
        return

    summary = st.session_state["dataset_summary"]
    st.subheader("Ringkasan Kualitas Data")
    q1, q2, q3 = st.columns(3)
    with q1:
        _card("Total Baris", f"{summary.n_rows:,}", f"{summary.n_curves} kurva unik")
    with q2:
        _card("Nilai NaN / Inf", "0", "Lolos validasi skema")
    with q3:
        _card("Asal Data", summary.data_origin, "Pemisahan ketat aktif")

    st.subheader("Pratinjau Tabel (100 Baris Pertama)")
    st.dataframe(df.head(100), use_container_width=True, height=260)


def render_cv_visualization_page() -> None:
    """Page 3: Potential vs Current curves and multi-curve comparison."""
    st.header("CV Visualization")
    df: pd.DataFrame | None = st.session_state["cv_dataframe"]
    if df is None:
        st.info("Muat dataset terlebih dahulu pada halaman Data Explorer.")
        return

    c1, c2 = st.columns([1, 2])
    with c1:
        color_by = st.selectbox(
            "Label legenda kurva",
            options=["concentration_uM", "electrode_id", "batch_id"],
        )
        max_curves = st.slider("Maksimum kurva ditampilkan", min_value=2, max_value=24, value=12)
        electrodes = ["Semua"] + sorted(df["electrode_id"].unique().tolist())
        selected_elec = st.selectbox("Filter elektroda", options=electrodes)

    plot_df = df if selected_elec == "Semua" else df[df["electrode_id"] == selected_elec]
    with c2:
        fig = plot_cv_curves(plot_df, max_curves=max_curves, color_by=color_by)
        st.pyplot(fig, use_container_width=True)
        plt.close(fig)


def render_preprocessing_page() -> None:
    """Page 4: Resampling, airPLS baseline correction, and visual inspection."""
    st.header("Preprocessing")
    df: pd.DataFrame | None = st.session_state["cv_dataframe"]
    if df is None:
        st.info("Muat dataset terlebih dahulu pada halaman Data Explorer.")
        return

    ctrl, view = st.columns([1, 1.8], gap="large")
    with ctrl:
        branch = st.selectbox("Cabang sapuan CV", options=["forward", "both"])
        n_points = st.slider("Jumlah titik resampling", min_value=50, max_value=400, value=200, step=25)
        baseline_method = st.selectbox("Koreksi baseline", options=["none", "airpls"])
        airpls_lam = st.number_input(
            "Parameter lambda airPLS",
            min_value=10.0,
            max_value=1e9,
            value=1_000_000.0,
            format="%.0f",
            disabled=(baseline_method != "airpls"),
        )
        curve_ids = df["curve_id"].unique().tolist()
        preview_id = st.selectbox("Kurva pratinjau", options=curve_ids)

        st.session_state["preprocess_params"] = {
            "branch": branch,
            "n_points": int(n_points),
            "baseline_method": baseline_method,
            "airpls_lam": float(airpls_lam),
        }

    # Preview only on the selected curves; full ML training still fits per-fold.
    prep_raw = CVSignalPreprocessor(
        branch=branch,  # type: ignore[arg-type]
        n_points=int(n_points),
        baseline_method="none",
    ).fit(df)
    raw_bundle = prep_raw.transform_to_bundle(df)

    idx = raw_bundle.curve_ids.index(preview_id)
    grid_v = raw_bundle.potential_grid_v
    raw_i = raw_bundle.currents_a[idx]

    if baseline_method == "airpls" and branch == "forward":
        proc_i, est_base = apply_airpls_baseline(grid_v, raw_i, lam=float(airpls_lam))
    elif baseline_method == "airpls":
        prep_corr = CVSignalPreprocessor(
            branch=branch,  # type: ignore[arg-type]
            n_points=int(n_points),
            baseline_method="airpls",
            airpls_lam=float(airpls_lam),
        ).fit(df)
        proc_i = prep_corr.transform_to_bundle(df).currents_a[idx]
        est_base = raw_i - proc_i
    else:
        proc_i = raw_i
        est_base = None

    with view:
        fig = plot_preprocessing_comparison(grid_v, raw_i, proc_i, est_base, preview_id)
        st.pyplot(fig, use_container_width=True)
        plt.close(fig)
        if not np.isfinite(proc_i).all():
            st.error("Hasil pra-pemrosesan mengandung nilai tidak terhingga.")
