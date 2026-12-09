"use client";

import { ArrowRight } from "lucide-react";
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
  { value: "random_forest", label: "Random forest" },
  { value: "extra_trees", label: "Extra trees" },
  { value: "svr_rbf", label: "SVR (RBF)" },
  { value: "linear_regression_multifeature", label: "Linear regression (multi-fitur)" },
  { value: "baseline_single_peak", label: "Baseline single peak" },
];

interface ModelStepViewProps {
  dataset: DatasetResponse | null;
  lastRun: ExperimentRunRecord | null;
  onExperimentComplete: (record: ExperimentRunRecord) => void;
  onNext: () => void;
}

export function ModelStepView({
  dataset,
  lastRun,
  onExperimentComplete,
  onNext,
}: ModelStepViewProps) {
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

  if (!dataset) {
    return (
      <div className="wb-card py-12 text-center text-[var(--mute)]">
        Muat dataset terlebih dahulu pada langkah 1 (Data).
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
        timestamp: new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      onExperimentComplete(record);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Training gagal.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h1 className="text-[22px] font-semibold tracking-tight">Model</h1>
      <p className="mb-5 mt-1 text-[15px] text-[var(--mute)]">
        Validasi dibagi per elektroda, scaler hanya dilatih di fold latih.
      </p>

      <div className="wb-card">
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid min-w-[160px] flex-1 gap-1 text-[13px] text-[var(--mute)]">
            <span>Algoritma</span>
            <select
              value={modelName}
              onChange={(e) => setModelName(e.target.value as ModelName)}
              className="wb-select"
            >
              {MODEL_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid min-w-[150px] flex-1 gap-1 text-[13px] text-[var(--mute)]">
            <span>Validasi</span>
            <select
              value={strategy}
              onChange={(e) =>
                setStrategy(e.target.value as ValidationStrategy)
              }
              className="wb-select"
            >
              <option value="group_kfold">GroupKFold</option>
              <option value="leave_one_group_out">Leave one group out</option>
            </select>
          </label>
          <button
            type="button"
            onClick={handleTrain}
            disabled={loading}
            className="wb-btn"
          >
            {loading ? "Melatih model..." : "Latih model"}
          </button>
        </div>

        <details className="mt-3.5">
          <summary className="cursor-pointer text-[14px] text-[var(--mute)]">
            Pengaturan lanjutan
          </summary>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="grid min-w-[110px] flex-1 gap-1 text-[13px] text-[var(--mute)]">
              <span>Jumlah split</span>
              <input
                type="number"
                min={2}
                max={15}
                value={nSplits}
                onChange={(e) => setNSplits(Number(e.target.value))}
                className="wb-input font-mono"
              />
            </label>
            <label className="grid min-w-[110px] flex-1 gap-1 text-[13px] text-[var(--mute)]">
              <span>Baseline</span>
              <select
                value={baselineMethod}
                onChange={(e) =>
                  setBaselineMethod(e.target.value as BaselineMethod)
                }
                className="wb-select font-mono"
              >
                <option value="none">none</option>
                <option value="airpls">airPLS</option>
              </select>
            </label>
            <label className="grid min-w-[120px] flex-1 gap-1 text-[13px] text-[var(--mute)]">
              <span>Fitur</span>
              <select
                value={
                  modelName === "baseline_single_peak"
                    ? "single_peak"
                    : featureRep
                }
                disabled={modelName === "baseline_single_peak"}
                onChange={(e) =>
                  setFeatureRep(e.target.value as FeatureRep | "auto")
                }
                className="wb-select font-mono disabled:opacity-60"
              >
                <option value="auto">Otomatis</option>
                <option value="curve">curve</option>
                <option value="peak">peak</option>
                <option value="single_peak">single_peak</option>
              </select>
            </label>
            <label className="grid min-w-[110px] flex-1 gap-1 text-[13px] text-[var(--mute)]">
              <span>Cabang</span>
              <select
                value={branch}
                onChange={(e) => setBranch(e.target.value as BranchMode)}
                className="wb-select font-mono"
              >
                <option value="forward">forward</option>
                <option value="both">both</option>
              </select>
            </label>
            <label className="grid min-w-[110px] flex-1 gap-1 text-[13px] text-[var(--mute)]">
              <span>Grid points</span>
              <input
                type="number"
                min={20}
                max={300}
                value={nPoints}
                onChange={(e) => setNPoints(Number(e.target.value))}
                className="wb-input font-mono"
              />
            </label>
          </div>

          <label className="mt-3 flex items-center gap-2 text-[13px] text-[var(--mute)]">
            <input
              type="checkbox"
              checked={nestedCv}
              onChange={(e) => setNestedCv(e.target.checked)}
              className="h-4 w-4 accent-[var(--acc)]"
            />
            Tuning hyperparameter bersarang (lebih lambat)
          </label>
        </details>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-[13px] text-rose-800">
            {error}
          </div>
        )}
      </div>

      {lastRun && (
        <div className="wb-card mt-4">
          <p className="mb-3 font-medium text-[var(--ok)]">
            Selesai: {lastRun.model_name.replaceAll("_", " ")},{" "}
            {lastRun.n_folds} fold, {lastRun.n_features} fitur (
            {lastRun.resolved_outer_strategy})
          </p>
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="wb-kpi-item">
              <b className="block text-[22px] font-semibold tabular-nums">
                {lastRun.metrics.rmse.toFixed(2)}
              </b>
              <span className="text-[13px] text-[var(--mute)]">RMSE (µM)</span>
            </div>
            <div className="wb-kpi-item">
              <b className="block text-[22px] font-semibold tabular-nums">
                {lastRun.metrics.mae.toFixed(2)}
              </b>
              <span className="text-[13px] text-[var(--mute)]">MAE (µM)</span>
            </div>
            <div className="wb-kpi-item">
              <b className="block text-[22px] font-semibold tabular-nums">
                {lastRun.metrics.r2.toFixed(3)}
              </b>
              <span className="text-[13px] text-[var(--mute)]">R²</span>
            </div>
            <div className="wb-kpi-item">
              <b className="block text-[22px] font-semibold tabular-nums">
                {(lastRun.metrics.nrmse * 100).toFixed(2)}%
              </b>
              <span className="text-[13px] text-[var(--mute)]">NRMSE</span>
            </div>
          </div>
          <button type="button" onClick={onNext} className="wb-btn">
            Lihat hasil
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

interface ResultsStepViewProps {
  dataset: DatasetResponse | null;
  activeRun: ExperimentRunRecord | null;
  runs: ExperimentRunRecord[];
  theme: "light" | "dark";
  onSelectRun: (run: ExperimentRunRecord) => void;
}

export function ResultsStepView({
  dataset,
  activeRun,
  runs,
  theme,
  onSelectRun,
}: ResultsStepViewProps) {
  const [resTab, setResTab] = useState<"eval" | "shap" | "perm" | "hist">(
    "eval"
  );

  const [shapModel, setShapModel] = useState<
    "linear_regression_multifeature" | "svr_rbf" | "random_forest" | "extra_trees"
  >("random_forest");
  const [shapRep, setShapRep] = useState<"curve" | "peak">("curve");
  const [shapRes, setShapRes] = useState<ShapResponse | null>(null);
  const [shapLoading, setShapLoading] = useState(false);

  const [permModel, setPermModel] = useState<ModelName>("random_forest");
  const [nPerm, setNPerm] = useState(5);
  const [permRes, setPermRes] = useState<PermutationResponse | null>(null);
  const [permLoading, setPermLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);

  if (!activeRun || !dataset) {
    return (
      <div className="wb-card py-12 text-center text-[var(--mute)]">
        Latih model terlebih dahulu pada langkah 3 (Model) untuk melihat hasil.
      </div>
    );
  }

  const accColor = theme === "dark" ? "#60a5fa" : "#1d4ed8";
  const muteColor = theme === "dark" ? "#64748b" : "#94a3b8";

  const yTrue = activeRun.residuals.map((r) => r.y_true);
  const yPred = activeRun.residuals.map((r) => r.y_pred);
  const minVal = Math.min(...yTrue, ...yPred);
  const maxVal = Math.max(...yTrue, ...yPred);
  const ci = activeRun.bootstrap_ci;

  const scatterData: Data[] = [
    {
      type: "scatter",
      mode: "markers",
      name: "Prediksi Out-of-Fold",
      x: yTrue,
      y: yPred,
      text: activeRun.residuals.map(
        (r) => `${r.curve_id} (${r.group}, fold ${r.fold})`
      ),
      marker: { color: accColor, size: 8, opacity: 0.85 },
      hovertemplate:
        "<b>%{text}</b><br>Aktual: %{x:.2f} µM<br>Prediksi: %{y:.2f} µM<extra></extra>",
    },
    {
      type: "scatter",
      mode: "lines",
      name: "Ideal (y = x)",
      x: [minVal, maxVal],
      y: [minVal, maxVal],
      line: { color: muteColor, width: 1.4, dash: "dash" },
    },
  ];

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
        top_k: 10,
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
      setError(
        err instanceof Error ? err.message : "Uji permutasi gagal dijalankan."
      );
    } finally {
      setPermLoading(false);
    }
  }

  const maxShap = shapRes
    ? Math.max(...shapRes.top_features.map((f) => f.mean_abs_shap), 1e-9)
    : 1;

  const maxPermRmse = permRes
    ? Math.max(permRes.real_rmse, permRes.mean_permuted_rmse, 1e-9)
    : 1;

  return (
    <div>
      <h1 className="text-[22px] font-semibold tracking-tight">Hasil</h1>
      <p className="mb-4 mt-1 text-[15px] text-[var(--mute)]">
        {activeRun.is_synthetic
          ? "Semua angka dari data sintetis. Hanya untuk uji alur kerja."
          : `Hasil evaluasi pada data ${activeRun.data_origin} (sesi memori aktif).`}
      </p>

      <div className="wb-seg mb-4">
        {(
          [
            ["eval", "Evaluasi"],
            ["shap", "SHAP"],
            ["perm", "Uji permutasi"],
            ["hist", "Riwayat"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={resTab === key ? "on" : ""}
            onClick={() => setResTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-[13px] text-rose-800">
          {error}
        </div>
      )}

      {resTab === "eval" && (
        <div>
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="wb-kpi-item">
              <b className="block text-[22px] font-semibold tabular-nums">
                {activeRun.metrics.rmse.toFixed(2)}
              </b>
              <span className="text-[13px] text-[var(--mute)]">
                RMSE µM
                {ci?.rmse
                  ? `, CI ${ci.rmse[0].toFixed(2)} sampai ${ci.rmse[1].toFixed(2)}`
                  : ""}
              </span>
            </div>
            <div className="wb-kpi-item">
              <b className="block text-[22px] font-semibold tabular-nums">
                {activeRun.metrics.mae.toFixed(2)}
              </b>
              <span className="text-[13px] text-[var(--mute)]">
                MAE µM
                {ci?.mae
                  ? `, CI ${ci.mae[0].toFixed(2)} sampai ${ci.mae[1].toFixed(2)}`
                  : ""}
              </span>
            </div>
            <div className="wb-kpi-item">
              <b className="block text-[22px] font-semibold tabular-nums">
                {activeRun.metrics.r2.toFixed(3)}
              </b>
              <span className="text-[13px] text-[var(--mute)]">
                R²
                {ci?.r2
                  ? `, CI ${ci.r2[0].toFixed(3)} sampai ${ci.r2[1].toFixed(3)}`
                  : ""}
              </span>
            </div>
            <div className="wb-kpi-item">
              <b className="block text-[22px] font-semibold tabular-nums">
                {(activeRun.metrics.nrmse * 100).toFixed(2)}%
              </b>
              <span className="text-[13px] text-[var(--mute)]">
                NRMSE
                {ci?.nrmse
                  ? `, CI ${(ci.nrmse[0] * 100).toFixed(1)} sampai ${(ci.nrmse[1] * 100).toFixed(1)}`
                  : ""}
              </span>
            </div>
          </div>

          <div className="wb-card">
            <PlotlyChart
              data={scatterData}
              height={340}
              theme={theme}
              layout={{
                xaxis: { title: { text: "Aktual (µM)" } },
                yaxis: { title: { text: "Prediksi (µM)" } },
              }}
            />

            <details className="mt-4">
              <summary className="cursor-pointer text-[14px] text-[var(--mute)]">
                Tabel residual per kurva ({activeRun.residuals.length})
              </summary>
              <div className="mt-3 max-h-[260px] overflow-auto">
                <table className="w-full border-collapse text-[13px] tabular-nums">
                  <thead>
                    <tr className="border-b border-[var(--line)] text-[var(--mute)]">
                      <th className="py-1.5 pr-2 text-left font-medium">Kurva</th>
                      <th className="px-2 py-1.5 text-right font-medium">Grup</th>
                      <th className="px-2 py-1.5 text-right font-medium">Aktual</th>
                      <th className="px-2 py-1.5 text-right font-medium">
                        Prediksi
                      </th>
                      <th className="py-1.5 pl-2 text-right font-medium">
                        Residual
                      </th>
                    </tr>
                  </thead>
                  <tbody className="font-mono">
                    {activeRun.residuals.map((r) => (
                      <tr
                        key={r.curve_id}
                        className="border-b border-[var(--line)]"
                      >
                        <td className="py-1.5 pr-2 text-left">{r.curve_id}</td>
                        <td className="px-2 py-1.5 text-right">{r.group}</td>
                        <td className="px-2 py-1.5 text-right">
                          {r.y_true.toFixed(2)}
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          {r.y_pred.toFixed(2)}
                        </td>
                        <td className="py-1.5 pl-2 text-right">
                          {r.residual.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        </div>
      )}

      {resTab === "shap" && (
        <div className="wb-card">
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <label className="grid min-w-[160px] flex-1 gap-1 text-[13px] text-[var(--mute)]">
              <span>Model SHAP</span>
              <select
                value={shapModel}
                onChange={(e) =>
                  setShapModel(e.target.value as typeof shapModel)
                }
                className="wb-select font-mono"
              >
                <option value="random_forest">random_forest</option>
                <option value="extra_trees">extra_trees</option>
                <option value="linear_regression_multifeature">
                  linear_regression_multifeature
                </option>
                <option value="svr_rbf">svr_rbf</option>
              </select>
            </label>
            <label className="grid min-w-[120px] flex-1 gap-1 text-[13px] text-[var(--mute)]">
              <span>Representasi</span>
              <select
                value={shapRep}
                onChange={(e) =>
                  setShapRep(e.target.value as "curve" | "peak")
                }
                className="wb-select font-mono"
              >
                <option value="curve">curve</option>
                <option value="peak">peak</option>
              </select>
            </label>
            <button
              type="button"
              onClick={handleRunShap}
              disabled={shapLoading}
              className="wb-btn"
            >
              {shapLoading ? "Menghitung..." : "Hitung SHAP"}
            </button>
          </div>

          {shapRes ? (
            <div>
              <div className="mb-3 text-[12px] font-mono text-[var(--mute)]">
                Explainer: {shapRes.explainer_type}
              </div>
              <div className="space-y-2">
                {shapRes.top_features.map((f) => (
                  <div
                    key={f.feature_name}
                    className="grid grid-cols-[120px_1fr_64px] items-center gap-2.5 text-[13px] font-mono"
                  >
                    <span className="truncate">{f.feature_name}</span>
                    <i
                      className="block h-2.5 rounded-full"
                      style={{
                        width: `${Math.max(4, (f.mean_abs_shap / maxShap) * 100)}%`,
                        background: "var(--acc)",
                      }}
                    />
                    <span className="text-right tabular-nums">
                      {f.mean_abs_shap.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-lg bg-[var(--warnbg)] px-3.5 py-2.5 text-[13px] text-[var(--warn)]">
                {shapRes.limitations_note}
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-[var(--line)] py-8 text-center text-[13px] text-[var(--mute)]">
              Klik <b>Hitung SHAP</b> untuk melihat atribusi fitur potensial.
            </div>
          )}
        </div>
      )}

      {resTab === "perm" && (
        <div className="wb-card">
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <label className="grid min-w-[160px] flex-1 gap-1 text-[13px] text-[var(--mute)]">
              <span>Model kontrol negatif</span>
              <select
                value={permModel}
                onChange={(e) => setPermModel(e.target.value as ModelName)}
                className="wb-select font-mono"
              >
                {MODEL_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.value}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={handleRunPerm}
              disabled={permLoading}
              className="wb-btn"
            >
              {permLoading ? "Menguji..." : "Jalankan uji"}
            </button>
          </div>

          <details className="mb-4">
            <summary className="cursor-pointer text-[14px] text-[var(--mute)]">
              Jumlah permutasi
            </summary>
            <label className="mt-2 grid max-w-[160px] gap-1 text-[13px] text-[var(--mute)]">
              <span>Permutasi</span>
              <input
                type="number"
                min={2}
                max={20}
                value={nPerm}
                onChange={(e) => setNPerm(Number(e.target.value))}
                className="wb-input font-mono"
              />
            </label>
          </details>

          {permRes ? (
            <div>
              <div className="space-y-2.5">
                <div className="grid grid-cols-[140px_1fr_64px] items-center gap-2.5 text-[14px]">
                  <span>Model asli</span>
                  <i
                    className="block h-2.5 rounded-full"
                    style={{
                      width: `${Math.max(4, (permRes.real_rmse / maxPermRmse) * 100)}%`,
                      background: "var(--acc)",
                    }}
                  />
                  <span className="text-right font-mono tabular-nums">
                    {permRes.real_rmse.toFixed(2)}
                  </span>
                </div>
                <div className="grid grid-cols-[140px_1fr_64px] items-center gap-2.5 text-[14px]">
                  <span>Diacak (rata-rata)</span>
                  <i
                    className="block h-2.5 rounded-full opacity-50"
                    style={{
                      width: `${Math.max(4, (permRes.mean_permuted_rmse / maxPermRmse) * 100)}%`,
                      background: "var(--mute)",
                    }}
                  />
                  <span className="text-right font-mono tabular-nums">
                    {permRes.mean_permuted_rmse.toFixed(2)}
                  </span>
                </div>
              </div>
              <p className="mt-3.5 text-[14px] text-[var(--mute)]">
                RMSE dalam µM, R² asli {permRes.real_r2.toFixed(3)}, p ={" "}
                {permRes.empirical_p_value_rmse.toFixed(3)} dari{" "}
                {permRes.n_permutations} permutasi.
              </p>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-[var(--line)] py-8 text-center text-[13px] text-[var(--mute)]">
              Klik <b>Jalankan uji</b> untuk memverifikasi pipeline tidak
              menghasilkan performa semu.
            </div>
          )}
        </div>
      )}

      {resTab === "hist" && (
        <div className="wb-card">
          <div className="max-h-[320px] overflow-auto">
            <table className="w-full border-collapse text-[13px] tabular-nums">
              <thead>
                <tr className="border-b border-[var(--line)] text-[var(--mute)]">
                  <th className="py-2 pr-2 text-left font-medium">Waktu</th>
                  <th className="px-2 py-2 text-left font-medium">Model</th>
                  <th className="px-2 py-2 text-right font-medium">RMSE</th>
                  <th className="px-2 py-2 text-right font-medium">MAE</th>
                  <th className="px-2 py-2 text-right font-medium">R²</th>
                  <th className="py-2 pl-2 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                {runs.map((r) => (
                  <tr key={r.run_id} className="border-b border-[var(--line)]">
                    <td className="py-2 pr-2 text-left text-[var(--mute)]">
                      {r.timestamp}
                    </td>
                    <td className="px-2 py-2 text-left">{r.model_name}</td>
                    <td className="px-2 py-2 text-right">
                      {r.metrics.rmse.toFixed(3)}
                    </td>
                    <td className="px-2 py-2 text-right">
                      {r.metrics.mae.toFixed(3)}
                    </td>
                    <td className="px-2 py-2 text-right">
                      {r.metrics.r2.toFixed(3)}
                    </td>
                    <td className="py-2 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectRun(r);
                          setResTab("eval");
                        }}
                        className="wb-btn wb-btn-ghost px-2.5 py-1 text-[12px]"
                      >
                        Lihat
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
