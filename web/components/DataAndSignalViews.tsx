"use client";

import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  FileSpreadsheet,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Upload,
} from "lucide-react";
import type { Data } from "plotly.js-dist-min";
import { useMemo, useState } from "react";
import { PlotlyChart } from "@/components/PlotlyChart";
import {
  generateSyntheticDataset,
  previewPreprocessing,
  validateUploadedDataset,
} from "@/lib/api";
import type {
  BranchMode,
  DatasetResponse,
  HealthResponse,
  PreprocessPreviewResponse,
} from "@/lib/types";

interface OverviewViewProps {
  health: HealthResponse | null;
  healthLoading: boolean;
  healthError: string | null;
  onRefreshHealth: () => void;
  dataset: DatasetResponse | null;
  onNavigate: (tab: string) => void;
}

export function OverviewView({
  health,
  healthLoading,
  healthError,
  onRefreshHealth,
  dataset,
  onNavigate,
}: OverviewViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Overview Instrumen Penelitian
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Prediksi konsentrasi nitrit (<span className="font-mono">NO2-</span>)
            dari sinyal Cyclic Voltammetry (CV) elektroda RGO menggunakan mesin{" "}
            <span className="font-mono">src/nitrit/</span> bebas kebocoran data.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefreshHealth}
          disabled={healthLoading}
          className="inline-flex items-center gap-2 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${healthLoading ? "animate-spin" : ""}`} />
          Cek Koneksi API
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>STATUS BACKEND FASTAPI</span>
            <Cpu className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            {health ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span className="font-mono text-sm font-semibold text-slate-900">
                  ONLINE (v{health.package_version})
                </span>
              </>
            ) : healthLoading ? (
              <span className="font-mono text-sm text-amber-700">
                Menghubungi backend (cold start ~15–30s)...
              </span>
            ) : (
              <>
                <AlertCircle className="h-4 w-4 text-rose-600" />
                <span className="font-mono text-sm font-semibold text-rose-700">
                  OFFLINE / SLEEPING
                </span>
              </>
            )}
          </div>
          {healthError && (
            <p className="mt-1.5 text-xs text-rose-600">{healthError}</p>
          )}
        </div>

        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>STATUS DATA BRIN</span>
            <FileSpreadsheet className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 font-mono text-sm font-semibold text-slate-900">
            {dataset ? dataset.summary.data_origin : "Menunggu Data BRIN"}
          </div>
          <p className="mt-1 text-xs text-slate-600">
            {dataset
              ? `${dataset.summary.n_curves} kurva · ${dataset.summary.n_electrodes} elektroda · ${dataset.summary.n_batches} batch`
              : "Belum ada data eksperimen asli yang dimuat."}
          </p>
        </div>

        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>KEAMANAN & METODOLOGI</span>
            <ShieldCheck className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 font-mono text-sm font-semibold text-slate-900">
            Split First, Fit Later
          </div>
          <p className="mt-1 text-xs text-slate-600">
            GroupKFold / LOGO, pemrosesan in-memory tanpa simpan disk.
          </p>
        </div>
      </div>

      <div className="rounded border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">
          Alur Kerja Instrumen (8 Tahap)
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              id: "data",
              title: "1. Data Explorer",
              desc: "Buat data uji SYNTHETIC / TEST ONLY atau validasi CSV/TSV di memori.",
            },
            {
              id: "cv",
              title: "2. CV Visualization",
              desc: "Inspeksi voltammogram E vs I dengan hover, zoom, dan filter elektroda.",
            },
            {
              id: "preprocess",
              title: "3. Preprocessing",
              desc: "Bandingkan resampling CubicSpline dan koreksi baseline airPLS.",
            },
            {
              id: "train",
              title: "4. Model Training",
              desc: "Latih model regresi dengan GroupKFold / LOGO bebas kebocoran data.",
            },
            {
              id: "eval",
              title: "5. Model Evaluation",
              desc: "Evaluasi RMSE, MAE, R2, NRMSE, CI bootstrap, dan tabel residual.",
            },
            {
              id: "explain",
              title: "6. Explainability",
              desc: "Atribusi SHAP + kontrol negatif Permutation Test.",
            },
            {
              id: "history",
              title: "7. Experiment History",
              desc: "Bandingkan seluruh eksperimen dalam sesi aktif secara berdampingan.",
            },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className="rounded border border-slate-200 bg-slate-50/50 p-3 text-left transition hover:border-blue-400 hover:bg-blue-50/40"
            >
              <div className="text-xs font-semibold text-slate-900">
                {item.title}
              </div>
              <p className="mt-1 text-xs text-slate-600">{item.desc}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

interface DataExplorerViewProps {
  dataset: DatasetResponse | null;
  onDatasetLoaded: (ds: DatasetResponse) => void;
}

export function DataExplorerView({
  dataset,
  onDatasetLoaded,
}: DataExplorerViewProps) {
  const [seed, setSeed] = useState(42);
  const [nElectrodes, setNElectrodes] = useState(5);
  const [nBatches, setNBatches] = useState(2);
  const [nPointsPerHalf, setNPointsPerHalf] = useState(60);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerateSynthetic() {
    setLoading(true);
    setError(null);
    try {
      const ds = await generateSyntheticDataset({
        random_seed: seed,
        n_electrodes: nElectrodes,
        n_batches: nBatches,
        concentrations_uM: [0.0, 5.0, 10.0, 25.0, 50.0, 100.0],
        replicates_per_concentration: 1,
        n_points_per_half: nPointsPerHalf,
        noise_std_a: 1.5e-6,
      });
      onDatasetLoaded(ds);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat data sintetis.");
    } finally {
      setLoading(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const ds = await validateUploadedDataset(file);
      onDatasetLoaded(ds);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Validasi berkas gagal.");
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Data Explorer & Validasi Skema
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Unggah berkas CSV/TSV format internal di memori sesi, atau buat dataset
          uji sintetis (<span className="font-mono">SYNTHETIC / TEST ONLY</span>).
        </p>
      </div>

      {error && (
        <div className="rounded border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <span className="font-semibold">Error:</span> {error}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Sparkles className="h-4 w-4 text-amber-600" />
            Generator Data Sintetis (Test Only)
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Menghasilkan kurva CV simulasi RGO untuk pengujian pipeline. Tidak
            pernah dicampur dengan data eksperimen BRIN.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Random Seed</span>
              <input
                type="number"
                value={seed}
                onChange={(e) => setSeed(Number(e.target.value))}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Jumlah Elektroda</span>
              <input
                type="number"
                min={2}
                max={20}
                value={nElectrodes}
                onChange={(e) => setNElectrodes(Number(e.target.value))}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Jumlah Batch</span>
              <input
                type="number"
                min={1}
                max={10}
                value={nBatches}
                onChange={(e) => setNBatches(Number(e.target.value))}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Titik per Half-Scan</span>
              <input
                type="number"
                min={15}
                max={300}
                value={nPointsPerHalf}
                onChange={(e) => setNPointsPerHalf(Number(e.target.value))}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={handleGenerateSynthetic}
            disabled={loading}
            className="mt-4 inline-flex items-center gap-2 rounded bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {loading ? "Memproses..." : "Buat Dataset Uji Sintetis"}
          </button>
        </div>

        <div className="rounded border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Upload className="h-4 w-4 text-blue-700" />
            Unggah Dataset CSV / TSV (In-Memory)
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Kolom wajib:{" "}
            <span className="font-mono text-[11px]">
              curve_id, electrode_id, batch_id, potential_v, current_a,
              concentration_uM, data_origin
            </span>
            . Berkas divalidasi langsung di RAM dan tidak disimpan ke disk.
          </p>

          <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center hover:border-blue-400 hover:bg-blue-50/30">
            <Upload className="h-6 w-6 text-slate-400" />
            <span className="mt-2 text-xs font-medium text-slate-700">
              Pilih berkas .csv atau .tsv untuk validasi skema
            </span>
            <span className="mt-1 text-[11px] text-slate-500">
              Divalidasi oleh nitrit.io.validate_cv_dataframe
            </span>
            <input
              type="file"
              accept=".csv,.tsv,.txt"
              onChange={handleFileUpload}
              disabled={loading}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {dataset && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-5">
            {[
              { label: "Total Baris", value: dataset.summary.n_rows.toLocaleString() },
              { label: "Total Kurva", value: String(dataset.summary.n_curves) },
              { label: "Elektroda", value: String(dataset.summary.n_electrodes) },
              { label: "Batch", value: String(dataset.summary.n_batches) },
              {
                label: "Rentang (uM)",
                value: `${dataset.summary.concentration_min_uM}–${dataset.summary.concentration_max_uM}`,
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded border border-slate-200 bg-white px-4 py-3"
              >
                <div className="text-[11px] font-medium uppercase text-slate-500">
                  {kpi.label}
                </div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-900">
                  {kpi.value}
                </div>
              </div>
            ))}
          </div>

          <div className="overflow-hidden rounded border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-800">
              Daftar Kurva Tervalidasi ({dataset.curves.length})
            </div>
            <div className="max-h-72 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2">Curve ID</th>
                    <th className="px-4 py-2">Electrode</th>
                    <th className="px-4 py-2">Batch</th>
                    <th className="px-4 py-2 text-right">Conc (uM)</th>
                    <th className="px-4 py-2 text-right">Points</th>
                    <th className="px-4 py-2">Origin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {dataset.curves.map((c) => (
                    <tr key={c.curve_id} className="hover:bg-slate-50">
                      <td className="px-4 py-1.5 text-slate-900">{c.curve_id}</td>
                      <td className="px-4 py-1.5 text-slate-700">{c.electrode_id}</td>
                      <td className="px-4 py-1.5 text-slate-700">{c.batch_id}</td>
                      <td className="px-4 py-1.5 text-right tabular-nums">
                        {c.concentration_uM.toFixed(1)}
                      </td>
                      <td className="px-4 py-1.5 text-right tabular-nums">
                        {c.potential_v.length}
                      </td>
                      <td className="px-4 py-1.5 text-[11px] text-slate-600">
                        {c.data_origin}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface CVVisualizationViewProps {
  dataset: DatasetResponse | null;
}

export function CVVisualizationView({ dataset }: CVVisualizationViewProps) {
  const [selectedElectrode, setSelectedElectrode] = useState<string>("ALL");

  const electrodes = useMemo(() => {
    if (!dataset) return [];
    return Array.from(new Set(dataset.curves.map((c) => c.electrode_id)));
  }, [dataset]);

  const filteredCurves = useMemo(() => {
    if (!dataset) return [];
    const list =
      selectedElectrode === "ALL"
        ? dataset.curves
        : dataset.curves.filter((c) => c.electrode_id === selectedElectrode);
    return list.slice(0, 24);
  }, [dataset, selectedElectrode]);

  const traces: Data[] = useMemo(
    () =>
      filteredCurves.map((c) => ({
        type: "scatter",
        mode: "lines",
        name: `${c.curve_id} (${c.concentration_uM} uM)`,
        x: c.potential_v,
        y: c.current_a.map((i) => i * 1e6),
        line: { width: 1.6 },
        hovertemplate:
          "<b>%{fullData.name}</b><br>E = %{x:.3f} V<br>I = %{y:.2f} uA<extra></extra>",
      })),
    [filteredCurves]
  );

  if (!dataset) {
    return (
      <div className="rounded border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Muat dataset terlebih dahulu di tab <span className="font-semibold">Data Explorer</span>{" "}
        untuk memvisualisasikan kurva Cyclic Voltammetry.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Visualisasi Sinyal Cyclic Voltammetry
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Gunakan drag untuk zoom area puncak oksidasi dan double-click untuk reset.
            Menampilkan maksimal 24 kurva per tampilan agar responsif.
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs">
          <span className="font-medium text-slate-700">Filter Elektroda:</span>
          <select
            value={selectedElectrode}
            onChange={(e) => setSelectedElectrode(e.target.value)}
            className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
          >
            <option value="ALL">Semua Elektroda</option>
            {electrodes.map((el) => (
              <option key={el} value={el}>
                {el}
              </option>
            ))}
          </select>
        </label>
      </div>

      <PlotlyChart
        data={traces}
        height={460}
        layout={{
          title: {
            text: `Voltammogram Siklik (${dataset.summary.data_origin})`,
            font: { size: 13 },
          },
          xaxis: { title: { text: "Potential E (V)" } },
          yaxis: { title: { text: "Current I (uA)" } },
        }}
      />
    </div>
  );
}

interface PreprocessingViewProps {
  dataset: DatasetResponse | null;
}

export function PreprocessingView({ dataset }: PreprocessingViewProps) {
  const [curveId, setCurveId] = useState<string>("");
  const [branch, setBranch] = useState<BranchMode>("forward");
  const [nPoints, setNPoints] = useState<number>(120);
  const [airplsLam, setAirplsLam] = useState<number>(1000000);
  const [preview, setPreview] = useState<PreprocessPreviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!dataset) {
    return (
      <div className="rounded border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Muat dataset terlebih dahulu di tab <span className="font-semibold">Data Explorer</span>{" "}
        untuk menguji preprocessing <span className="font-mono">CubicSpline</span> &{" "}
        <span className="font-mono">airPLS</span>.
      </div>
    );
  }

  const activeCurveId = curveId || dataset.curves[0]?.curve_id || "";

  async function handleRunPreview() {
    if (!dataset) return;
    setLoading(true);
    setError(null);
    try {
      const res = await previewPreprocessing({
        curves: dataset.curves,
        curve_id: activeCurveId,
        branch,
        n_points: nPoints,
        airpls_lam: airplsLam,
      });
      setPreview(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses preview.");
    } finally {
      setLoading(false);
    }
  }

  const traces: Data[] = preview
    ? [
        {
          type: "scatter",
          mode: "lines",
          name: "Resampled (baseline=none)",
          x: preview.potential_grid_v,
          y: preview.resampled_none_a.map((v) => v * 1e6),
          line: { color: "#1d4ed8", width: 2 },
        },
        {
          type: "scatter",
          mode: "lines",
          name: "airPLS Estimated Baseline",
          x: preview.potential_grid_v,
          y: preview.airpls_baseline_a.map((v) => v * 1e6),
          line: { color: "#d97706", width: 1.5, dash: "dash" },
        },
        {
          type: "scatter",
          mode: "lines",
          name: "airPLS Corrected Signal",
          x: preview.potential_grid_v,
          y: preview.airpls_corrected_a.map((v) => v * 1e6),
          line: { color: "#059669", width: 2 },
        },
      ]
    : [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Preprocessing Per-Curve (CubicSpline & airPLS)
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          Transformasi dilakukan secara independen per kurva tanpa mempelajari
          statistik lintas sampel (aman dari kebocoran data).
        </p>
      </div>

      <div className="grid gap-3 rounded border border-slate-200 bg-white p-4 sm:grid-cols-5">
        <label className="space-y-1 text-xs">
          <span className="font-medium text-slate-700">Kurva Target</span>
          <select
            value={activeCurveId}
            onChange={(e) => setCurveId(e.target.value)}
            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
          >
            {dataset.curves.map((c) => (
              <option key={c.curve_id} value={c.curve_id}>
                {c.curve_id} ({c.concentration_uM} uM)
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-slate-700">Branch Scan</span>
          <select
            value={branch}
            onChange={(e) => setBranch(e.target.value as BranchMode)}
            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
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
            max={400}
            value={nPoints}
            onChange={(e) => setNPoints(Number(e.target.value))}
            className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-slate-700">airPLS lambda</span>
          <input
            type="number"
            min={100}
            step={10000}
            value={airplsLam}
            onChange={(e) => setAirplsLam(Number(e.target.value))}
            className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
          />
        </label>

        <div className="flex items-end">
          <button
            type="button"
            onClick={handleRunPreview}
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Sliders className="h-3.5 w-3.5" />
            {loading ? "Memproses..." : "Jalankan Preview"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {preview && (
        <PlotlyChart
          data={traces}
          height={440}
          layout={{
            title: {
              text: `Perbandingan Baseline: ${preview.curve_id} (branch=${preview.branch}, N=${preview.n_points})`,
              font: { size: 13 },
            },
            xaxis: { title: { text: "Potential Grid E (V)" } },
            yaxis: { title: { text: "Current I (uA)" } },
          }}
        />
      )}
    </div>
  );
}

