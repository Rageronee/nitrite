export type ModelName =
  | "baseline_single_peak"
  | "linear_regression_multifeature"
  | "svr_rbf"
  | "random_forest"
  | "extra_trees";

export type FeatureRep = "single_peak" | "peak" | "curve";
export type BranchMode = "forward" | "both";
export type BaselineMethod = "none" | "airpls";
export type ValidationStrategy = "group_kfold" | "leave_one_group_out";

export interface HealthResponse {
  status: string;
  package_version: string;
  data_status: string;
  supported_models: ModelName[];
  allowed_origins: string[];
}

export interface CurveData {
  curve_id: string;
  electrode_id: string;
  batch_id: string;
  concentration_uM: number;
  data_origin: string;
  potential_v: number[];
  current_a: number[];
  scan_direction?: number[] | null;
}

export interface DatasetSummary {
  n_rows: number;
  n_curves: number;
  n_electrodes: number;
  n_batches: number;
  data_origin: string;
  concentration_min_uM: number;
  concentration_max_uM: number;
}

export interface DatasetResponse {
  summary: DatasetSummary;
  is_synthetic: boolean;
  provenance_banner: string;
  curves: CurveData[];
}

export interface SyntheticDataRequest {
  random_seed: number;
  n_electrodes: number;
  n_batches: number;
  concentrations_uM: number[];
  replicates_per_concentration: number;
  n_points_per_half: number;
  noise_std_a: number;
  preset?: "standard" | "plausible_cv";
}

export interface PreprocessPreviewRequest {
  curves: CurveData[];
  curve_id?: string;
  branch: BranchMode;
  n_points: number;
  airpls_lam: number;
}

export interface PreprocessPreviewResponse {
  curve_id: string;
  data_origin: string;
  is_synthetic: boolean;
  branch: BranchMode;
  n_points: number;
  raw_potential_v: number[];
  raw_current_a: number[];
  potential_grid_v: number[];
  resampled_none_a: number[];
  airpls_corrected_a: number[];
  airpls_baseline_a: number[];
}

export interface TrainGroupCVRequest {
  curves: CurveData[];
  model_name: ModelName;
  group_column: string;
  strategy: ValidationStrategy;
  n_splits: number;
  nested_cv: boolean;
  inner_n_splits: number;
  feature_representation?: FeatureRep;
  branch: BranchMode;
  n_points: number;
  baseline_method: BaselineMethod;
  airpls_lam: number;
  random_state: number;
}

export interface RegressionMetrics {
  mae: number;
  rmse: number;
  r2: number;
  nrmse: number;
}

export interface ResidualRecord {
  curve_id: string;
  group: string;
  fold: number;
  y_true: number;
  y_pred: number;
  residual: number;
  abs_error: number;
}

export interface TrainGroupCVResponse {
  model_name: ModelName;
  feature_representation: FeatureRep;
  baseline_method: BaselineMethod;
  data_origin: string;
  is_synthetic: boolean;
  resolved_outer_strategy: ValidationStrategy;
  n_folds: number;
  n_features: number;
  metrics: RegressionMetrics;
  bootstrap_ci: Record<string, [number, number]> | null;
  best_params_per_fold: Record<string, unknown>[];
  residuals: ResidualRecord[];
}

export interface ShapRequest {
  curves: CurveData[];
  model_name: Exclude<ModelName, "baseline_single_peak">;
  feature_representation: "curve" | "peak";
  branch: BranchMode;
  n_points: number;
  baseline_method: BaselineMethod;
  airpls_lam: number;
  top_k: number;
  random_state: number;
}

export interface ShapFeatureImportance {
  feature_name: string;
  mean_abs_shap: number;
}

export interface ShapResponse {
  model_name: string;
  feature_representation: "curve" | "peak";
  data_origin: string;
  is_synthetic: boolean;
  explainer_type: string;
  limitations_note: string;
  top_features: ShapFeatureImportance[];
  potential_profile: ShapFeatureImportance[];
}

export interface PermutationRequest {
  curves: CurveData[];
  model_name: ModelName;
  n_permutations: number;
  group_column: string;
  strategy: ValidationStrategy;
  n_splits: number;
  branch: BranchMode;
  n_points: number;
  baseline_method: BaselineMethod;
  random_state: number;
}

export interface PermutationResponse {
  model_name: ModelName;
  data_origin: string;
  is_synthetic: boolean;
  n_permutations: number;
  real_r2: number;
  real_rmse: number;
  permuted_r2_scores: number[];
  permuted_rmse_scores: number[];
  mean_permuted_r2: number;
  mean_permuted_rmse: number;
  empirical_p_value_rmse: number;
}

export interface ExperimentRunRecord extends TrainGroupCVResponse {
  run_id: string;
  timestamp: string;
}

