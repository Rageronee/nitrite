"use client";

import { Activity, BarChart3, Play, ShieldAlert } from "lucide-react";
import type { Data } from "plotly.js-dist-min";
import { useState } from "react";
import { PlotlyChart } from "@/components/PlotlyChart";
import { explainPermutation, explainShap, trainGroupCV } from "@/lib/api";
import type {
  BaselineMethod,
  BranchMode,
  DatasetResponse,
  ExperimentRunRecord,
  FeatureRep,
  ModelName,
  PermutationResponse,
  ShapResponse,
  ValidationStrategy,
} from "@/lib/types";

const MODEL_OPTIONS: { value: ModelName; label: string }[] = [
  { value: "baseline_single_peak", label: "Baseline Single Peak (Linear)" },
  { value: "linear_regression_multifeature", label: "Linear Regression (Multi-Feature)" },
  { value: "svr_rbf", label: "SVR (RBF Kernel)" },
  { value: "random_forest", label: "Random Forest Regressor" },
  { value: "extra_trees", label: "Extra Trees Regressor" },
];

interface ModelTrainingViewProps {
  dataset: DatasetResponse | null;
  onExperimentComplete: (record: ExperimentRunRecord) => void;
  onGoToEvaluation: () => void;
}

export function ModelTrainingView({
  dataset,
  onExperimentComplete,
  onGoToEvaluation,
}: ModelTrainingViewProps) {
  const [modelName, setModelName] = useState<ModelName>("random_forest");
  const [strategy, setStrategy] = useState<ValidationStrategy>("group_kfold");
  const [nSplits, setNSplits] = useState(5);
  const [nestedCv, setNestedCv] = useState(false);
  const [baselineMethod, setBaselineMethod] = useState<BaselineMethod>("none");
  const [branch, setBranch] = useState<BranchMode>("forward");
  const [nPoints, setNPoints] = useState(100);
  const [featureRep, setFeatureRep] = useState<FeatureRep | "auto">("auto");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastRun, setLastRun] = useState<ExperimentRunRecord | null>(null);

  if (!dataset) {
    return (
      <div className="rounded border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Muat dataset terlebih dahulu di tab <span className="font-semibold">Data Explorer</span>{" "}
        sebelum melatih model Group-CV.
      </div>
    );
  }

  async function handleTrain() {
    if (!dataset) return;
    setLoading(true);
    setError(null);
    try {
      const resolvedRep =
        modelName === "baseline_single_peak"
          ? "single_peak"
          : featureRep === "auto"
            ? undefined
            : featureRep;

      const res = await trainGroupCV({
        curves: dataset.curves,
        model_name: modelName,
        group_column: "electrode_id",
        strategy,
        n_splits: nSplits,
        nested_cv: nestedCv,
        inner_n_splits: 3,
        feature_representation: resolvedRep,
        branch,
        n_points: nPoints,
        baseline_method: baselineMethod,
        airpls_lam: 1000000,
        random_state: 42,
      });
      const record: ExperimentRunRecord = {
        ...res,
        run_id: `run-${Date.now().toString(36)}`,
        timestamp: new Date().toLocaleTimeString("id-ID"),
      };
      setLastRun(record);
      onExperimentComplete(record);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Training gagal.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Model Training (Group-Based Cross-Validation)
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          Menjalankan <span className="font-mono">run_group_cv_experiment</span> dengan
          pemisahan ketat per <span className="font-mono">electrode_id</span> dan
          scaler di-fit hanya pada training fold.
        </p>
      </div>

      <div className="grid gap-4 rounded border border-slate-200 bg-white p-5 sm:grid-cols-3">
        <label className="space-y-1 text-xs">
          <span className="font-medium text-slate-700">Algoritma Regresi</span>
          <select
            value={modelName}
            onChange={(e) => setModelName(e.target.value as ModelName)}
            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
          >
            {MODEL_OPTIONS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-slate-700">Strategi Validasi Grup</span>
          <select
            value={strategy}
            onChange={(e) => setStrategy(e.target.value as ValidationStrategy)}
            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
          >
            <option value="group_kfold">group_kfold</option>
            <option value="leave_one_group_out">leave_one_group_out (LOGO)</option>
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-slate-700">n_splits (auto fallback ke LOGO)</span>
          <input
            type="number"
            min={2}
            max={15}
            value={nSplits}
            onChange={(e) => setNSplits(Number(e.target.value))}
            className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-slate-700">Baseline Correction</span>
          <select
            value={baselineMethod}
            onChange={(e) => setBaselineMethod(e.target.value as BaselineMethod)}
            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
          >
            <option value="none">none</option>
            <option value="airpls">airpls</option>
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-slate-700">Representasi Fitur</span>
          <select
            value={modelName === "baseline_single_peak" ? "single_peak" : featureRep}
            disabled={modelName === "baseline_single_peak"}
            onChange={(e) => setFeatureRep(e.target.value as FeatureRep | "auto")}
            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono disabled:bg-slate-100"
          >
            <option value="auto">auto (default model)</option>
            <option value="curve">curve</option>
            <option value="peak">peak</option>
            <option value="single_peak">single_peak</option>
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-700">Branch</span>
            <select
              value={branch}
              onChange={(e) => setBranch(e.target.value as BranchMode)}
              className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono"
            >
              <option value="forward">forward</option>
              <option value="both">both</option>
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-medium text-slate-700">Grid Points</span>
            <input
              type="number"
              min={20}
              max={300}
              value={nPoints}
              onChange={(e) => setNPoints(Number(e.target.value))}
              className="w-full rounded border border-slate-300 px-2 py-1.5 font-mono"
            />
          </label>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 sm:col-span-2">
          <input
            type="checkbox"
            checked={nestedCv}
            onChange={(e) => setNestedCv(e.target.checked)}
            className="rounded border-slate-300"
          />
          Aktifkan Nested Inner Group-CV Tuning (lebih lambat, mencari hyperparameter optimal per fold)
        </label>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleTrain}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {loading ? "Melatih Model..." : "Jalankan Group-CV"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {lastRun && (
        <div className="rounded border border-emerald-200 bg-emerald-50/50 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-mono font-semibold text-slate-900">
                Selesai: {lastRun.model_name}
              </span>{" "}
              <span className="text-slate-600">
                ({lastRun.resolved_outer_strategy}, {lastRun.n_folds} folds,{" "}
                {lastRun.n_features} fitur, origin={lastRun.data_origin})
              </span>
            </div>
            <button
              type="button"
              onClick={onGoToEvaluation}
              className="rounded border border-slate-300 bg-white px-3 py-1 font-medium text-slate-800 hover:bg-slate-50"
            >
              Lihat Detail Evaluasi →
            </button>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-3 font-mono tabular-nums">
            <div>RMSE: {lastRun.metrics.rmse.toFixed(3)} uM</div>
            <div>MAE: {lastRun.metrics.mae.toFixed(3)} uM</div>
            <div>R2: {lastRun.metrics.r2.toFixed(4)}</div>
            <div>NRMSE: {(lastRun.metrics.nrmse * 100).toFixed(2)}%</div>
          </div>
        </div>
      )}
    </div>
  );
}

interface ModelEvaluationViewProps {
  activeRun: ExperimentRunRecord | null;
}

export function ModelEvaluationView({ activeRun }: ModelEvaluationViewProps) {
  if (!activeRun) {
    return (
      <div className="rounded border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Jalankan eksperimen di tab <span className="font-semibold">Model Training</span>{" "}
        untuk melihat evaluasi metrik, scatter aktual vs prediksi, dan residual.
      </div>
    );
  }

  const yTrue = activeRun.residuals.map((r) => r.y_true);
  const yPred = activeRun.residuals.map((r) => r.y_pred);
  const minVal = Math.min(...yTrue, ...yPred);
  const maxVal = Math.max(...yTrue, ...yPred);

  const scatterData: Data[] = [
    {
      type: "scatter",
      mode: "markers",
      name: "Out-of-Fold Predictions",
      x: yTrue,
      y: yPred,
      text: activeRun.residuals.map(
        (r) => `${r.curve_id} (${r.group}, fold ${r.fold})`
      ),
      marker: { color: "#1d4ed8", size: 8, opacity: 0.85 },
      hovertemplate:
        "<b>%{text}</b><br>Actual: %{x:.2f} uM<br>Predicted: %{y:.2f} uM<extra></extra>",
    },
    {
      type: "scatter",
      mode: "lines",
      name: "Ideal (y = x)",
      x: [minVal, maxVal],
      y: [minVal, maxVal],
      line: { color: "#64748b", width: 1.5, dash: "dash" },
    },
  ];

  const residualData: Data[] = [
    {
      type: "scatter",
      mode: "markers",
      name: "Residuals (y_true - y_pred)",
      x: yPred,
      y: activeRun.residuals.map((r) => r.residual),
      text: activeRun.residuals.map((r) => `${r.curve_id} (${r.group})`),
      marker: { color: "#0f766e", size: 8, opacity: 0.85 },
      hovertemplate:
        "<b>%{text}</b><br>Predicted: %{x:.2f} uM<br>Residual: %{y:.2f} uM<extra></extra>",
    },
    {
      type: "scatter",
      mode: "lines",
      name: "Zero Error",
      x: [minVal, maxVal],
      y: [0, 0],
      line: { color: "#94a3b8", width: 1.2, dash: "dot" },
    },
  ];

  const ci = activeRun.bootstrap_ci;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Model Evaluation & Residual Diagnostics
        </h1>
        <p className="mt-1 font-mono text-xs text-slate-600">
          {activeRun.model_name} · {activeRun.feature_representation} · baseline=
          {activeRun.baseline_method} · {activeRun.resolved_outer_strategy} (
          {activeRun.n_folds} folds) · origin={activeRun.data_origin}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        {[
          {
            label: "RMSE (uM)",
            val: activeRun.metrics.rmse.toFixed(3),
            ci: ci?.rmse ? `[${ci.rmse[0].toFixed(2)}, ${ci.rmse[1].toFixed(2)}]` : null,
          },
          {
            label: "MAE (uM)",
            val: activeRun.metrics.mae.toFixed(3),
            ci: ci?.mae ? `[${ci.mae[0].toFixed(2)}, ${ci.mae[1].toFixed(2)}]` : null,
          },
          {
            label: "R2 Score",
            val: activeRun.metrics.r2.toFixed(4),
            ci: ci?.r2 ? `[${ci.r2[0].toFixed(3)}, ${ci.r2[1].toFixed(3)}]` : null,
          },
          {
            label: "NRMSE (%)",
            val: `${(activeRun.metrics.nrmse * 100).toFixed(2)}%`,
            ci: ci?.nrmse
              ? `[${(ci.nrmse[0] * 100).toFixed(1)}%, ${(ci.nrmse[1] * 100).toFixed(1)}%]`
              : null,
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded border border-slate-200 bg-white px-4 py-3"
          >
            <div className="text-[11px] font-medium uppercase text-slate-500">
              {card.label}
            </div>
            <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-900">
              {card.val}
            </div>
            {card.ci && (
              <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                95% CI: {card.ci}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <PlotlyChart
          data={scatterData}
          height={370}
          layout={{
            title: { text: "Actual vs Predicted Concentration", font: { size: 13 } },
            xaxis: { title: { text: "Actual Concentration (uM)" } },
            yaxis: { title: { text: "Predicted Concentration (uM)" } },
          }}
        />
        <PlotlyChart
          data={residualData}
          height={370}
          layout={{
            title: { text: "Residual Plot (y_true - y_pred)", font: { size: 13 } },
            xaxis: { title: { text: "Predicted Concentration (uM)" } },
            yaxis: { title: { text: "Residual (uM)" } },
          }}
        />
      </div>

      <div className="overflow-hidden rounded border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-800">
          Tabel Residual Out-of-Fold ({activeRun.residuals.length} kurva)
        </div>
        <div className="max-h-64 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Curve ID</th>
                <th className="px-4 py-2">Group</th>
                <th className="px-4 py-2 text-right">Fold</th>
                <th className="px-4 py-2 text-right">Actual (uM)</th>
                <th className="px-4 py-2 text-right">Pred (uM)</th>
                <th className="px-4 py-2 text-right">Residual</th>
                <th className="px-4 py-2 text-right">|Error|</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {activeRun.residuals.map((r) => (
                <tr key={r.curve_id} className="hover:bg-slate-50">
                  <td className="px-4 py-1.5">{r.curve_id}</td>
                  <td className="px-4 py-1.5">{r.group}</td>
                  <td className="px-4 py-1.5 text-right">{r.fold}</td>
                  <td className="px-4 py-1.5 text-right">{r.y_true.toFixed(2)}</td>
                  <td className="px-4 py-1.5 text-right">{r.y_pred.toFixed(2)}</td>
                  <td className="px-4 py-1.5 text-right">{r.residual.toFixed(2)}</td>
                  <td className="px-4 py-1.5 text-right">{r.abs_error.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface ExplainabilityViewProps {
  dataset: DatasetResponse | null;
}

export function ExplainabilityView({ dataset }: ExplainabilityViewProps) {
  const [shapModel, setShapModel] = useState<
    "linear_regression_multifeature" | "svr_rbf" | "random_forest" | "extra_trees"
  >("random_forest");
  const [shapRep, setShapRep] = useState<"curve" | "peak">("curve");
  const [shapRes, setShapRes] = useState<ShapResponse | null>(null);
  const [shapLoading, setShapLoading] = useState(false);

  const [permModel, setPermModel] = useState<ModelName>("baseline_single_peak");
  const [nPerm, setNPerm] = useState(5);
  const [permRes, setPermRes] = useState<PermutationResponse | null>(null);
  const [permLoading, setPermLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);

  if (!dataset) {
    return (
      <div className="rounded border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Muat dataset terlebih dahulu di tab <span className="font-semibold">Data Explorer</span>{" "}
        untuk menjalankan analisis SHAP dan Permutation Test.
      </div>
    );
  }

  async function handleRunShap() {
    if (!dataset) return;
    setShapLoading(true);
    setError(null);
    try {
      const res = await explainShap({
        curves: dataset.curves,
        model_name: shapModel,
        feature_representation: shapRep,
        branch: "forward",
        n_points: 80,
        baseline_method: "none",
        airpls_lam: 1000000,
        top_k: 15,
        random_state: 42,
      });
      setShapRes(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "SHAP gagal dijalankan.");
    } finally {
      setShapLoading(false);
    }
  }

  async function handleRunPerm() {
    if (!dataset) return;
    setPermLoading(true);
    setError(null);
    try {
      const res = await explainPermutation({
        curves: dataset.curves,
        model_name: permModel,
        n_permutations: nPerm,
        group_column: "electrode_id",
        strategy: "group_kfold",
        n_splits: 5,
        branch: "forward",
        n_points: 60,
        baseline_method: "none",
        random_state: 42,
      });
      setPermRes(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Permutation test gagal.");
    } finally {
      setPermLoading(false);
    }
  }

  const shapBarData: Data[] = shapRes
    ? [
        {
          type: "bar",
          orientation: "h",
          x: [...shapRes.top_features].reverse().map((f) => f.mean_abs_shap),
          y: [...shapRes.top_features].reverse().map((f) => f.feature_name),
          marker: { color: "#1d4ed8" },
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Explainability (SHAP) & Negative Control (Permutation Test)
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          Interpretasi wilayah potensial penting menggunakan SHAP serta uji
          kontrol negatif dengan pengacakan label target.
        </p>
      </div>

      {error && (
        <div className="rounded border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-4 rounded border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <BarChart3 className="h-4 w-4 text-blue-700" />
            Analisis Atribusi SHAP
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Model</span>
              <select
                value={shapModel}
                onChange={(e) =>
                  setShapModel(e.target.value as typeof shapModel)
                }
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
              >
                <option value="random_forest">random_forest</option>
                <option value="extra_trees">extra_trees</option>
                <option value="linear_regression_multifeature">
                  linear_regression_multifeature
                </option>
                <option value="svr_rbf">svr_rbf</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Representasi</span>
              <select
                value={shapRep}
                onChange={(e) =>
                  setShapRep(e.target.value as "curve" | "peak")
                }
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
              >
                <option value="curve">curve</option>
                <option value="peak">peak</option>
              </select>
            </label>
          </div>

          <button
            type="button"
            onClick={handleRunShap}
            disabled={shapLoading}
            className="rounded bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {shapLoading ? "Menghitung SHAP..." : "Hitung Atribusi SHAP"}
          </button>

          {shapRes && (
            <div className="space-y-3">
              <div className="rounded border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-950">
                <span className="font-mono font-semibold">
                  [{shapRes.explainer_type}]
                </span>{" "}
                {shapRes.limitations_note}
              </div>
              <PlotlyChart
                data={shapBarData}
                height={340}
                layout={{
                  title: { text: "Top Mean |SHAP Value|", font: { size: 12 } },
                  margin: { l: 130, r: 20, t: 36, b: 40 },
                  xaxis: { title: { text: "Mean |SHAP|" } },
                }}
              />
            </div>
          )}
        </div>

        <div className="space-y-4 rounded border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldAlert className="h-4 w-4 text-emerald-700" />
            Kontrol Negatif (Permutation Test)
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Model</span>
              <select
                value={permModel}
                onChange={(e) => setPermModel(e.target.value as ModelName)}
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
              >
                {MODEL_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.value}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Jumlah Permutasi</span>
              <input
                type="number"
                min={2}
                max={20}
                value={nPerm}
                onChange={(e) => setNPerm(Number(e.target.value))}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={handleRunPerm}
            disabled={permLoading}
            className="rounded bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {permLoading ? "Menjalankan Permutasi..." : "Jalankan Permutation Test"}
          </button>

          {permRes && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3 font-mono text-xs tabular-nums">
                <div className="rounded border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[11px] text-slate-500">Real RMSE / R2</div>
                  <div className="mt-1 font-semibold text-slate-900">
                    {permRes.real_rmse.toFixed(3)} uM / {permRes.real_r2.toFixed(3)}
                  </div>
                </div>
                <div className="rounded border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[11px] text-slate-500">
                    Mean Permuted RMSE / p-val
                  </div>
                  <div className="mt-1 font-semibold text-slate-900">
                    {permRes.mean_permuted_rmse.toFixed(3)} uM / p=
                    {permRes.empirical_p_value_rmse.toFixed(3)}
                  </div>
                </div>
              </div>
              <PlotlyChart
                data={[
                  {
                    type: "bar",
                    name: "Permuted RMSE",
                    x: permRes.permuted_rmse_scores.map((_, i) => `Perm ${i + 1}`),
                    y: permRes.permuted_rmse_scores,
                    marker: { color: "#94a3b8" },
                  },
                  {
                    type: "scatter",
                    mode: "lines",
                    name: "Real RMSE",
                    x: permRes.permuted_rmse_scores.map((_, i) => `Perm ${i + 1}`),
                    y: permRes.permuted_rmse_scores.map(() => permRes.real_rmse),
                    line: { color: "#dc2626", width: 2, dash: "dash" },
                  },
                ]}
                height={280}
                layout={{
                  title: { text: "Real vs Permuted RMSE (uM)", font: { size: 12 } },
                  yaxis: { title: { text: "RMSE (uM)" } },
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface ExperimentHistoryViewProps {
  runs: ExperimentRunRecord[];
  onSelectRun: (run: ExperimentRunRecord) => void;
}

export function ExperimentHistoryView({
  runs,
  onSelectRun,
}: ExperimentHistoryViewProps) {
  if (runs.length === 0) {
    return (
      <div className="rounded border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Belum ada riwayat eksperimen di sesi ini. Jalankan pelatihan di tab{" "}
        <span className="font-semibold">Model Training</span>.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Experiment History (Sesi Aktif)
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          Perbandingan metrik lintas model pada sesi ini. Pastikan hanya
          membandingkan model pada <span className="font-mono">data_origin</span>{" "}
          yang sama.
        </p>
      </div>

      <PlotlyChart
        data={[
          {
            type: "bar",
            name: "RMSE (uM)",
            x: runs.map((r, i) => `#${i + 1} ${r.model_name}`),
            y: runs.map((r) => r.metrics.rmse),
            marker: { color: "#1d4ed8" },
          },
        ]}
        height={300}
        layout={{
          title: { text: "Perbandingan RMSE Antar Eksperimen", font: { size: 13 } },
          yaxis: { title: { text: "RMSE (uM)" } },
        }}
      />

      <div className="overflow-hidden rounded border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2">Waktu</th>
              <th className="px-4 py-2">Model</th>
              <th className="px-4 py-2">Fitur / Baseline</th>
              <th className="px-4 py-2">Origin</th>
              <th className="px-4 py-2 text-right">RMSE</th>
              <th className="px-4 py-2 text-right">MAE</th>
              <th className="px-4 py-2 text-right">R2</th>
              <th className="px-4 py-2 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
            {runs.map((run) => (
              <tr key={run.run_id} className="hover:bg-slate-50">
                <td className="px-4 py-2 text-slate-500">{run.timestamp}</td>
                <td className="px-4 py-2 font-medium text-slate-900">
                  {run.model_name}
                </td>
                <td className="px-4 py-2 text-slate-600">
                  {run.feature_representation} / {run.baseline_method}
                </td>
                <td className="px-4 py-2 text-[11px] text-slate-600">
                  {run.data_origin}
                </td>
                <td className="px-4 py-2 text-right">{run.metrics.rmse.toFixed(3)}</td>
                <td className="px-4 py-2 text-right">{run.metrics.mae.toFixed(3)}</td>
                <td className="px-4 py-2 text-right">{run.metrics.r2.toFixed(4)}</td>
                <td className="px-4 py-2 text-right">
                  <button
                    type="button"
                    onClick={() => onSelectRun(run)}
                    className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-sans font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Activity className="h-3 w-3" />
                    Inspect
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

