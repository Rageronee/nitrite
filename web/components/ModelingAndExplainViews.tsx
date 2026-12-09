"use client";

import {
  Activity,
  ArrowRight,
  ChartLine,
  Cpu,
  Gauge,
  Play,
  ShieldCheck,
  Sparkles,
  Table2,
} from "lucide-react";
import type { Data } from "plotly.js-dist-min";
import { useState } from "react";
import { PlotlyChart } from "@/components/PlotlyChart";
import {
  ActionButton,
  Card,
  CardHeader,
  CheckToggle,
  Chip,
  EmptyPanel,
  ErrorNote,
  Field,
  FieldGroup,
  KpiCard,
  Note,
  PageHeader,
  SegTabs,
  TableShell,
} from "@/components/ui";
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
      <div>
        <PageHeader
          icon={Cpu}
          title="Model"
          description="Validasi dibagi per elektroda; scaler hanya dilatih di fold latih."
        />
        <EmptyPanel
          title="Dataset belum dimuat"
          description="Kembali ke langkah 1 untuk membuat atau mengunggah dataset terlebih dahulu."
        />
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
      <PageHeader
        icon={Cpu}
        title="Model"
        description="Validasi dibagi per elektroda; scaler dan tuning hanya dilatih di fold latih."
      />

      <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start">
        <Card>
          <CardHeader
            icon={Cpu}
            title="Konfigurasi model"
            description="Seluruh parameter terlihat; tidak ada yang tersembunyi."
          />

          <FieldGroup title="Algoritma & validasi">
            <Field label="Algoritma">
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
            </Field>
            <Field label="Validasi">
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
            </Field>
            <Field
              label="Jumlah split"
              hint={
                strategy === "leave_one_group_out"
                  ? "Diabaikan untuk Leave-one-group-out."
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
          </FieldGroup>

          <FieldGroup title="Sinyal & fitur">
            <Field label="Baseline">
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
            </Field>
            <Field
              label="Representasi fitur"
              hint={
                modelName === "baseline_single_peak"
                  ? "Baseline single peak selalu memakai satu fitur peak_current_a."
                  : "Otomatis mengikuti default tiap algoritma."
              }
            >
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
            </Field>
            <Field label="Cabang">
              <select
                value={branch}
                onChange={(e) => setBranch(e.target.value as BranchMode)}
                className="wb-select font-mono"
              >
                <option value="forward">forward</option>
                <option value="both">both</option>
              </select>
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
          </FieldGroup>

          <FieldGroup title="Tuning">
            <CheckToggle
              checked={nestedCv}
              onChange={setNestedCv}
              label="Tuning hyperparameter bersarang"
              description="Inner CV berbasis grup di dalam setiap fold latih. Lebih lambat."
            />
          </FieldGroup>

          <div className="mt-5">
            <ActionButton
              onClick={handleTrain}
              loading={loading}
              icon={Play}
              fullWidth
            >
              Latih model
            </ActionButton>
          </div>

          <ErrorNote message={error} />
        </Card>

        {lastRun ? (
          <Card>
            <CardHeader
              icon={ShieldCheck}
              title="Hasil pelatihan terakhir"
              description={`${MODEL_LABELS[lastRun.model_name]} · ${lastRun.n_folds} fold · ${lastRun.n_features} fitur · ${lastRun.resolved_outer_strategy}`}
              actions={<Chip tone="ok">Selesai</Chip>}
            />

            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <KpiCard
                icon={Gauge}
                label="RMSE"
                value={lastRun.metrics.rmse.toFixed(2)}
                unit="µM"
              />
              <KpiCard
                icon={ChartLine}
                label="MAE"
                value={lastRun.metrics.mae.toFixed(2)}
                unit="µM"
              />
              <KpiCard
                icon={Activity}
                label="R²"
                value={lastRun.metrics.r2.toFixed(3)}
              />
              <KpiCard
                icon={Gauge}
                label="NRMSE"
                value={(lastRun.metrics.nrmse * 100).toFixed(2)}
                unit="%"
              />
            </div>

            {lastRun.is_synthetic && (
              <Note>
                Angka ini berasal dari data sintetis dan hanya untuk uji alur
                kerja, bukan klaim performa penelitian.
              </Note>
            )}

            <div className="mt-4 flex justify-end">
              <ActionButton onClick={onNext} icon={ArrowRight} iconAfter>
                Lihat hasil
              </ActionButton>
            </div>
          </Card>
        ) : (
          <EmptyPanel
            title="Belum ada model dilatih"
            description="Pilih konfigurasi lalu klik Latih model. Metrik ringkas akan muncul di sini."
          />
        )}
      </div>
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
      <div>
        <PageHeader
          icon={ChartLine}
          title="Hasil"
          description="Evaluasi, interpretabilitas, dan kontrol negatif dalam satu tempat."
        />
        <EmptyPanel
          title="Belum ada hasil"
          description="Latih model terlebih dahulu pada langkah 3 (Model) untuk melihat evaluasi, SHAP, dan uji permutasi."
        />
      </div>
    );
  }

  const accColor = theme === "dark" ? "#60a5fa" : "#1d4ed8";
  const muteColor = theme === "dark" ? "#64748b" : "#94a3b8";
  const ci = activeRun.bootstrap_ci;

  const residuals = activeRun.residuals;
  const yTrue = residuals.map((r) => r.y_true);
  const yPred = residuals.map((r) => r.y_pred);
  const minVal = Math.min(...yTrue, ...yPred);
  const maxVal = Math.max(...yTrue, ...yPred);
  const lineLo = minVal === maxVal ? minVal - 1 : minVal;
  const lineHi = minVal === maxVal ? maxVal + 1 : maxVal;

  function ciRange(key: string, digits: number, scale = 1): string | null {
    const entry = ci?.[key];
    if (!entry) return null;
    return `${(entry[0] * scale).toFixed(digits)}–${(entry[1] * scale).toFixed(digits)}`;
  }

  const scatterData: Data[] = [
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

  const residualData: Data[] = [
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
      <PageHeader
        icon={ChartLine}
        title="Hasil"
        description={
          activeRun.is_synthetic
            ? "Semua angka dari data sintetis. Hanya untuk uji alur kerja."
            : `Hasil evaluasi pada data ${activeRun.data_origin} (sesi memori aktif).`
        }
      />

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
        <div>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <KpiCard
              icon={Gauge}
              label="RMSE"
              value={activeRun.metrics.rmse.toFixed(2)}
              unit="µM"
              sub={
                rmseCi
                  ? `CI 95%: ${rmseCi} µM`
                  : "CI bootstrap tidak tersedia"
              }
            />
            <KpiCard
              icon={ChartLine}
              label="MAE"
              value={activeRun.metrics.mae.toFixed(2)}
              unit="µM"
              sub={
                maeCi ? `CI 95%: ${maeCi} µM` : "CI bootstrap tidak tersedia"
              }
            />
            <KpiCard
              icon={Activity}
              label="R²"
              value={activeRun.metrics.r2.toFixed(3)}
              sub={r2Ci ? `CI 95%: ${r2Ci}` : "CI bootstrap tidak tersedia"}
            />
            <KpiCard
              icon={Gauge}
              label="NRMSE"
              value={(activeRun.metrics.nrmse * 100).toFixed(2)}
              unit="%"
              sub={
                nrmseCi
                  ? `CI 95%: ${nrmseCi}%`
                  : "CI bootstrap tidak tersedia"
              }
            />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader
                icon={ChartLine}
                title="Aktual vs Prediksi"
                description="Prediksi out-of-fold; garis putus-putus menunjukkan ideal y = x."
              />
              <PlotlyChart
                data={scatterData}
                height={320}
                theme={theme}
                layout={{
                  margin: { l: 56, r: 16, t: 16, b: 48 },
                  xaxis: { title: { text: "Aktual (µM)" } },
                  yaxis: { title: { text: "Prediksi (µM)" } },
                }}
              />
            </Card>
            <Card>
              <CardHeader
                icon={Activity}
                title="Residual"
                description="Selisih aktual − prediksi per kurva; garis putus-putus = nol."
              />
              <PlotlyChart
                data={residualData}
                height={320}
                theme={theme}
                layout={{
                  margin: { l: 56, r: 16, t: 16, b: 48 },
                  xaxis: { title: { text: "Aktual (µM)" } },
                  yaxis: { title: { text: "Residual (µM)" } },
                }}
              />
            </Card>
          </div>

          <Card className="mt-4">
            <CardHeader
              icon={Table2}
              title="Residual per kurva"
              description={`${residuals.length} kurva · grup validasi ${activeRun.resolved_outer_strategy}`}
            />
            <TableShell maxHeightClass="max-h-72" minWidthClass="min-w-[600px]">
              <thead>
                <tr>
                  <th>Kurva</th>
                  <th>Grup</th>
                  <th>Fold</th>
                  <th>Aktual</th>
                  <th>Prediksi</th>
                  <th>Residual</th>
                </tr>
              </thead>
              <tbody className="font-mono text-[12.5px]">
                {residuals.map((r) => (
                  <tr key={r.curve_id}>
                    <td>{r.curve_id}</td>
                    <td>{r.group}</td>
                    <td>{r.fold}</td>
                    <td>{r.y_true.toFixed(2)}</td>
                    <td>{r.y_pred.toFixed(2)}</td>
                    <td>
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
            icon={Sparkles}
            title="Atribusi SHAP"
            description="Kontribusi fitur dihitung pada ruang fitur ter-scale yang sama dengan model."
            actions={
              shapRes ? <Chip tone="ok">{shapRes.explainer_type}</Chip> : undefined
            }
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field label="Model SHAP" className="flex-1">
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
            </Field>
            <Field label="Representasi" className="sm:w-44">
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
            </Field>
            <ActionButton
              onClick={handleRunShap}
              loading={shapLoading}
              icon={Sparkles}
            >
              Hitung SHAP
            </ActionButton>
          </div>
          <p className="mt-2 font-mono text-[12px] text-[var(--mute)]">
            Parameter tetap: cabang forward · grid 80 titik · baseline none.
          </p>

          {shapRes ? (
            <div className="mt-4">
              <div className="space-y-2">
                {shapRes.top_features.map((f) => (
                  <div
                    key={f.feature_name}
                    className="grid grid-cols-[minmax(88px,120px)_1fr_56px] items-center gap-2.5 text-[12.5px] font-mono"
                  >
                    <span className="truncate" title={f.feature_name}>
                      {f.feature_name}
                    </span>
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
              <Note>{shapRes.limitations_note}</Note>
            </div>
          ) : (
            <div className="mt-4">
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
            icon={ShieldCheck}
            title="Kontrol negatif (uji permutasi)"
            description="Label target diacak untuk memastikan pipeline tidak menghasilkan performa semu."
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field label="Model kontrol negatif" className="flex-1">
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
            >
              Jalankan uji
            </ActionButton>
          </div>
          <p className="mt-2 font-mono text-[12px] text-[var(--mute)]">
            Parameter tetap: cabang forward · grid 60 titik · GroupKFold 5 fold.
          </p>

          {permRes ? (
            <div className="mt-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <KpiCard
                  icon={Gauge}
                  label="RMSE model asli"
                  value={permRes.real_rmse.toFixed(2)}
                  unit="µM"
                />
                <KpiCard
                  icon={Activity}
                  label="RMSE diacak"
                  value={permRes.mean_permuted_rmse.toFixed(2)}
                  unit="µM"
                  sub="Rata-rata label teracak"
                />
                <KpiCard
                  icon={ShieldCheck}
                  label="p-value"
                  value={permRes.empirical_p_value_rmse.toFixed(3)}
                  sub={`dari ${permRes.n_permutations} permutasi`}
                />
              </div>

              <div className="mt-4 space-y-2.5">
                <div className="grid grid-cols-[minmax(96px,140px)_1fr_64px] items-center gap-2.5 text-[13px]">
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
                <div className="grid grid-cols-[minmax(96px,140px)_1fr_64px] items-center gap-2.5 text-[13px]">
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

              <Note tone="info">
                RMSE dalam µM. R² model asli {permRes.real_r2.toFixed(3)}; p ={" "}
                {permRes.empirical_p_value_rmse.toFixed(3)} dari{" "}
                {permRes.n_permutations} permutasi. p kecil menunjukkan performa
                asli lebih baik daripada label teracak.
              </Note>
            </div>
          ) : (
            <div className="mt-4">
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
            icon={Table2}
            title="Riwayat eksperimen sesi"
            description={`${runs.length} pelatihan tersimpan di memori sesi ini.`}
          />
          <TableShell maxHeightClass="max-h-80" minWidthClass="min-w-[640px]">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Model</th>
                <th>RMSE</th>
                <th>MAE</th>
                <th>R²</th>
                <th>Aksi</th>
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
                  <td>{r.model_name}</td>
                  <td>{r.metrics.rmse.toFixed(3)}</td>
                  <td>{r.metrics.mae.toFixed(3)}</td>
                  <td>{r.metrics.r2.toFixed(3)}</td>
                  <td>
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
