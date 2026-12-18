"""FastAPI thin REST wrapper around the ``nitrit`` core ML and DSP modules."""

from __future__ import annotations

import io
import os
from importlib.metadata import PackageNotFoundError, version

import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from api.schemas import (
    CurveData,
    DatasetResponse,
    DatasetSummaryPayload,
    HealthResponse,
    ModelNameLiteral,
    PermutationRequest,
    PermutationResponse,
    PreprocessPreviewRequest,
    PreprocessPreviewResponse,
    RegressionMetricsPayload,
    ResidualRecordPayload,
    ShapFeatureImportance,
    ShapRequest,
    ShapResponse,
    SyntheticDataRequest,
    TrainGroupCVRequest,
    TrainGroupCVResponse,
)
from nitrit.evaluate import (
    bootstrap_metrics_ci,
    compute_regression_metrics,
    compute_residual_table,
)
from nitrit.explain import compute_shap_values, run_permutation_control
from nitrit.features import (
    PEAK_FEATURE_COLUMNS,
    build_curve_feature_names,
    extract_curve_features,
    extract_peak_features,
)
from nitrit.io import (
    SYNTHETIC_ORIGIN_LABEL,
    DataValidationError,
    summarize_cv_dataframe,
    validate_cv_dataframe,
)
from nitrit.models import get_model_spec, run_group_cv_experiment
from nitrit.preprocess import CVSignalPreprocessor
from nitrit.synth import (
    SyntheticCVConfig,
    electrochemically_plausible_config,
    generate_synthetic_cv_dataset,
)

SUPPORTED_MODELS: list[ModelNameLiteral] = [
    "baseline_single_peak",
    "linear_regression_multifeature",
    "svr_rbf",
    "random_forest",
    "extra_trees",
]


def _get_package_version() -> str:
    """Return installed ``nitrit-cv-ml`` version string."""
    try:
        return version("nitrit-cv-ml")
    except PackageNotFoundError:
        return "0.1.0"


def _parse_allowed_origins() -> list[str]:
    """Read comma-separated CORS origins from ``ALLOWED_ORIGINS``."""
    raw = os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    )
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


def _provenance_banner(data_origin: str) -> str:
    """Build explicit data-origin provenance banner text."""
    if data_origin == SYNTHETIC_ORIGIN_LABEL:
        return (
            "SYNTHETIC / TEST ONLY — Data uji sintetis; dilarang digunakan untuk "
            "mengklaim akurasi model atau menetapkan metode terbaik."
        )
    return (
        f"{data_origin} — Data eksperimen diproses sementara di memori sesi "
        "(tidak disimpan ke disk atau repositori)."
    )


def _dataframe_to_curves(df: pd.DataFrame) -> list[CurveData]:
    """Convert a validated CV DataFrame into compact per-curve JSON objects."""
    curves: list[CurveData] = []
    has_scan_dir = "scan_direction" in df.columns
    for curve_id, group in df.groupby("curve_id", sort=False):
        first = group.iloc[0]
        curves.append(
            CurveData(
                curve_id=str(curve_id),
                electrode_id=str(first["electrode_id"]),
                batch_id=str(first["batch_id"]),
                concentration_uM=float(first["concentration_uM"]),
                data_origin=str(first["data_origin"]),
                potential_v=[float(v) for v in group["potential_v"].tolist()],
                current_a=[float(i) for i in group["current_a"].tolist()],
                scan_direction=(
                    [float(s) for s in group["scan_direction"].tolist()]
                    if has_scan_dir
                    else None
                ),
            )
        )
    return curves


def _curves_to_dataframe(curves: list[CurveData]) -> pd.DataFrame:
    """Reconstruct an internal-format CV DataFrame from JSON curve payloads."""
    rows: list[dict[str, object]] = []
    for curve in curves:
        if len(curve.potential_v) != len(curve.current_a):
            raise ValueError(
                f"Curve '{curve.curve_id}' has mismatched potential_v and current_a lengths."
            )
        if curve.scan_direction is not None and len(curve.scan_direction) != len(curve.potential_v):
            raise ValueError(
                f"Curve '{curve.curve_id}' has mismatched scan_direction length."
            )
        for idx, (pot, cur) in enumerate(zip(curve.potential_v, curve.current_a, strict=True)):
            row: dict[str, object] = {
                "curve_id": curve.curve_id,
                "electrode_id": curve.electrode_id,
                "batch_id": curve.batch_id,
                "concentration_uM": curve.concentration_uM,
                "data_origin": curve.data_origin,
                "potential_v": pot,
                "current_a": cur,
            }
            if curve.scan_direction is not None:
                row["scan_direction"] = curve.scan_direction[idx]
            rows.append(row)
    return validate_cv_dataframe(pd.DataFrame(rows))


def _build_dataset_response(df: pd.DataFrame) -> DatasetResponse:
    """Validate DataFrame and serialize summary + curves response."""
    validated = validate_cv_dataframe(df)
    summary = summarize_cv_dataframe(validated)
    return DatasetResponse(
        summary=DatasetSummaryPayload(
            n_rows=summary.n_rows,
            n_curves=summary.n_curves,
            n_electrodes=summary.n_electrodes,
            n_batches=summary.n_batches,
            data_origin=summary.data_origin,
            concentration_min_uM=summary.concentration_min_uM,
            concentration_max_uM=summary.concentration_max_uM,
        ),
        is_synthetic=(summary.data_origin == SYNTHETIC_ORIGIN_LABEL),
        provenance_banner=_provenance_banner(summary.data_origin),
        curves=_dataframe_to_curves(validated),
    )


allowed_origins = _parse_allowed_origins()
allowed_origin_regex = os.getenv(
    "ALLOWED_ORIGIN_REGEX",
    r"^https://.*\.vercel\.app$",
)

app = FastAPI(
    title="Nitrit-CV-ML API",
    version=_get_package_version(),
    description=(
        "Thin FastAPI wrapper over src/nitrit/ for RGO Cyclic Voltammetry "
        "signal processing, leakage-free group-CV regression, and SHAP explainability."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=allowed_origin_regex,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    """Return service health, package version, and BRIN data availability status."""
    return HealthResponse(
        status="ok",
        package_version=_get_package_version(),
        data_status="awaiting_brin_data",
        supported_models=SUPPORTED_MODELS,
        allowed_origins=allowed_origins,
    )


@app.post("/data/synthetic", response_model=DatasetResponse)
def create_synthetic_dataset(req: SyntheticDataRequest) -> DatasetResponse:
    """Generate a labeled ``SYNTHETIC / TEST ONLY`` CV dataset in memory."""
    try:
        if req.preset == "plausible_cv":
            cfg = electrochemically_plausible_config(
                random_seed=req.random_seed,
                n_electrodes=req.n_electrodes,
                n_batches=req.n_batches,
                concentrations_uM=tuple(req.concentrations_uM),
                replicates_per_concentration=req.replicates_per_concentration,
                n_points_per_half=req.n_points_per_half,
                noise_std_a=req.noise_std_a,
            )
        else:
            cfg = SyntheticCVConfig(
                random_seed=req.random_seed,
                n_electrodes=req.n_electrodes,
                n_batches=req.n_batches,
                concentrations_uM=tuple(req.concentrations_uM),
                replicates_per_concentration=req.replicates_per_concentration,
                n_points_per_half=req.n_points_per_half,
                noise_std_a=req.noise_std_a,
            )
        df = generate_synthetic_cv_dataset(cfg)
        return _build_dataset_response(df)
    except (DataValidationError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/data/validate", response_model=DatasetResponse)
async def validate_uploaded_dataset(file: UploadFile = File(...)) -> DatasetResponse:  # noqa: B008
    """Validate an uploaded CSV/TSV dataset strictly in memory without disk storage."""
    try:
        raw_bytes = await file.read()
        if not raw_bytes:
            raise HTTPException(status_code=422, detail="Uploaded file is empty.")

        filename = (file.filename or "upload.csv").lower()
        sep = "\t" if filename.endswith((".tsv", ".txt")) else ","
        df = pd.read_csv(io.BytesIO(raw_bytes), sep=sep)
        return _build_dataset_response(df)
    except HTTPException:
        raise
    except (DataValidationError, ValueError, UnicodeDecodeError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:  # pragma: no cover - defensive parse guard
        raise HTTPException(status_code=422, detail=f"Failed to parse file: {exc}") from exc


@app.post("/preprocess/preview", response_model=PreprocessPreviewResponse)
def preview_preprocessing(req: PreprocessPreviewRequest) -> PreprocessPreviewResponse:
    """Preview per-curve ``CubicSpline`` resampling and ``none`` vs ``airPLS`` baseline."""
    try:
        df = _curves_to_dataframe(req.curves)
        target_curve_id = req.curve_id or str(df["curve_id"].iloc[0])
        sub_df = df[df["curve_id"] == target_curve_id].copy()
        if sub_df.empty:
            raise ValueError(f"Curve '{target_curve_id}' not found in dataset.")

        prep_none = CVSignalPreprocessor(
            branch=req.branch,
            n_points=req.n_points,
            baseline_method="none",
        ).fit(sub_df)
        bundle_none = prep_none.transform_to_bundle(sub_df)

        prep_airpls = CVSignalPreprocessor(
            branch=req.branch,
            n_points=req.n_points,
            baseline_method="airpls",
            airpls_lam=req.airpls_lam,
        ).fit(sub_df)
        bundle_airpls = prep_airpls.transform_to_bundle(sub_df)

        none_arr = bundle_none.currents_a[0]
        airpls_arr = bundle_airpls.currents_a[0]
        baseline_arr = none_arr - airpls_arr
        origin = str(sub_df["data_origin"].iloc[0])

        return PreprocessPreviewResponse(
            curve_id=target_curve_id,
            data_origin=origin,
            is_synthetic=(origin == SYNTHETIC_ORIGIN_LABEL),
            branch=req.branch,
            n_points=req.n_points,
            raw_potential_v=[float(v) for v in sub_df["potential_v"].tolist()],
            raw_current_a=[float(i) for i in sub_df["current_a"].tolist()],
            potential_grid_v=[float(v) for v in bundle_none.potential_grid_v.tolist()],
            resampled_none_a=[float(i) for i in none_arr.tolist()],
            airpls_corrected_a=[float(i) for i in airpls_arr.tolist()],
            airpls_baseline_a=[float(b) for b in baseline_arr.tolist()],
        )
    except (DataValidationError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/train/group-cv", response_model=TrainGroupCVResponse)
def train_group_cv(req: TrainGroupCVRequest) -> TrainGroupCVResponse:
    """Run leakage-free group cross-validation using ``run_group_cv_experiment``."""
    try:
        df = _curves_to_dataframe(req.curves)
        result = run_group_cv_experiment(
            df,
            model_name=req.model_name,
            group_column=req.group_column,
            strategy=req.strategy,
            n_splits=req.n_splits,
            nested_cv=req.nested_cv,
            inner_n_splits=req.inner_n_splits,
            feature_representation=req.feature_representation,
            branch=req.branch,
            n_points=req.n_points,
            baseline_method=req.baseline_method,
            airpls_lam=req.airpls_lam,
            random_state=req.random_state,
        )
        metrics = compute_regression_metrics(result.y_true, result.y_pred)
        ci_payload: dict[str, tuple[float, float]] | None = None
        if len(result.y_true) >= 4:
            try:
                ci_payload = bootstrap_metrics_ci(
                    result.y_true,
                    result.y_pred,
                    n_bootstrap=200,
                    random_state=req.random_state,
                )
            except ValueError:
                ci_payload = None

        residual_df = compute_residual_table(result)
        residuals = [
            ResidualRecordPayload(
                curve_id=str(row["curve_id"]),
                group=str(row["group"]),
                fold=int(row["fold"]),
                y_true=float(row["y_true"]),
                y_pred=float(row["y_pred"]),
                residual=float(row["residual"]),
                abs_error=float(row["abs_error"]),
            )
            for _, row in residual_df.iterrows()
        ]

        return TrainGroupCVResponse(
            model_name=result.model_name,
            feature_representation=result.feature_representation,
            baseline_method=result.baseline_method,
            data_origin=result.data_origin,
            is_synthetic=(result.data_origin == SYNTHETIC_ORIGIN_LABEL),
            resolved_outer_strategy=result.resolved_outer_strategy,
            n_folds=result.n_folds,
            n_features=len(result.feature_names),
            metrics=RegressionMetricsPayload(
                mae=metrics.mae,
                rmse=metrics.rmse,
                r2=metrics.r2,
                nrmse=metrics.nrmse,
            ),
            bootstrap_ci=ci_payload,
            best_params_per_fold=result.best_params_per_fold,
            residuals=residuals,
        )
    except (DataValidationError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/explain/shap", response_model=ShapResponse)
def explain_shap(req: ShapRequest) -> ShapResponse:
    """Compute SHAP attributions consistent with the fitted pipeline scaler."""
    try:
        df = _curves_to_dataframe(req.curves)
        prep = CVSignalPreprocessor(
            branch=req.branch,
            n_points=req.n_points,
            baseline_method=req.baseline_method,
            airpls_lam=req.airpls_lam,
        ).fit(df)
        bundle = prep.transform_to_bundle(df)

        if req.feature_representation == "curve":
            X = extract_curve_features(bundle.currents_a, bundle.potential_grid_v).to_numpy()
            feat_names = build_curve_feature_names(bundle.potential_grid_v)
        else:
            X = extract_peak_features(bundle.currents_a, bundle.potential_grid_v).to_numpy()
            feat_names = list(PEAK_FEATURE_COLUMNS)

        y = bundle.metadata["concentration_uM"].to_numpy(dtype=float)
        spec = get_model_spec(req.model_name, random_state=req.random_state)
        fitted = spec.pipeline.fit(X, y)
        explanation = compute_shap_values(
            fitted,
            X,
            X,
            feat_names,
            random_state=req.random_state,
        )

        top_features = [
            ShapFeatureImportance(feature_name=str(name), mean_abs_shap=float(val))
            for name, val in explanation.mean_abs_shap.head(req.top_k).items()
        ]
        ordered_lookup = explanation.mean_abs_shap.to_dict()
        potential_profile = [
            ShapFeatureImportance(
                feature_name=name,
                mean_abs_shap=float(ordered_lookup.get(name, 0.0)),
            )
            for name in explanation.feature_names
        ]
        origin = str(df["data_origin"].iloc[0])

        return ShapResponse(
            model_name=req.model_name,
            feature_representation=req.feature_representation,
            data_origin=origin,
            is_synthetic=(origin == SYNTHETIC_ORIGIN_LABEL),
            explainer_type=explanation.explainer_type,
            limitations_note=explanation.limitations_note,
            top_features=top_features,
            potential_profile=potential_profile,
        )
    except (DataValidationError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/explain/permutation", response_model=PermutationResponse)
def explain_permutation(req: PermutationRequest) -> PermutationResponse:
    """Run negative-control permutation test across the leakage-free CV pipeline."""
    try:
        df = _curves_to_dataframe(req.curves)
        ctrl = run_permutation_control(
            df,
            model_name=req.model_name,
            n_permutations=req.n_permutations,
            group_column=req.group_column,
            strategy=req.strategy,
            n_splits=req.n_splits,
            branch=req.branch,
            n_points=req.n_points,
            baseline_method=req.baseline_method,
            random_state=req.random_state,
        )
        origin = str(df["data_origin"].iloc[0])
        return PermutationResponse(
            model_name=ctrl.model_name,
            data_origin=origin,
            is_synthetic=(origin == SYNTHETIC_ORIGIN_LABEL),
            n_permutations=req.n_permutations,
            real_r2=ctrl.real_r2,
            real_rmse=ctrl.real_rmse,
            permuted_r2_scores=ctrl.permuted_r2_scores,
            permuted_rmse_scores=ctrl.permuted_rmse_scores,
            mean_permuted_r2=ctrl.mean_permuted_r2,
            mean_permuted_rmse=ctrl.mean_permuted_rmse,
            empirical_p_value_rmse=ctrl.empirical_p_value_rmse,
        )
    except (DataValidationError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

