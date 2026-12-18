"use client";

import {
  ChartLine,
  Download,
  FilePlus,
  Play,
  Search,
  SlidersHorizontal,
  Upload,
} from "lucide-react";
import type { Data, Layout } from "plotly.js-dist-min";
import { useMemo, useState } from "react";
import { PlotlyChart } from "@/components/PlotlyChart";
import {
  ActionButton,
  Card,
  CardHeader,
  Chip,
  CustomMultiSelect,
  CustomSelect,
  EmptyPanel,
  ErrorNote,
  Field,
  KpiCard,
  Note,
  SegTabs,
  TableShell,
} from "@/components/ui";
import {
  generateSyntheticDataset,
  previewPreprocessing,
  validateUploadedDataset,
} from "@/lib/api";
import { exportDatasetCurvesCsv } from "@/lib/export";
import type {
  BranchMode,
  DatasetResponse,
  PreprocessPreviewResponse,
} from "@/lib/types";

// Scientific multi-hue palette for concentration gradients (indigo -> cyan -> teal -> amber -> orange -> rose)
const CONC_SCALE = [
  "#6366f1",
  "#0ea5e9",
  "#14b8a6",
  "#eab308",
  "#f97316",
  "#e11d48",
];

function colorForConcentration(
  conc: number,
  minConc: number,
  maxConc: number
): string {
  const span = maxConc - minConc;
  if (span <= 0) return CONC_SCALE[1];
  const ratio = Math.max(0, Math.min(1, (conc - minConc) / span));
  const idx = Math.min(
    CONC_SCALE.length - 1,
    Math.round(ratio * (CONC_SCALE.length - 1))
  );
  return CONC_SCALE[idx];
}

interface DataStepViewProps {
  dataset: DatasetResponse | null;
  onDatasetLoaded: (ds: DatasetResponse) => void;
}

export function DataStepView({
  dataset,
  onDatasetLoaded,
}: DataStepViewProps) {
  const [sourceTab, setSourceTab] = useState<"gen" | "csv">("csv");
  const [seed, setSeed] = useState(42);
  const [nElectrodes, setNElectrodes] = useState(5);
  const [nBatches, setNBatches] = useState(2);
  const [nPointsPerHalf, setNPointsPerHalf] = useState(60);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [concText, setConcText] = useState("0, 5, 10, 25, 50, 100");
  const [replicates, setReplicates] = useState(1);
  const [noiseMicroA, setNoiseMicroA] = useState(1.5);
  const [preset, setPreset] = useState<"standard" | "plausible_cv">("standard");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [electrodeFilter, setElectrodeFilter] = useState<string[] | null>(null);

  const electrodes = useMemo(() => {
    if (!dataset) return [];
    return Array.from(new Set(dataset.curves.map((c) => c.electrode_id)));
  }, [dataset]);

  const activeElectrodes = useMemo(
    () => electrodeFilter ?? electrodes,
    [electrodeFilter, electrodes]
  );

  const filteredCurves = useMemo(() => {
    if (!dataset) return [];
    const needle = query.trim().toLowerCase();
    const allowed = new Set(activeElectrodes);
    return dataset.curves.filter((curve) => {
      const matchesElectrode = allowed.has(curve.electrode_id);
      const matchesQuery =
        needle === "" ||
        curve.curve_id.toLowerCase().includes(needle) ||
        curve.electrode_id.toLowerCase().includes(needle);
      return matchesElectrode && matchesQuery;
    });
  }, [dataset, activeElectrodes, query]);

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    try {
      const parsedConcs = concText
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n >= 0);

      if (parsedConcs.length < 2) {
        throw new Error(
          "Masukkan minimal 2 level konsentrasi valid (pisahkan dengan koma)."
        );
      }

      const ds = await generateSyntheticDataset({
        random_seed: seed,
        n_electrodes: nElectrodes,
        n_batches: nBatches,
        concentrations_uM: parsedConcs,
        replicates_per_concentration: replicates,
        n_points_per_half: nPointsPerHalf,
        noise_std_a: Math.max(0, noiseMicroA) * 1e-6,
        preset,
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
      <div
        className={`grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)] ${dataset ? "lg:items-start" : "lg:items-stretch"
          }`}
      >
        <Card>
          <CardHeader title="Sumber data" />

          <SegTabs
            label="Sumber data"
            value={sourceTab}
            onChange={setSourceTab}
            fullWidth
            options={[
              { value: "csv", label: "Unggah CSV/TSV", icon: Upload },
              { value: "gen", label: "Sintetis", icon: FilePlus },
            ]}
          />

          {sourceTab === "gen" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Bentuk kurva" className="sm:col-span-2">
                <CustomSelect
                  value={preset}
                  onChange={(val) => {
                    const next = val as "standard" | "plausible_cv";
                    setPreset(next);
                    setNoiseMicroA(next === "plausible_cv" ? 0.5 : 1.5);
                  }}
                  options={[
                    { value: "standard", label: "Standar (Gaussian)" },
                    {
                      value: "plausible_cv",
                      label: "CV Realistis (Asimetris & RC)",
                    },
                  ]}
                />
              </Field>
              <Field label="Seed" hint="Bilangan bulat">
                <input
                  type="number"
                  value={seed}
                  onChange={(e) => setSeed(Number(e.target.value))}
                  className="wb-input font-mono"
                />
              </Field>
              <Field label="Elektroda" hint="2–20">
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={nElectrodes}
                  onChange={(e) => setNElectrodes(Number(e.target.value))}
                  className="wb-input font-mono"
                />
              </Field>
              <Field label="Batch" hint="1–10">
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={nBatches}
                  onChange={(e) => setNBatches(Number(e.target.value))}
                  className="wb-input font-mono"
                />
              </Field>
              <Field label="Titik / half-scan" hint="15–300">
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
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="mb-3 cursor-pointer text-[12px] font-medium text-[var(--acc)] hover:underline"
                >
                  {showAdvanced
                    ? "− Sembunyikan parameter detail"
                    : "+ Parameter detail"}
                </button>

                {showAdvanced && (
                  <div className="wb-fade mb-3 grid gap-3 rounded-lg border border-[var(--line)] bg-[var(--bg)] p-3 sm:grid-cols-2">
                    <Field
                      label="Konsentrasi (µM)"
                      hint="Pisahkan dengan koma"
                      className="sm:col-span-2"
                    >
                      <input
                        type="text"
                        value={concText}
                        onChange={(e) => setConcText(e.target.value)}
                        className="wb-input font-mono"
                      />
                    </Field>
                    <Field label="Replikasi / level" hint="1–5">
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={replicates}
                        onChange={(e) => setReplicates(Number(e.target.value))}
                        className="wb-input font-mono"
                      />
                    </Field>
                    <Field label="Noise std (µA)" hint="≥ 0">
                      <input
                        type="number"
                        min={0}
                        max={50}
                        step={0.5}
                        value={noiseMicroA}
                        onChange={(e) => setNoiseMicroA(Number(e.target.value))}
                        className="wb-input font-mono"
                      />
                    </Field>
                  </div>
                )}

                <ActionButton
                  onClick={handleGenerate}
                  loading={loading}
                  icon={FilePlus}
                  fullWidth
                >
                  Buat dataset
                </ActionButton>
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
                className={`flex cursor-pointer flex-col items-center justify-center rounded-[10px] border-[1.5px] border-dashed px-6 py-8 text-center transition ${dragOver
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
              title="Ringkasan dataset"
              description={`${dataset.summary.n_rows.toLocaleString("id-ID")} baris observasi`}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <ActionButton
                    variant="ghost"
                    className="wb-btn-sm"
                    icon={Download}
                    disabled={filteredCurves.length === 0}
                    onClick={() =>
                      exportDatasetCurvesCsv(
                        filteredCurves,
                        dataset.summary.data_origin,
                        dataset.is_synthetic
                      )
                    }
                  >
                    Export CSV
                  </ActionButton>
                  <Chip tone={dataset.is_synthetic ? "warn" : "ok"}>
                    {dataset.is_synthetic
                      ? "SYNTHETIC TEST"
                      : dataset.summary.data_origin}
                  </Chip>
                </div>
              }
            />

            <div className="wb-stagger grid grid-cols-2 gap-3 md:grid-cols-4">
              <KpiCard
                label="Kurva"
                value={dataset.summary.n_curves}
              />
              <KpiCard
                label="Elektroda"
                value={dataset.summary.n_electrodes}
              />
              <KpiCard
                label="Batch"
                value={dataset.summary.n_batches}
              />
              <KpiCard
                label="Konsentrasi"
                value={`${dataset.summary.concentration_min_uM}–${dataset.summary.concentration_max_uM}`}
                unit="µM"
              />
            </div>

            {dataset.is_synthetic && (
              <Note>
                Data sintetis hanya untuk uji alur pipeline — bukan untuk klaim
                akurasi model.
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
              <Field label="Elektroda" className="sm:w-52">
                <CustomMultiSelect
                  values={activeElectrodes}
                  onChange={(next) => setElectrodeFilter(next)}
                  options={electrodes.map((e) => ({ value: e, label: e }))}
                  allLabel="Semua"
                  mono
                />
              </Field>
            </div>

            <div className="mb-2 mt-3 flex items-center justify-between gap-3 text-[12px] text-[var(--mute)]">
              <span>
                Menampilkan {filteredCurves.length} dari {dataset.curves.length}{" "}
                kurva
              </span>
              {(query !== "" ||
                (electrodeFilter !== null &&
                  electrodeFilter.length !== electrodes.length)) && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setElectrodeFilter(null);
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
                    <th className="num">Konsentrasi (µM)</th>
                    <th className="num">Titik</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-[12.5px]">
                  {filteredCurves.map((curve) => (
                    <tr key={curve.curve_id}>
                      <td>{curve.curve_id}</td>
                      <td>{curve.electrode_id}</td>
                      <td>{curve.batch_id}</td>
                      <td className="num">{curve.concentration_uM.toFixed(1)}</td>
                      <td className="num">{curve.potential_v.length}</td>
                    </tr>
                  ))}
                </tbody>
              </TableShell>
            ) : (
              <p className="rounded-lg border border-dashed border-[var(--line)] px-4 py-6 text-center text-[13px] text-[var(--mute)]">
                Tidak ada kurva yang cocok dengan filter.
              </p>
            )}
          </Card>
        ) : (
          <EmptyPanel
            className="h-full"
            title="Belum ada dataset"
            description="Buat dataset sintetis atau unggah berkas CSV/TSV di panel kiri."
          />
        )}
      </div>
    </div>
  );
}

interface SignalStepViewProps {
  dataset: DatasetResponse | null;
  theme: "light" | "dark";
}

export function SignalStepView({
  dataset,
  theme,
}: SignalStepViewProps) {
  const [sigTab, setSigTab] = useState<"cv" | "pre">("cv");
  const [selectedElectrodes, setSelectedElectrodes] = useState<string[] | null>(
    null
  );
  const [selectedConcs, setSelectedConcs] = useState<string[] | null>(null);
  const [selectedBatches, setSelectedBatches] = useState<string[] | null>(null);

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

  const concentrations = useMemo(() => {
    if (!dataset) return [];
    const unique = Array.from(
      new Set(dataset.curves.map((c) => c.concentration_uM))
    ).sort((a, b) => a - b);
    return unique.map((v) => String(v));
  }, [dataset]);

  const batches = useMemo(() => {
    if (!dataset) return [];
    return Array.from(new Set(dataset.curves.map((c) => c.batch_id)));
  }, [dataset]);

  const activeElectrodes = useMemo(
    () => selectedElectrodes ?? electrodes,
    [selectedElectrodes, electrodes]
  );
  const activeConcs = useMemo(
    () => selectedConcs ?? concentrations,
    [selectedConcs, concentrations]
  );
  const activeBatches = useMemo(
    () => selectedBatches ?? batches,
    [selectedBatches, batches]
  );

  const matchingCurves = useMemo(() => {
    if (!dataset) return [];
    const eSet = new Set(activeElectrodes);
    const cSet = new Set(activeConcs);
    const bSet = new Set(activeBatches);
    return dataset.curves.filter(
      (c) =>
        eSet.has(c.electrode_id) &&
        cSet.has(String(c.concentration_uM)) &&
        bSet.has(c.batch_id)
    );
  }, [dataset, activeElectrodes, activeConcs, activeBatches]);

  const filteredCurves = useMemo(
    () => matchingCurves.slice(0, 30),
    [matchingCurves]
  );

  const minConc = dataset?.summary.concentration_min_uM ?? 0;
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
          width: 1.9,
          color: colorForConcentration(c.concentration_uM, minConc, maxConc),
        },
        hovertemplate:
          "<b>%{fullData.name}</b><br>Potensial = %{x:.3f} V<br>Arus = %{y:.2f} µA<extra></extra>",
      })),
    [filteredCurves, minConc, maxConc]
  );

  const cvLayout: Partial<Layout> = useMemo(
    () => ({
      xaxis: { title: { text: "Potensial (V)" } },
      yaxis: { title: { text: "Arus (µA)" } },
      showlegend: false,
    }),
    []
  );

  const preLayout: Partial<Layout> = useMemo(
    () => ({
      xaxis: { title: { text: "Potensial Grid (V)" } },
      yaxis: { title: { text: "Arus (µA)" } },
    }),
    []
  );

  const preTraces: Data[] = useMemo(
    () =>
      preview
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
        : [],
    [preview, theme]
  );

  if (!dataset) {
    return (
      <EmptyPanel
        title="Dataset belum dimuat"
        description="Kembali ke langkah Data untuk membuat atau mengunggah dataset."
      />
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

  return (
    <div>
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
        <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-stretch">
          <Card className="flex h-full flex-col">
            <CardHeader
              title="Filter kurva"
              actions={
                (selectedElectrodes !== null ||
                  selectedConcs !== null ||
                  selectedBatches !== null) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedElectrodes(null);
                      setSelectedConcs(null);
                      setSelectedBatches(null);
                    }}
                    className="cursor-pointer text-[12px] font-medium text-[var(--acc)] hover:underline"
                  >
                    Reset
                  </button>
                )
              }
            />

            <div className="grid gap-3">
              <Field label="Elektroda">
                <CustomMultiSelect
                  values={activeElectrodes}
                  onChange={(next) => setSelectedElectrodes(next)}
                  options={electrodes.map((e) => ({ value: e, label: e }))}
                  allLabel="Semua elektroda"
                  mono
                />
              </Field>

              <Field label="Konsentrasi (µM)">
                <CustomMultiSelect
                  values={activeConcs}
                  onChange={(next) => setSelectedConcs(next)}
                  options={concentrations.map((c) => ({
                    value: c,
                    label: `${c} µM`,
                  }))}
                  allLabel="Semua konsentrasi"
                  mono
                />
              </Field>

              {batches.length > 1 && (
                <Field label="Batch">
                  <CustomMultiSelect
                    values={activeBatches}
                    onChange={(next) => setSelectedBatches(next)}
                    options={batches.map((b) => ({ value: b, label: b }))}
                    allLabel="Semua batch"
                    mono
                  />
                </Field>
              )}
            </div>

            <div className="mt-auto pt-4">
              <div className="border-t border-[var(--line)] pt-3.5">
                <span className="wb-label">Skala warna konsentrasi</span>
                <div
                  className="mt-2 h-2.5 rounded-full"
                  style={{
                    background:
                      "linear-gradient(90deg, #6366f1 0%, #0ea5e9 22%, #14b8a6 44%, #eab308 66%, #f97316 84%, #e11d48 100%)",
                  }}
                />
                <div className="mt-1.5 flex justify-between font-mono text-[11.5px] text-[var(--mute)]">
                  <span>{dataset.summary.concentration_min_uM} µM</span>
                  <span>{dataset.summary.concentration_max_uM} µM</span>
                </div>
              </div>

              <p className="mt-3 text-[12px] leading-snug text-[var(--mute)]">
                Menampilkan {filteredCurves.length} dari {matchingCurves.length}{" "}
                kurva cocok (maks. 30).
              </p>
            </div>
          </Card>

          <Card className="flex h-full flex-col">
            <CardHeader
              title="Voltammogram"
              description="Seret untuk zoom, klik dua kali untuk reset."
            />
            <div
              key={`cv-${filteredCurves.map((c) => c.curve_id).join(",")}`}
              className="wb-chart-reveal"
            >
              <PlotlyChart
                data={cvTraces}
                height={360}
                theme={theme}
                layout={cvLayout}
              />
            </div>
          </Card>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-stretch">
          <Card className="flex h-full flex-col">
            <CardHeader title="Parameter preprocessing" />

            <div className="grid gap-3">
              <Field label="Kurva">
                <CustomSelect
                  value={activeCurveId}
                  onChange={(next) => setCurveId(next)}
                  options={dataset.curves.map((c) => ({
                    value: c.curve_id,
                    label: `${c.curve_id} · ${c.concentration_uM} µM`,
                  }))}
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

          {preview ? (
            <Card>
              <CardHeader
                title="Perbandingan baseline"
                actions={<Chip tone="ok">{preview.curve_id}</Chip>}
              />
              <div
                key={`pre-${preview.curve_id}-${preview.n_points}-${preview.branch}`}
                className="wb-chart-reveal"
              >
                <PlotlyChart
                  data={preTraces}
                  height={360}
                  theme={theme}
                  layout={preLayout}
                />
              </div>
              <p className="mt-2 font-mono text-[12px] text-[var(--mute)]">
                Grid {preview.n_points} titik · cabang {preview.branch}
              </p>
            </Card>
          ) : (
            <EmptyPanel
              className="h-full"
              title="Belum ada pratinjau"
              description="Pilih kurva dan klik Jalankan untuk membandingkan sinyal sebelum dan sesudah koreksi airPLS."
            />
          )}
        </div>
      )}
    </div>
  );
}
