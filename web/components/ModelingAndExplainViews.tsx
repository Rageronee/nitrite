"use client";

import {
  ChartLine,
  Download,
  Play,
  ShieldCheck,
  Sparkles,
  Table2,
} from "lucide-react";
import type { Data, Layout } from "plotly.js-dist-min";
import { useMemo, useState } from "react";
import { PlotlyChart } from "@/components/PlotlyChart";
import {
  ActionButton,
  AnimatedNumber,
  Card,
  CardHeader,
  CheckToggle,
  Chip,
  CustomSelect,
  EmptyPanel,
  ErrorNote,
  Field,
  KpiCard,
  Note,
  SegTabs,
  TableShell,
} from "@/components/ui";
import { explainPermutation, explainShap, trainGroupCV } from "@/lib/api";
import {
  exportHistoryCsv,
  exportResidualsCsv,
  exportRunJson,
} from "@/lib/export";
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

const MODEL_OPTIONS: ReadonlyArray<{ value: ModelName; label: string }> = [
  { value: "random_forest", label: "Random forest" },
  { value: "extra_trees", label: "Extra trees" },
  { value: "svr_rbf", label: "SVR (RBF)" },
  {
    value: "linear_regression_multifeature",
    label: "Linear regression (multi-fitur)",
  },
  { value: "baseline_single_peak", label: "Baseline single peak" },
];

const MODEL_LABELS: Record<ModelName, string> = {
  random_forest: "Random forest",
  extra_trees: "Extra trees",
  svr_rbf: "SVR (RBF)",
  linear_regression_multifeature: "Linear regression (multi-fitur)",
  baseline_single_peak: "Baseline single peak",
};

interface ModelStepViewProps {
  dataset: DatasetResponse | null;
  lastRun: ExperimentRunRecord | null;
  onExperimentComplete: (record: ExperimentRunRecord) => void;
}

export function ModelStepView({
  dataset,
  lastRun,
  onExperimentComplete,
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
      <EmptyPanel
        title="Dataset belum dimuat"
        description="Kembali ke langkah Data untuk membuat atau mengunggah dataset."
      />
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
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Konfigurasi model"
          description="Atur algoritma, strategi validasi grup, dan ekstraksi fitur."
        />

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Algoritma">
            <CustomSelect
              value={modelName}
              onChange={(next) => setModelName(next)}
              options={MODEL_OPTIONS}
            />
          </Field>
          <Field label="Validasi">
            <CustomSelect
              value={strategy}
              onChange={(next) => setStrategy(next)}
              options={[
                { value: "group_kfold", label: "GroupKFold" },
                {
                  value: "leave_one_group_out",
                  label: "Leave one group out",
                },
              ]}
            />
          </Field>
          <Field
            label="Jumlah split"
            hint={
              strategy === "leave_one_group_out"
                ? "Diabaikan untuk LOGO."
                : "Jumlah fold GroupKFold."
            }
          >
            <input
              type="number"
              min={2}
              max={15}
              value={nSplits}
              onChange={(e) => setNSplits(Number(e.target.value))}
              className="wb-input font-mono"
            />
          </Field>
        </div>

        <div className="mt-3 grid gap-3 border-t border-[var(--line)] pt-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Baseline">
            <CustomSelect
              value={baselineMethod}
              onChange={(next) => setBaselineMethod(next)}
              options={[
                { value: "none", label: "none" },
                { value: "airpls", label: "airPLS" },
              ]}
              mono
            />
          </Field>
          <Field
            label="Representasi fitur"
            hint={
              modelName === "baseline_single_peak"
                ? "Terkunci ke single_peak."
                : "Default tiap algoritma."
            }
          >
            <CustomSelect
              value={
                modelName === "baseline_single_peak"
                  ? "single_peak"
                  : featureRep
              }
              disabled={modelName === "baseline_single_peak"}
              onChange={(next) => setFeatureRep(next)}
              options={[
                { value: "auto", label: "Otomatis" },
                { value: "curve", label: "curve" },
                { value: "peak", label: "peak" },
                { value: "single_peak", label: "single_peak" },
              ]}
              mono
            />
          </Field>
          <Field label="Cabang">
            <CustomSelect
              value={branch}
              onChange={(next) => setBranch(next)}
              options={[
                { value: "forward", label: "forward" },
                { value: "both", label: "both" },
              ]}
              mono
            />
          </Field>
          <Field label="Grid points">
            <input
              type="number"
              min={20}
              max={300}
              value={nPoints}
              onChange={(e) => setNPoints(Number(e.target.value))}
              className="wb-input font-mono"
            />
          </Field>
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-[var(--line)] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <CheckToggle
            checked={nestedCv}
            onChange={setNestedCv}
            label="Tuning hyperparameter bersarang"
            description="Inner CV berbasis grup di dalam tiap fold latih."
          />

          <ActionButton
            onClick={handleTrain}
            loading={loading}
            icon={Play}
            className="w-full shrink-0 sm:w-auto sm:min-w-[164px]"
          >
            Latih model
          </ActionButton>
        </div>

        <ErrorNote message={error} />
      </Card>

      {lastRun ? (
        <div key={lastRun.run_id} className="wb-card-reveal">
          <Card className="border-t-2 border-t-[var(--acc)]">
            <CardHeader
              title="Hasil pelatihan terakhir"
              description={`${MODEL_LABELS[lastRun.model_name]} · ${lastRun.n_folds} fold · ${lastRun.n_features} fitur · ${lastRun.resolved_outer_strategy}`}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <ActionButton
                    variant="ghost"
                    className="wb-btn-sm"
                    icon={Download}
                    onClick={() => exportResidualsCsv(lastRun)}
                  >
                    CSV Residual
                  </ActionButton>
                  <ActionButton
                    variant="ghost"
                    className="wb-btn-sm"
                    icon={Download}
                    onClick={() => exportRunJson(lastRun)}
                  >
                    JSON
                  </ActionButton>
                  <Chip tone="ok">Selesai</Chip>
                </div>
              }
            />

            <div className="wb-stagger grid grid-cols-2 gap-3 md:grid-cols-4">
              <KpiCard
                label="RMSE"
                value={<AnimatedNumber value={lastRun.metrics.rmse} decimals={2} />}
                unit="µM"
              />
              <KpiCard
                label="MAE"
                value={<AnimatedNumber value={lastRun.metrics.mae} decimals={2} />}
                unit="µM"
              />
              <KpiCard
                label="R²"
                value={<AnimatedNumber value={lastRun.metrics.r2} decimals={3} />}
              />
              <KpiCard
                label="NRMSE"
                value={
                  <AnimatedNumber
                    value={lastRun.metrics.nrmse * 100}
                    decimals={2}
                  />
                }
                unit="%"
              />
            </div>

            {lastRun.is_synthetic && (
              <Note>
                Angka ini berasal dari data sintetis — hanya untuk uji alur
                kerja, bukan klaim performa.
              </Note>
            )}
          </Card>
        </div>
      ) : (
        <EmptyPanel
          className="min-h-[200px]"
          title="Belum ada model dilatih"
          description="Atur parameter di atas lalu klik Latih model."
        />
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

  const accColor = theme === "dark" ? "#60a5fa" : "#1d4ed8";
  const muteColor = theme === "dark" ? "#64748b" : "#94a3b8";

  const scatterData: Data[] = useMemo(() => {
    if (!activeRun) return [];
    const residuals = activeRun.residuals;
    const yTrue = residuals.map((r) => r.y_true);
    const yPred = residuals.map((r) => r.y_pred);
    const minVal = Math.min(...yTrue, ...yPred);
    const maxVal = Math.max(...yTrue, ...yPred);
    const lineLo = minVal === maxVal ? minVal - 1 : minVal;
    const lineHi = minVal === maxVal ? maxVal + 1 : maxVal;

    return [
      {
        type: "scatter",
        mode: "markers",
        name: "Prediksi out-of-fold",
        x: yTrue,
        y: yPred,
        text: residuals.map(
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
        x: [lineLo, lineHi],
        y: [lineLo, lineHi],
        line: { color: muteColor, width: 1.4, dash: "dash" },
        hoverinfo: "skip",
      },
    ];
  }, [activeRun, accColor, muteColor]);

  const residualData: Data[] = useMemo(() => {
    if (!activeRun) return [];
    const residuals = activeRun.residuals;
    const yTrue = residuals.map((r) => r.y_true);
    const yPred = residuals.map((r) => r.y_pred);
    const minVal = Math.min(...yTrue, ...yPred);
    const maxVal = Math.max(...yTrue, ...yPred);
    const lineLo = minVal === maxVal ? minVal - 1 : minVal;
    const lineHi = minVal === maxVal ? maxVal + 1 : maxVal;

    return [
      {
        type: "scatter",
        mode: "markers",
        name: "Residual",
        x: yTrue,
        y: residuals.map((r) => r.residual),
        text: residuals.map(
          (r) => `${r.curve_id} (${r.group}, fold ${r.fold})`
        ),
        marker: { color: accColor, size: 8, opacity: 0.85 },
        hovertemplate:
          "<b>%{text}</b><br>Aktual: %{x:.2f} µM<br>Residual: %{y:.2f} µM<extra></extra>",
      },
      {
        type: "scatter",
        mode: "lines",
        name: "Nol",
        x: [lineLo, lineHi],
        y: [0, 0],
        line: { color: muteColor, width: 1.2, dash: "dash" },
        hoverinfo: "skip",
      },
    ];
  }, [activeRun, accColor, muteColor]);

  const scatterLayout: Partial<Layout> = useMemo(
    () => ({
      xaxis: { title: { text: "Aktual (µM)" } },
      yaxis: { title: { text: "Prediksi (µM)" } },
    }),
    []
  );

  const residualLayout: Partial<Layout> = useMemo(
    () => ({
      xaxis: { title: { text: "Aktual (µM)" } },
      yaxis: { title: { text: "Residual (µM)" } },
    }),
    []
  );

  if (!activeRun || !dataset) {
    return (
      <EmptyPanel
        title="Belum ada hasil"
        description="Latih model pada langkah Model untuk melihat evaluasi, SHAP, dan uji permutasi."
      />
    );
  }

  const ci = activeRun.bootstrap_ci;
  const residuals = activeRun.residuals;

  function ciRange(key: string, digits: number, scale = 1): string | null {
    const entry = ci?.[key];
    if (!entry) return null;
    return `${(entry[0] * scale).toFixed(digits)}–${(entry[1] * scale).toFixed(digits)}`;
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

  const rmseCi = ciRange("rmse", 2);
  const maeCi = ciRange("mae", 2);
  const r2Ci = ciRange("r2", 3);
  const nrmseCi = ciRange("nrmse", 1, 100);

  return (
    <div>
      <SegTabs
        label="Tampilan hasil"
        value={resTab}
        onChange={setResTab}
        options={[
          { value: "eval", label: "Evaluasi", icon: ChartLine },
          { value: "shap", label: "SHAP", icon: Sparkles },
          { value: "perm", label: "Uji permutasi", icon: ShieldCheck },
          { value: "hist", label: "Riwayat", icon: Table2 },
        ]}
      />

      <ErrorNote message={error} />

      {resTab === "eval" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <KpiCard
              label="RMSE"
              value={activeRun.metrics.rmse.toFixed(2)}
              unit="µM"
              sub={rmseCi ? `CI 95%: ${rmseCi} µM` : "CI tidak tersedia"}
            />
            <KpiCard
              label="MAE"
              value={activeRun.metrics.mae.toFixed(2)}
              unit="µM"
              sub={maeCi ? `CI 95%: ${maeCi} µM` : "CI tidak tersedia"}
            />
            <KpiCard
              label="R²"
              value={activeRun.metrics.r2.toFixed(3)}
              sub={r2Ci ? `CI 95%: ${r2Ci}` : "CI tidak tersedia"}
            />
            <KpiCard
              label="NRMSE"
              value={(activeRun.metrics.nrmse * 100).toFixed(2)}
              unit="%"
              sub={nrmseCi ? `CI 95%: ${nrmseCi}%` : "CI tidak tersedia"}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Aktual vs Prediksi"
                description="Prediksi out-of-fold terhadap ideal y = x"
              />
              <div key={`scatter-${activeRun.run_id}`} className="wb-chart-reveal">
                <PlotlyChart
                  data={scatterData}
                  height={320}
                  theme={theme}
                  layout={scatterLayout}
                />
              </div>
            </Card>
            <Card>
              <CardHeader
                title="Residual"
                description="Selisih aktual − prediksi terhadap garis nol"
              />
              <div key={`res-${activeRun.run_id}`} className="wb-chart-reveal">
                <PlotlyChart
                  data={residualData}
                  height={320}
                  theme={theme}
                  layout={residualLayout}
                />
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Residual per kurva"
              description={`${residuals.length} kurva · ${activeRun.resolved_outer_strategy}`}
              actions={
                <div className="flex items-center gap-2">
                  <ActionButton
                    variant="ghost"
                    className="wb-btn-sm"
                    icon={Download}
                    onClick={() => exportResidualsCsv(activeRun)}
                  >
                    Export CSV
                  </ActionButton>
                  <ActionButton
                    variant="ghost"
                    className="wb-btn-sm"
                    icon={Download}
                    onClick={() => exportRunJson(activeRun)}
                  >
                    Export JSON
                  </ActionButton>
                </div>
              }
            />
            <TableShell maxHeightClass="max-h-72" minWidthClass="min-w-[600px]">
              <thead>
                <tr>
                  <th>Kurva</th>
                  <th>Grup</th>
                  <th className="num">Fold</th>
                  <th className="num">Aktual</th>
                  <th className="num">Prediksi</th>
                  <th className="num">Residual</th>
                </tr>
              </thead>
              <tbody className="font-mono text-[12.5px]">
                {residuals.map((r) => (
                  <tr key={r.curve_id}>
                    <td>{r.curve_id}</td>
                    <td>{r.group}</td>
                    <td className="num">{r.fold}</td>
                    <td className="num">{r.y_true.toFixed(2)}</td>
                    <td className="num">{r.y_pred.toFixed(2)}</td>
                    <td className="num">
                      {r.residual > 0 ? "+" : ""}
                      {r.residual.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          </Card>
        </div>
      )}

      {resTab === "shap" && (
        <Card>
          <CardHeader
            title="Atribusi SHAP"
            description="Kontribusi fitur dihitung pada ruang fitur ter-scale dari fold latih."
            actions={
              shapRes ? <Chip tone="ok">{shapRes.explainer_type}</Chip> : undefined
            }
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field label="Model SHAP" className="flex-1">
              <CustomSelect
                value={shapModel}
                onChange={(next) => setShapModel(next)}
                options={[
                  { value: "random_forest", label: MODEL_LABELS.random_forest },
                  { value: "extra_trees", label: MODEL_LABELS.extra_trees },
                  {
                    value: "linear_regression_multifeature",
                    label: MODEL_LABELS.linear_regression_multifeature,
                  },
                  { value: "svr_rbf", label: MODEL_LABELS.svr_rbf },
                ]}
              />
            </Field>
            <Field label="Representasi" className="sm:w-44">
              <CustomSelect
                value={shapRep}
                onChange={(next) => setShapRep(next)}
                options={[
                  { value: "curve", label: "curve" },
                  { value: "peak", label: "peak" },
                ]}
                mono
              />
            </Field>
            <ActionButton
              onClick={handleRunShap}
              loading={shapLoading}
              icon={Sparkles}
              className="w-full sm:w-auto"
            >
              Hitung SHAP
            </ActionButton>
          </div>
          <p className="mt-2 font-mono text-[11.5px] text-[var(--mute)]">
            Parameter tetap: forward · 80 titik · baseline none
          </p>

          {shapRes ? (
            <div className="mt-5">
              <div className="space-y-3 sm:space-y-2.5">
                {shapRes.top_features.map((f) => (
                  <div
                    key={f.feature_name}
                    className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 text-[12.5px] font-mono sm:grid-cols-[minmax(120px,170px)_1fr_56px]"
                  >
                    <span className="truncate" title={f.feature_name}>
                      {f.feature_name}
                    </span>
                    <div className="col-span-2 h-2 overflow-hidden rounded-full bg-[var(--bg)] sm:col-span-1">
                      <i
                        className="wb-bar-grow block h-full rounded-full"
                        style={{
                          width: `${Math.max(4, (f.mean_abs_shap / maxShap) * 100)}%`,
                          background: "var(--acc)",
                          animationDelay: `${shapRes.top_features.indexOf(f) * 35}ms`,
                        }}
                      />
                    </div>
                    <span className="col-start-2 row-start-1 text-right tabular-nums sm:col-start-auto sm:row-start-auto">
                      {f.mean_abs_shap.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
              <Note>{shapRes.limitations_note}</Note>
            </div>
          ) : (
            <div className="mt-5">
              <EmptyPanel
                title="Belum ada atribusi SHAP"
                description="Klik Hitung SHAP untuk melihat fitur potensial paling berpengaruh."
              />
            </div>
          )}
        </Card>
      )}

      {resTab === "perm" && (
        <Card>
          <CardHeader
            title="Kontrol negatif (uji permutasi)"
            description="Target diacak untuk memastikan pipeline tidak menghasilkan performa semu."
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field label="Model kontrol negatif" className="flex-1">
              <CustomSelect
                value={permModel}
                onChange={(next) => setPermModel(next)}
                options={MODEL_OPTIONS}
              />
            </Field>
            <Field label="Jumlah permutasi" className="sm:w-40">
              <input
                type="number"
                min={2}
                max={20}
                value={nPerm}
                onChange={(e) => setNPerm(Number(e.target.value))}
                className="wb-input font-mono"
              />
            </Field>
            <ActionButton
              onClick={handleRunPerm}
              loading={permLoading}
              icon={Play}
              className="w-full sm:w-auto"
            >
              Jalankan uji
            </ActionButton>
          </div>
          <p className="mt-2 font-mono text-[11.5px] text-[var(--mute)]">
            Parameter tetap: forward · 60 titik · GroupKFold 5 fold
          </p>

          {permRes ? (
            <div className="mt-5">
              <div className="grid gap-3 sm:grid-cols-3">
                <KpiCard
                  label="RMSE model asli"
                  value={permRes.real_rmse.toFixed(2)}
                  unit="µM"
                />
                <KpiCard
                  label="RMSE diacak"
                  value={permRes.mean_permuted_rmse.toFixed(2)}
                  unit="µM"
                  sub="Rata-rata label teracak"
                />
                <KpiCard
                  label="p-value"
                  value={permRes.empirical_p_value_rmse.toFixed(3)}
                  sub={`dari ${permRes.n_permutations} permutasi`}
                />
              </div>

              <div className="mt-5 space-y-3">
                <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 text-[13px] sm:grid-cols-[150px_1fr_64px]">
                  <span>Model asli</span>
                  <div className="col-span-2 h-2.5 overflow-hidden rounded-full bg-[var(--bg)] sm:col-span-1">
                    <i
                      className="wb-bar-grow block h-full rounded-full"
                      style={{
                        width: `${Math.max(4, (permRes.real_rmse / maxPermRmse) * 100)}%`,
                        background: "var(--acc)",
                      }}
                    />
                  </div>
                  <span className="col-start-2 row-start-1 text-right font-mono tabular-nums sm:col-start-auto sm:row-start-auto">
                    {permRes.real_rmse.toFixed(2)}
                  </span>
                </div>
                <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 text-[13px] sm:grid-cols-[150px_1fr_64px]">
                  <span>Diacak (rata-rata)</span>
                  <div className="col-span-2 h-2.5 overflow-hidden rounded-full bg-[var(--bg)] sm:col-span-1">
                    <i
                      className="wb-bar-grow block h-full rounded-full opacity-60"
                      style={{
                        width: `${Math.max(4, (permRes.mean_permuted_rmse / maxPermRmse) * 100)}%`,
                        background: "var(--mute)",
                        animationDelay: "90ms",
                      }}
                    />
                  </div>
                  <span className="col-start-2 row-start-1 text-right font-mono tabular-nums sm:col-start-auto sm:row-start-auto">
                    {permRes.mean_permuted_rmse.toFixed(2)}
                  </span>
                </div>
              </div>

              <Note tone="info">
                RMSE dalam µM. R² model asli {permRes.real_r2.toFixed(3)}; p ={" "}
                {permRes.empirical_p_value_rmse.toFixed(3)} dari{" "}
                {permRes.n_permutations} permutasi. Nilai p kecil menandakan
                performa asli lebih baik daripada label teracak.
              </Note>
            </div>
          ) : (
            <div className="mt-5">
              <EmptyPanel
                title="Belum ada hasil uji"
                description="Klik Jalankan uji untuk membandingkan performa model asli dengan label yang diacak."
              />
            </div>
          )}
        </Card>
      )}

      {resTab === "hist" && (
        <Card>
          <CardHeader
            title="Riwayat eksperimen sesi"
            description={`${runs.length} pelatihan tersimpan di memori sesi ini`}
            actions={
              runs.length > 0 ? (
                <ActionButton
                  variant="ghost"
                  className="wb-btn-sm"
                  icon={Download}
                  onClick={() => exportHistoryCsv(runs)}
                >
                  Export CSV
                </ActionButton>
              ) : undefined
            }
          />
          <TableShell maxHeightClass="max-h-80" minWidthClass="min-w-[600px]">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Model</th>
                <th className="num">RMSE</th>
                <th className="num">MAE</th>
                <th className="num">R²</th>
                <th className="num">Aksi</th>
              </tr>
            </thead>
            <tbody className="font-mono text-[12.5px]">
              {runs.map((r) => (
                <tr
                  key={r.run_id}
                  className={
                    r.run_id === activeRun.run_id
                      ? "bg-[var(--acc-soft)]"
                      : undefined
                  }
                >
                  <td className="text-[var(--mute)]">{r.timestamp}</td>
                  <td className="font-sans font-medium">
                    {MODEL_LABELS[r.model_name]}
                  </td>
                  <td className="num">{r.metrics.rmse.toFixed(3)}</td>
                  <td className="num">{r.metrics.mae.toFixed(3)}</td>
                  <td className="num">{r.metrics.r2.toFixed(3)}</td>
                  <td className="num">
                    <ActionButton
                      variant="ghost"
                      className="wb-btn-sm"
                      onClick={() => {
                        onSelectRun(r);
                        setResTab("eval");
                      }}
                    >
                      Lihat
                    </ActionButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
          {runs.length === 0 && (
            <p className="mt-3 text-[13px] text-[var(--mute)]">
              Belum ada riwayat pelatihan pada sesi ini.
            </p>
          )}
        </Card>
      )}
    </div>
  );
}
