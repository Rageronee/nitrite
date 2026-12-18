"""Pydantic v2 request and response schemas for the nitrit-cv-ml FastAPI service."""

from typing import Any, Literal

from pydantic import BaseModel, Field

ModelNameLiteral = Literal[
    "baseline_single_peak",
    "linear_regression_multifeature",
    "svr_rbf",
    "random_forest",
    "extra_trees",
]
FeatureRepLiteral = Literal["single_peak", "peak", "curve"]
BranchLiteral = Literal["forward", "both"]
BaselineLiteral = Literal["none", "airpls"]
ValidationStrategyLiteral = Literal["group_kfold", "leave_one_group_out"]
SyntheticPresetLiteral = Literal["standard", "plausible_cv"]


class HealthResponse(BaseModel):
    """Response payload for ``GET /health``."""

    status: str
    package_version: str
    data_status: str
    supported_models: list[ModelNameLiteral]
    allowed_origins: list[str]


class CurveData(BaseModel):
    """Single cyclic voltammetry curve in internal tabular-equivalent format."""

    curve_id: str
    electrode_id: str
    batch_id: str
    concentration_uM: float = Field(ge=0.0)
    data_origin: str
    potential_v: list[float]
    current_a: list[float]
    scan_direction: list[float] | None = None


class DatasetSummaryPayload(BaseModel):
    """Dataset summary metadata mirroring ``nitrit.io.CVDatasetSummary``."""

    n_rows: int
    n_curves: int
    n_electrodes: int
    n_batches: int
    data_origin: str
    concentration_min_uM: float
    concentration_max_uM: float


class DatasetResponse(BaseModel):
    """Response payload for synthetic generation and in-memory CSV/TSV validation."""

    summary: DatasetSummaryPayload
    is_synthetic: bool
    provenance_banner: str
    curves: list[CurveData]


class SyntheticDataRequest(BaseModel):
    """Configuration payload for ``POST /data/synthetic``."""

    random_seed: int = 42
    n_electrodes: int = Field(default=5, ge=1, le=20)
    n_batches: int = Field(default=2, ge=1, le=10)
    concentrations_uM: list[float] = Field(
        default_factory=lambda: [0.0, 5.0, 10.0, 25.0, 50.0, 100.0],
        min_length=2,
    )
    replicates_per_concentration: int = Field(default=1, ge=1, le=5)
    n_points_per_half: int = Field(default=80, ge=10, le=500)
    noise_std_a: float = Field(default=1.5e-6, ge=0.0)
    preset: SyntheticPresetLiteral = "standard"


class PreprocessPreviewRequest(BaseModel):
    """Request payload for ``POST /preprocess/preview``."""

    curves: list[CurveData] = Field(min_length=1)
    curve_id: str | None = None
    branch: BranchLiteral = "forward"
    n_points: int = Field(default=120, ge=10, le=500)
    airpls_lam: float = Field(default=1_000_000.0, gt=0.0)


class PreprocessPreviewResponse(BaseModel):
    """Response payload comparing raw/resampled vs airPLS baseline-corrected CV signals."""

    curve_id: str
    data_origin: str
    is_synthetic: bool
    branch: BranchLiteral
    n_points: int
    raw_potential_v: list[float]
    raw_current_a: list[float]
    potential_grid_v: list[float]
    resampled_none_a: list[float]
    airpls_corrected_a: list[float]
    airpls_baseline_a: list[float]


class TrainGroupCVRequest(BaseModel):
    """Request payload for ``POST /train/group-cv``."""

    curves: list[CurveData] = Field(min_length=2)
    model_name: ModelNameLiteral
    group_column: str = "electrode_id"
    strategy: ValidationStrategyLiteral = "group_kfold"
    n_splits: int = Field(default=5, ge=2, le=20)
    nested_cv: bool = True
    inner_n_splits: int = Field(default=3, ge=2, le=10)
    feature_representation: FeatureRepLiteral | None = None
    branch: BranchLiteral = "forward"
    n_points: int = Field(default=120, ge=10, le=500)
    baseline_method: BaselineLiteral = "none"
    airpls_lam: float = Field(default=1_000_000.0, gt=0.0)
    random_state: int = 42


class RegressionMetricsPayload(BaseModel):
    """Regression metrics mirroring ``nitrit.evaluate.RegressionMetrics``."""

    mae: float
    rmse: float
    r2: float
    nrmse: float


class ResidualRecordPayload(BaseModel):
    """Single per-curve residual record from group-CV out-of-fold predictions."""

    curve_id: str
    group: str
    fold: int
    y_true: float
    y_pred: float
    residual: float
    abs_error: float


class TrainGroupCVResponse(BaseModel):
    """Response payload for ``POST /train/group-cv``."""

    model_name: ModelNameLiteral
    feature_representation: FeatureRepLiteral
    baseline_method: BaselineLiteral
    data_origin: str
    is_synthetic: bool
    resolved_outer_strategy: ValidationStrategyLiteral
    n_folds: int
    n_features: int
    metrics: RegressionMetricsPayload
    bootstrap_ci: dict[str, tuple[float, float]] | None = None
    best_params_per_fold: list[dict[str, Any]]
    residuals: list[ResidualRecordPayload]


class ShapRequest(BaseModel):
    """Request payload for ``POST /explain/shap``."""

    curves: list[CurveData] = Field(min_length=2)
    model_name: Literal[
        "linear_regression_multifeature",
        "svr_rbf",
        "random_forest",
        "extra_trees",
    ] = "random_forest"
    feature_representation: Literal["curve", "peak"] = "curve"
    branch: BranchLiteral = "forward"
    n_points: int = Field(default=100, ge=10, le=300)
    baseline_method: BaselineLiteral = "none"
    airpls_lam: float = Field(default=1_000_000.0, gt=0.0)
    top_k: int = Field(default=20, ge=1, le=100)
    random_state: int = 42


class ShapFeatureImportance(BaseModel):
    """Single feature attribution entry."""

    feature_name: str
    mean_abs_shap: float


class ShapResponse(BaseModel):
    """Response payload for ``POST /explain/shap``."""

    model_name: str
    feature_representation: Literal["curve", "peak"]
    data_origin: str
    is_synthetic: bool
    explainer_type: str
    limitations_note: str
    top_features: list[ShapFeatureImportance]
    potential_profile: list[ShapFeatureImportance]


class PermutationRequest(BaseModel):
    """Request payload for ``POST /explain/permutation``."""

    curves: list[CurveData] = Field(min_length=2)
    model_name: ModelNameLiteral = "random_forest"
    n_permutations: int = Field(default=5, ge=2, le=20)
    group_column: str = "electrode_id"
    strategy: ValidationStrategyLiteral = "group_kfold"
    n_splits: int = Field(default=5, ge=2, le=20)
    branch: BranchLiteral = "forward"
    n_points: int = Field(default=80, ge=10, le=300)
    baseline_method: BaselineLiteral = "none"
    random_state: int = 42


class PermutationResponse(BaseModel):
    """Response payload for ``POST /explain/permutation``."""

    model_name: ModelNameLiteral
    data_origin: str
    is_synthetic: bool
    n_permutations: int
    real_r2: float
    real_rmse: float
    permuted_r2_scores: list[float]
    permuted_rmse_scores: list[float]
    mean_permuted_r2: float
    mean_permuted_rmse: float
    empirical_p_value_rmse: float

