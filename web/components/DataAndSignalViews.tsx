"use client";

import { ArrowRight, Upload } from "lucide-react";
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
  PreprocessPreviewResponse,
} from "@/lib/types";

// Shade of Blue palette for concentration gradients (light sky -> deep navy)
const BLUE_CONC_SCALE = [
  "#93c5fd",
  "#60a5fa",
  "#3b82f6",
  "#2563eb",
  "#1d4ed8",
  "#1e3a8a",
];

function blueForConcentration(conc: number, maxConc: number): string {
  if (maxConc <= 0) return BLUE_CONC_SCALE[3];
  const ratio = Math.max(0, Math.min(1, conc / maxConc));
  const idx = Math.min(
    BLUE_CONC_SCALE.length - 1,
    Math.floor(ratio * (BLUE_CONC_SCALE.length - 1))
  );
  return BLUE_CONC_SCALE[idx];
}

interface DataStepViewProps {
  dataset: DatasetResponse | null;
  onDatasetLoaded: (ds: DatasetResponse) => void;
  onNext: () => void;
}

export function DataStepView({
  dataset,
  onDatasetLoaded,
  onNext,
}: DataStepViewProps) {
  const [sourceTab, setSourceTab] = useState<"gen" | "csv">("gen");
  const [seed, setSeed] = useState(42);
  const [nElectrodes, setNElectrodes] = useState(5);
  const [nBatches, setNBatches] = useState(2);
  const [nPointsPerHalf, setNPointsPerHalf] = useState(60);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  async function handleGenerate() {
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
      setError(
        err instanceof Error ? err.message : "Gagal membuat data sintetis."
      );
    } finally {
      setLoading(false);
    }
  }

  async function processFile(file: File) {
    setLoading(true);
    setError(null);
    try {
      const ds = await validateUploadedDataset(file);
      onDatasetLoaded(ds);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Validasi berkas gagal.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h1 className="text-[22px] font-semibold tracking-tight">Data</h1>
      <p className="mb-5 mt-1 text-[15px] text-[var(--mute)]">
        Muat data untuk memulai. Semua diproses di memori, tidak disimpan ke disk.
      </p>

      <div className="wb-card">
        <div className="wb-seg mb-4">
          <button
            type="button"
            className={sourceTab === "gen" ? "on" : ""}
            onClick={() => setSourceTab("gen")}
          >
            Data sintetis
          </button>
          <button
            type="button"
            className={sourceTab === "csv" ? "on" : ""}
            onClick={() => setSourceTab("csv")}
          >
            Unggah CSV atau TSV
          </button>
        </div>

        {sourceTab === "gen" ? (
          <div>
            <div className="flex flex-wrap items-end gap-3">
              <label className="grid min-w-[120px] flex-1 gap-1 text-[13px] text-[var(--mute)]">
                <span>Seed</span>
                <input
                  type="number"
                  value={seed}
                  onChange={(e) => setSeed(Number(e.target.value))}
                  className="wb-input font-mono"
                />
              </label>
              <label className="grid min-w-[120px] flex-1 gap-1 text-[13px] text-[var(--mute)]">
                <span>Elektroda</span>
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={nElectrodes}
                  onChange={(e) => setNElectrodes(Number(e.target.value))}
                  className="wb-input font-mono"
                />
              </label>
              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading}
                className="wb-btn"
              >
                {loading ? "Memproses..." : "Buat dataset"}
              </button>
            </div>

            <details className="mt-3.5">
              <summary className="cursor-pointer text-[14px] text-[var(--mute)]">
                Pengaturan lanjutan
              </summary>
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <label className="grid min-w-[120px] flex-1 gap-1 text-[13px] text-[var(--mute)]">
                  <span>Batch</span>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={nBatches}
                    onChange={(e) => setNBatches(Number(e.target.value))}
                    className="wb-input font-mono"
                  />
                </label>
                <label className="grid min-w-[140px] flex-1 gap-1 text-[13px] text-[var(--mute)]">
                  <span>Titik per half-scan</span>
                  <input
                    type="number"
                    min={15}
                    max={300}
                    value={nPointsPerHalf}
                    onChange={(e) => setNPointsPerHalf(Number(e.target.value))}
                    className="wb-input font-mono"
                  />
                </label>
              </div>
            </details>
          </div>
        ) : (
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer.files?.[0];
              if (f) void processFile(f);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-[10px] border-[1.5px] border-dashed px-6 py-9 text-center transition ${
              dragOver
                ? "border-[var(--acc)] bg-[var(--acc-soft)]"
                : "border-[var(--line)] hover:border-[var(--acc)]"
            }`}
          >
            <Upload className="mb-2 h-5 w-5 text-[var(--acc)]" />
            <span className="text-[14px] text-[var(--ink)]">
              {loading
                ? "Memvalidasi skema berkas..."
                : "Seret berkas ke sini atau klik untuk memilih (.csv / .tsv)"}
            </span>
            <small className="mt-1 font-mono text-[12px] text-[var(--mute)]">
              Kolom wajib: curve_id, electrode_id, batch_id, potential_v,
              current_a, concentration_uM, data_origin
            </small>
            <input
              type="file"
              accept=".csv,.tsv,.txt"
              disabled={loading}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void processFile(f);
                e.target.value = "";
              }}
              className="hidden"
            />
          </label>
        )}

        {error && (
          <div className="mt-4 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-[13px] text-rose-800">
            {error}
          </div>
        )}
      </div>

      {dataset && (
        <div className="wb-card mt-4">
          <div className="flex flex-wrap gap-7">
            <div className="grid">
              <b className="text-[20px] font-semibold tabular-nums">
                {dataset.summary.n_curves}
              </b>
              <span className="text-[13px] text-[var(--mute)]">kurva</span>
            </div>
            <div className="grid">
              <b className="text-[20px] font-semibold tabular-nums">
                {dataset.summary.n_electrodes}
              </b>
              <span className="text-[13px] text-[var(--mute)]">elektroda</span>
            </div>
            <div className="grid">
              <b className="text-[20px] font-semibold tabular-nums">
                {dataset.summary.n_batches}
              </b>
              <span className="text-[13px] text-[var(--mute)]">batch</span>
            </div>
            <div className="grid">
              <b className="text-[20px] font-semibold tabular-nums">
                {dataset.summary.concentration_min_uM} sampai{" "}
                {dataset.summary.concentration_max_uM}
              </b>
              <span className="text-[13px] text-[var(--mute)]">µM</span>
            </div>
          </div>

          <details className="mt-4">
            <summary className="cursor-pointer text-[14px] text-[var(--mute)]">
              Lihat daftar kurva ({dataset.curves.length})
            </summary>
            <div className="mt-3 max-h-[260px] overflow-auto">
              <table className="w-full border-collapse text-[13px] tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--line)] text-[var(--mute)]">
                    <th className="py-1.5 pr-2 text-left font-medium">Kurva</th>
                    <th className="px-2 py-1.5 text-right font-medium">Elektroda</th>
                    <th className="px-2 py-1.5 text-right font-medium">Batch</th>
                    <th className="px-2 py-1.5 text-right font-medium">
                      Konsentrasi (µM)
                    </th>
                    <th className="py-1.5 pl-2 text-right font-medium">Titik</th>
                  </tr>
                </thead>
                <tbody className="font-mono">
                  {dataset.curves.map((c) => (
                    <tr
                      key={c.curve_id}
                      className="border-b border-[var(--line)]"
                    >
                      <td className="py-1.5 pr-2 text-left">{c.curve_id}</td>
                      <td className="px-2 py-1.5 text-right">{c.electrode_id}</td>
                      <td className="px-2 py-1.5 text-right">{c.batch_id}</td>
                      <td className="px-2 py-1.5 text-right">
                        {c.concentration_uM.toFixed(1)}
                      </td>
                      <td className="py-1.5 pl-2 text-right">
                        {c.potential_v.length}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>

          <div className="mt-4">
            <button type="button" onClick={onNext} className="wb-btn">
              Lanjut ke sinyal
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

interface SignalStepViewProps {
  dataset: DatasetResponse | null;
  theme: "light" | "dark";
  onNext: () => void;
}

export function SignalStepView({
  dataset,
  theme,
  onNext,
}: SignalStepViewProps) {
  const [sigTab, setSigTab] = useState<"cv" | "pre">("cv");
  const [selectedElectrode, setSelectedElectrode] = useState<string>("ALL");

  const [curveId, setCurveId] = useState<string>("");
  const [branch, setBranch] = useState<BranchMode>("forward");
  const [nPoints, setNPoints] = useState<number>(120);
  const [airplsLam, setAirplsLam] = useState<number>(1000000);
  const [preview, setPreview] = useState<PreprocessPreviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const maxConc = dataset?.summary.concentration_max_uM ?? 100;

  const cvTraces: Data[] = useMemo(
    () =>
      filteredCurves.map((c) => ({
        type: "scatter",
        mode: "lines",
        name: `${c.curve_id} (${c.concentration_uM} µM)`,
        x: c.potential_v,
        y: c.current_a.map((i) => i * 1e6),
        line: {
          width: 1.7,
          color: blueForConcentration(c.concentration_uM, maxConc),
        },
        hovertemplate:
          "<b>%{fullData.name}</b><br>Potensial = %{x:.3f} V<br>Arus = %{y:.2f} µA<extra></extra>",
      })),
    [filteredCurves, maxConc]
  );

  if (!dataset) {
    return (
      <div className="wb-card py-12 text-center text-[var(--mute)]">
        Muat dataset terlebih dahulu pada langkah 1 (Data).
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

  const preTraces: Data[] = preview
    ? [
        {
          type: "scatter",
          mode: "lines",
          name: "Asli (CubicSpline, none)",
          x: preview.potential_grid_v,
          y: preview.resampled_none_a.map((v) => v * 1e6),
          line: {
            color: theme === "dark" ? "#8ca0bc" : "#64748b",
            width: 1.5,
          },
        },
        {
          type: "scatter",
          mode: "lines",
          name: "Baseline airPLS",
          x: preview.potential_grid_v,
          y: preview.airpls_baseline_a.map((v) => v * 1e6),
          line: { color: "#d97706", width: 1.5, dash: "dash" },
        },
        {
          type: "scatter",
          mode: "lines",
          name: "Terkoreksi (airPLS)",
          x: preview.potential_grid_v,
          y: preview.airpls_corrected_a.map((v) => v * 1e6),
          line: {
            color: theme === "dark" ? "#60a5fa" : "#1d4ed8",
            width: 2.1,
          },
        },
      ]
    : [];

  return (
    <div>
      <h1 className="text-[22px] font-semibold tracking-tight">Sinyal</h1>
      <p className="mb-4 mt-1 text-[15px] text-[var(--mute)]">
        {sigTab === "cv"
          ? "Seret untuk zoom, klik dua kali untuk reset."
          : "Koreksi baseline per kurva, tanpa belajar statistik antar sampel."}
      </p>

      <div className="wb-seg mb-4">
        <button
          type="button"
          className={sigTab === "cv" ? "on" : ""}
          onClick={() => setSigTab("cv")}
        >
          Voltammogram
        </button>
        <button
          type="button"
          className={sigTab === "pre" ? "on" : ""}
          onClick={() => setSigTab("pre")}
        >
          Preprocessing
        </button>
      </div>

      {sigTab === "cv" ? (
        <div className="wb-card">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <label className="grid max-w-[220px] gap-1 text-[13px] text-[var(--mute)]">
              <span>Elektroda</span>
              <select
                value={selectedElectrode}
                onChange={(e) => setSelectedElectrode(e.target.value)}
                className="wb-select font-mono"
              >
                <option value="ALL">Semua</option>
                {electrodes.map((el) => (
                  <option key={el} value={el}>
                    {el}
                  </option>
                ))}
              </select>
            </label>
            <span className="text-[12px] text-[var(--mute)]">
              Menampilkan {filteredCurves.length} kurva
            </span>
          </div>

          <PlotlyChart
            data={cvTraces}
            height={380}
            theme={theme}
            layout={{
              xaxis: { title: { text: "Potensial (V)" } },
              yaxis: { title: { text: "Arus (µA)" } },
            }}
          />

          <div className="mt-3 flex items-center gap-2.5 text-[13px] text-[var(--mute)]">
            <span>{dataset.summary.concentration_min_uM} µM</span>
            <i
              className="h-1.5 w-28 rounded-full"
              style={{
                background:
                  "linear-gradient(90deg, #93c5fd 0%, #3b82f6 50%, #1e3a8a 100%)",
              }}
            />
            <span>{dataset.summary.concentration_max_uM} µM</span>
          </div>
        </div>
      ) : (
        <div className="wb-card">
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid min-w-[180px] flex-1 gap-1 text-[13px] text-[var(--mute)]">
              <span>Kurva</span>
              <select
                value={activeCurveId}
                onChange={(e) => setCurveId(e.target.value)}
                className="wb-select font-mono"
              >
                {dataset.curves.map((c) => (
                  <option key={c.curve_id} value={c.curve_id}>
                    {c.curve_id} ({c.concentration_uM} µM)
                  </option>
                ))}
              </select>
            </label>
            <label className="grid min-w-[120px] flex-1 gap-1 text-[13px] text-[var(--mute)]">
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
            <button
              type="button"
              onClick={handleRunPreview}
              disabled={loading}
              className="wb-btn"
            >
              {loading ? "Memproses..." : "Jalankan"}
            </button>
          </div>

          <details className="mt-3.5">
            <summary className="cursor-pointer text-[14px] text-[var(--mute)]">
              Pengaturan lanjutan
            </summary>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <label className="grid min-w-[120px] flex-1 gap-1 text-[13px] text-[var(--mute)]">
                <span>Grid points</span>
                <input
                  type="number"
                  min={20}
                  max={400}
                  value={nPoints}
                  onChange={(e) => setNPoints(Number(e.target.value))}
                  className="wb-input font-mono"
                />
              </label>
              <label className="grid min-w-[140px] flex-1 gap-1 text-[13px] text-[var(--mute)]">
                <span>airPLS lambda</span>
                <input
                  type="number"
                  min={100}
                  step={10000}
                  value={airplsLam}
                  onChange={(e) => setAirplsLam(Number(e.target.value))}
                  className="wb-input font-mono"
                />
              </label>
            </div>
          </details>

          {error && (
            <div className="mt-3 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-[13px] text-rose-800">
              {error}
            </div>
          )}

          {preview ? (
            <div className="mt-4">
              <PlotlyChart
                data={preTraces}
                height={360}
                theme={theme}
                layout={{
                  xaxis: { title: { text: "Potensial Grid (V)" } },
                  yaxis: { title: { text: "Arus (µA)" } },
                }}
              />
              <div className="mt-2.5 text-[13px] text-[var(--mute)]">
                Abu: asli (resampled). Putus-putus: baseline airPLS. Biru:
                terkoreksi.
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-lg border border-dashed border-[var(--line)] py-10 text-center text-[13px] text-[var(--mute)]">
              Klik <b>Jalankan</b> untuk membandingkan kurva sebelum dan sesudah
              koreksi baseline <span className="font-mono">airPLS</span>.
            </div>
          )}
        </div>
      )}

      <div className="mt-4">
        <button type="button" onClick={onNext} className="wb-btn">
          Lanjut ke model
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
