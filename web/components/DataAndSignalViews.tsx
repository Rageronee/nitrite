"use client";

import {
  Activity,
  ArrowRight,
  ChartLine,
  Database,
  Gauge,
  Play,
  Search,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Upload,
} from "lucide-react";
import type { Data } from "plotly.js-dist-min";
import { useMemo, useState } from "react";
import { PlotlyChart } from "@/components/PlotlyChart";
import {
  ActionButton,
  Card,
  CardHeader,
  Chip,
  EmptyPanel,
  ErrorNote,
  Field,
  KpiCard,
  Note,
  PageHeader,
  SegTabs,
  TableShell,
} from "@/components/ui";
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
  const [fileName, setFileName] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [electrodeFilter, setElectrodeFilter] = useState("ALL");

  const electrodes = useMemo(() => {
    if (!dataset) return [];
    return Array.from(new Set(dataset.curves.map((c) => c.electrode_id)));
  }, [dataset]);

  const filteredCurves = useMemo(() => {
    if (!dataset) return [];
    const needle = query.trim().toLowerCase();
    return dataset.curves.filter((curve) => {
      const matchesElectrode =
        electrodeFilter === "ALL" || curve.electrode_id === electrodeFilter;
      const matchesQuery =
        needle === "" ||
        curve.curve_id.toLowerCase().includes(needle) ||
        curve.electrode_id.toLowerCase().includes(needle);
      return matchesElectrode && matchesQuery;
    });
  }, [dataset, electrodeFilter, query]);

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
      setFileName(null);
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
      setFileName(file.name);
      onDatasetLoaded(ds);
    } catch (err) {
      setFileName(null);
      setError(err instanceof Error ? err.message : "Validasi berkas gagal.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <PageHeader
        icon={Database}
        title="Data"
        description="Muat data untuk memulai. Semua diproses di memori dan tidak disimpan ke disk."
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        <Card>
          <CardHeader
            icon={Sparkles}
            title="Sumber data"
            description="Generator sintetis untuk uji alur, atau unggah berkas CSV/TSV internal."
          />

          <SegTabs
            label="Sumber data"
            value={sourceTab}
            onChange={setSourceTab}
            options={[
              { value: "gen", label: "Data sintetis", icon: Sparkles },
              { value: "csv", label: "Unggah CSV/TSV", icon: Upload },
            ]}
          />

          {sourceTab === "gen" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Seed">
                <input
                  type="number"
                  value={seed}
                  onChange={(e) => setSeed(Number(e.target.value))}
                  className="wb-input font-mono"
                />
              </Field>
              <Field label="Elektroda" hint="2–20 elektroda sintetis.">
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={nElectrodes}
                  onChange={(e) => setNElectrodes(Number(e.target.value))}
                  className="wb-input font-mono"
                />
              </Field>
              <Field label="Batch" hint="1–10 batch fisik.">
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={nBatches}
                  onChange={(e) => setNBatches(Number(e.target.value))}
                  className="wb-input font-mono"
                />
              </Field>
              <Field label="Titik per half-scan" hint="15–300 titik.">
                <input
                  type="number"
                  min={15}
                  max={300}
                  value={nPointsPerHalf}
                  onChange={(e) => setNPointsPerHalf(Number(e.target.value))}
                  className="wb-input font-mono"
                />
              </Field>
              <div className="sm:col-span-2">
                <ActionButton
                  onClick={handleGenerate}
                  loading={loading}
                  icon={Sparkles}
                  fullWidth
                >
                  Buat dataset
                </ActionButton>
                <p className="mt-2 text-[12px] leading-snug text-[var(--mute)]">
                  Konsentrasi tetap 0–100 µM (6 level, 1 replikasi). Data
                  sintetis hanya untuk uji alur kerja.
                </p>
              </div>
            </div>
          ) : (
            <div>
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
                className={`flex cursor-pointer flex-col items-center justify-center rounded-[10px] border-[1.5px] border-dashed px-6 py-8 text-center transition ${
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
                <small className="mt-1 max-w-[48ch] font-mono text-[11.5px] leading-snug text-[var(--mute)]">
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
              {fileName && (
                <p
                  className="mt-2 truncate font-mono text-[12px] text-[var(--mute)]"
                  title={fileName}
                >
                  Berkas: {fileName}
                </p>
              )}
            </div>
          )}

          <ErrorNote message={error} />
        </Card>

        {dataset ? (
          <Card>
            <CardHeader
              icon={Table2}
              title="Ringkasan dataset"
              description={`${dataset.summary.n_rows.toLocaleString("id-ID")} baris observasi dalam sesi memori aktif.`}
              actions={
                <Chip tone={dataset.is_synthetic ? "warn" : "ok"}>
                  {dataset.is_synthetic
                    ? "SYNTHETIC · TEST ONLY"
                    : dataset.summary.data_origin}
                </Chip>
              }
            />

            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <KpiCard
                icon={ChartLine}
                label="Kurva"
                value={dataset.summary.n_curves}
              />
              <KpiCard
                icon={Activity}
                label="Elektroda"
                value={dataset.summary.n_electrodes}
              />
              <KpiCard
                icon={Database}
                label="Batch"
                value={dataset.summary.n_batches}
              />
              <KpiCard
                icon={Gauge}
                label="Konsentrasi"
                value={`${dataset.summary.concentration_min_uM}–${dataset.summary.concentration_max_uM}`}
                unit="µM"
              />
            </div>

            {dataset.is_synthetic && (
              <Note>
                Data sintetis hanya untuk menguji pipeline. Jangan dipakai
                untuk klaim akurasi model atau memilih metode terbaik.
              </Note>
            )}

            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
              <Field label="Cari kurva" className="flex-1">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--mute)]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="curve_id atau elektroda"
                    className="wb-input pl-9"
                  />
                </div>
              </Field>
              <Field label="Elektroda" className="sm:w-44">
                <select
                  value={electrodeFilter}
                  onChange={(e) => setElectrodeFilter(e.target.value)}
                  className="wb-select font-mono"
                >
                  <option value="ALL">Semua</option>
                  {electrodes.map((electrode) => (
                    <option key={electrode} value={electrode}>
                      {electrode}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="mb-2 mt-3 flex items-center justify-between gap-3 text-[12px] text-[var(--mute)]">
              <span>
                Menampilkan {filteredCurves.length} dari {dataset.curves.length}{" "}
                kurva
              </span>
              {(query !== "" || electrodeFilter !== "ALL") && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setElectrodeFilter("ALL");
                  }}
                  className="cursor-pointer font-medium text-[var(--acc)] hover:underline"
                >
                  Reset filter
                </button>
              )}
            </div>

            {filteredCurves.length > 0 ? (
              <TableShell maxHeightClass="max-h-72">
                <thead>
                  <tr>
                    <th>Kurva</th>
                    <th>Elektroda</th>
                    <th>Batch</th>
                    <th>Konsentrasi (µM)</th>
                    <th>Titik</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-[12.5px]">
                  {filteredCurves.map((curve) => (
                    <tr key={curve.curve_id}>
                      <td>{curve.curve_id}</td>
                      <td>{curve.electrode_id}</td>
                      <td>{curve.batch_id}</td>
                      <td>{curve.concentration_uM.toFixed(1)}</td>
                      <td>{curve.potential_v.length}</td>
                    </tr>
                  ))}
                </tbody>
              </TableShell>
            ) : (
              <p className="rounded-lg border border-dashed border-[var(--line)] px-4 py-6 text-center text-[13px] text-[var(--mute)]">
                Tidak ada kurva yang cocok dengan filter.
              </p>
            )}

            <div className="mt-4 flex justify-end">
              <ActionButton onClick={onNext} icon={ArrowRight} iconAfter>
                Lanjut ke sinyal
              </ActionButton>
            </div>
          </Card>
        ) : (
          <EmptyPanel
            title="Belum ada dataset"
            description="Buat dataset sintetis atau unggah berkas CSV/TSV. Ringkasan dan daftar kurva akan muncul di sini."
          />
        )}
      </div>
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
      <div>
        <PageHeader
          icon={Activity}
          title="Sinyal"
          description="Eksplorasi voltammogram dan koreksi baseline per kurva."
        />
        <EmptyPanel
          title="Dataset belum dimuat"
          description="Kembali ke langkah 1 untuk membuat atau mengunggah dataset terlebih dahulu."
        />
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
      <PageHeader
        icon={Activity}
        title="Sinyal"
        description={
          sigTab === "cv"
            ? "Seret untuk zoom, klik dua kali untuk reset."
            : "Koreksi baseline per kurva, tanpa belajar statistik antar sampel."
        }
      />

      <SegTabs
        label="Tampilan sinyal"
        value={sigTab}
        onChange={setSigTab}
        options={[
          { value: "cv", label: "Voltammogram", icon: ChartLine },
          { value: "pre", label: "Preprocessing", icon: SlidersHorizontal },
        ]}
      />

      {sigTab === "cv" ? (
        <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
          <Card>
            <CardHeader
              icon={SlidersHorizontal}
              title="Filter tampilan"
              description="Batasi kurva yang digambar pada chart."
            />
            <Field label="Elektroda">
              <select
                value={selectedElectrode}
                onChange={(e) => setSelectedElectrode(e.target.value)}
                className="wb-select font-mono"
              >
                <option value="ALL">Semua</option>
                {electrodes.map((electrode) => (
                  <option key={electrode} value={electrode}>
                    {electrode}
                  </option>
                ))}
              </select>
            </Field>

            <div className="mt-4">
              <span className="wb-label">Gradasi konsentrasi</span>
              <div
                className="mt-2 h-2 rounded-full"
                style={{
                  background:
                    "linear-gradient(90deg, #93c5fd 0%, #3b82f6 50%, #1e3a8a 100%)",
                }}
              />
              <div className="mt-1.5 flex justify-between font-mono text-[12px] text-[var(--mute)]">
                <span>{dataset.summary.concentration_min_uM} µM</span>
                <span>{dataset.summary.concentration_max_uM} µM</span>
              </div>
            </div>

            <p className="mt-4 text-[12px] leading-snug text-[var(--mute)]">
              Menampilkan {filteredCurves.length} kurva (maks. 24). Warna biru
              menunjukkan konsentrasi; arahkan kursor ke kurva untuk melihat
              curve_id dan nilai tepatnya.
            </p>
          </Card>

          <Card>
            <CardHeader
              icon={Activity}
              title="Voltammogram"
              description="Potensial versus arus. Warna biru = konsentrasi; arahkan kursor ke kurva untuk curve_id."
            />
            <PlotlyChart
              data={cvTraces}
              height={340}
              theme={theme}
              layout={{
                margin: { l: 56, r: 16, t: 16, b: 48 },
                xaxis: { title: { text: "Potensial (V)" } },
                yaxis: { title: { text: "Arus (µA)" } },
                showlegend: false,
              }}
            />
          </Card>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start">
          <Card>
            <CardHeader
              icon={SlidersHorizontal}
              title="Parameter preprocessing"
              description="Diterapkan per kurva, bukan statistik lintas sampel."
            />

            <div className="grid gap-3">
              <Field label="Kurva">
                <select
                  value={activeCurveId}
                  onChange={(e) => setCurveId(e.target.value)}
                  className="wb-select font-mono"
                >
                  {dataset.curves.map((c) => (
                    <option key={c.curve_id} value={c.curve_id}>
                      {c.curve_id} · {c.concentration_uM} µM
                    </option>
                  ))}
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
              <div className="grid grid-cols-2 gap-3">
                <Field label="Grid points">
                  <input
                    type="number"
                    min={20}
                    max={400}
                    value={nPoints}
                    onChange={(e) => setNPoints(Number(e.target.value))}
                    className="wb-input font-mono"
                  />
                </Field>
                <Field label="airPLS lambda">
                  <input
                    type="number"
                    min={100}
                    step={10000}
                    value={airplsLam}
                    onChange={(e) => setAirplsLam(Number(e.target.value))}
                    className="wb-input font-mono"
                  />
                </Field>
              </div>
              <ActionButton
                onClick={handleRunPreview}
                loading={loading}
                icon={Play}
                fullWidth
              >
                Jalankan
              </ActionButton>
            </div>

            <ErrorNote message={error} />
          </Card>

          <Card>
            <CardHeader
              icon={ChartLine}
              title="Perbandingan baseline"
              description="Abu: asli (resampled) • Putus-putus: baseline airPLS • Biru: terkoreksi."
              actions={
                preview ? <Chip tone="ok">{preview.curve_id}</Chip> : undefined
              }
            />
            {preview ? (
              <div>
                <PlotlyChart
                  data={preTraces}
                  height={340}
                  theme={theme}
                  layout={{
                    margin: { l: 56, r: 16, t: 16, b: 48 },
                    xaxis: { title: { text: "Potensial Grid (V)" } },
                    yaxis: { title: { text: "Arus (µA)" } },
                  }}
                />
                <p className="mt-2 font-mono text-[12px] text-[var(--mute)]">
                  Grid {preview.n_points} titik · cabang {preview.branch}
                </p>
              </div>
            ) : (
              <EmptyPanel
                title="Belum ada pratinjau"
                description="Atur parameter lalu klik Jalankan untuk membandingkan kurva sebelum dan sesudah koreksi baseline airPLS."
              />
            )}
          </Card>
        </div>
      )}

      <div className="mt-4 flex justify-end">
        <ActionButton onClick={onNext} icon={ArrowRight} iconAfter>
          Lanjut ke model
        </ActionButton>
      </div>
    </div>
  );
}
