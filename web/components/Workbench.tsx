"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  Cpu,
  Database,
  Link2,
  Moon,
  RefreshCw,
  Sun,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { DataStepView, SignalStepView } from "@/components/DataAndSignalViews";
import { GuideView } from "@/components/GuideView";
import {
  ModelStepView,
  ResultsStepView,
} from "@/components/ModelingAndExplainViews";
import { BrandMark } from "@/components/graphics";
import { ActionButton, Chip, PageHeader } from "@/components/ui";
import {
  checkHealth,
  DEFAULT_API_BASE_URL,
  getApiBaseUrl,
  setApiBaseUrl,
} from "@/lib/api";
import type {
  DatasetResponse,
  ExperimentRunRecord,
  HealthResponse,
} from "@/lib/types";

type StepId = 0 | 1 | 2 | 3 | 4;

const STEPS: ReadonlyArray<{
  id: StepId;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  group: "workflow" | "docs";
}> = [
    { id: 0, label: "Data", shortLabel: "Data", icon: Database, group: "workflow" },
    { id: 1, label: "Sinyal", shortLabel: "Sinyal", icon: Activity, group: "workflow" },
    { id: 2, label: "Model", shortLabel: "Model", icon: Cpu, group: "workflow" },
    { id: 3, label: "Hasil", shortLabel: "Hasil", icon: BarChart3, group: "workflow" },
    { id: 4, label: "Tata Cara", shortLabel: "Panduan", icon: BookOpen, group: "docs" },
  ];

const SYNTH_TOOLTIP =
  "Data sintetis hanya untuk menguji pipeline. Jangan dipakai untuk klaim akurasi model atau memilih metode terbaik.";

const THEME_STORAGE_KEY = "nitrit-theme";
const THEME_CHANGE_EVENT = "nitrit-theme-change";

function subscribeTheme(onStoreChange: () => void): () => void {
  window.addEventListener(THEME_CHANGE_EVENT, onStoreChange);
  return () => window.removeEventListener(THEME_CHANGE_EVENT, onStoreChange);
}

function getThemeSnapshot(): "light" | "dark" {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function getServerThemeSnapshot(): "light" | "dark" {
  return "light";
}

export function Workbench() {
  const [step, setStep] = useState<StepId>(0);
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState<boolean>(true);
  const [apiMenuOpen, setApiMenuOpen] = useState(false);
  const [apiUrlInput, setApiUrlInput] = useState("");
  const apiMenuRef = useRef<HTMLDivElement | null>(null);

  const [dataset, setDataset] = useState<DatasetResponse | null>(null);
  const [runs, setRuns] = useState<ExperimentRunRecord[]>([]);
  const [activeRun, setActiveRun] = useState<ExperimentRunRecord | null>(null);

  useEffect(() => {
    if (!apiMenuOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (apiMenuRef.current && !apiMenuRef.current.contains(e.target as Node)) {
        setApiMenuOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setApiMenuOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [apiMenuOpen]);

  async function refreshHealth() {
    setHealthLoading(true);
    try {
      const h = await checkHealth();
      setHealth(h);
    } catch {
      setHealth(null);
    } finally {
      setHealthLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    checkHealth()
      .then((h) => {
        if (active) setHealth(h);
      })
      .catch(() => {
        if (active) setHealth(null);
      })
      .finally(() => {
        if (active) setHealthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage may be unavailable (private mode); theme still applies for the session.
    }
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }

  function handleDatasetLoaded(ds: DatasetResponse) {
    setDataset(ds);
    // Results from a previous dataset are no longer valid.
    setRuns([]);
    setActiveRun(null);
  }

  function handleExperimentComplete(record: ExperimentRunRecord) {
    setRuns((prev) => [record, ...prev]);
    setActiveRun(record);
  }

  const canEnter: boolean[] = [
    true,
    dataset !== null,
    dataset !== null,
    activeRun !== null,
    true,
  ];

  const provenance = !dataset
    ? { label: "Belum ada data", tone: "mute" as const, title: undefined }
    : dataset.is_synthetic
      ? {
        label: "SYNTHETIC TEST",
        tone: "warn" as const,
        title: SYNTH_TOOLTIP,
      }
      : {
        label: dataset.summary.data_origin,
        tone: "ok" as const,
        title: undefined,
      };

  function renderSidebarItem(s: (typeof STEPS)[number]) {
    const on = step === s.id;
    const unlocked = canEnter[s.id];
    const Icon = s.icon;
    return (
      <button
        key={s.id}
        type="button"
        disabled={!unlocked}
        aria-current={on ? "step" : undefined}
        onClick={() => {
          setStep(s.id);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        className={`group relative flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13.5px] font-medium transition-all duration-150 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-40 ${on
          ? "bg-[var(--acc-soft)] text-[var(--acc)]"
          : unlocked
            ? "text-[var(--mute)] hover:bg-[var(--bg-elevated)] hover:text-[var(--ink)]"
            : "text-[var(--mute)]"
          }`}
      >
        {on && (
          <span
            aria-hidden="true"
            className="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-r-full bg-[var(--acc)]"
          />
        )}
        <Icon
          className={`h-4 w-4 shrink-0 transition-transform duration-150 ${on ? "text-[var(--acc)]" : "group-hover:translate-x-0.5"
            }`}
          aria-hidden="true"
        />
        <span className="truncate">{s.label}</span>
      </button>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--ink)]">
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--card)]/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-14 items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <BrandMark className="h-7 w-7 shrink-0 text-[var(--acc)]" />
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate text-[15px] font-semibold leading-none tracking-tight">
                  Nitrit CV
                </span>
                <span
                  aria-hidden="true"
                  className="hidden h-3.5 w-px bg-[var(--line)] sm:inline-block"
                />
                <span className="hidden text-[12.5px] leading-none text-[var(--mute)] sm:inline">
                  Voltammetri RGO
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Chip
                tone={provenance.tone}
                title={provenance.title}
                className="h-8"
              >
                {provenance.label}
              </Chip>

              <button
                type="button"
                onClick={() => void refreshHealth()}
                disabled={healthLoading}
                className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--bg)] px-2.5 text-[12px] font-medium text-[var(--mute)] transition hover:border-[var(--acc)] hover:text-[var(--ink)] active:scale-95 disabled:cursor-wait"
                role="status"
                aria-live="polite"
                aria-label="Periksa ulang koneksi API"
                title={
                  health
                    ? "API terhubung — klik untuk memeriksa ulang"
                    : healthLoading
                      ? "Memeriksa koneksi API..."
                      : "API offline — klik untuk coba hubungkan ulang"
                }
              >
                <span className="relative flex h-2 w-2">
                  {health && !healthLoading && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--ok)] opacity-60" />
                  )}
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-2 w-2 rounded-full ${health
                      ? "bg-[var(--ok)]"
                      : healthLoading
                        ? "bg-amber-500"
                        : "bg-rose-500"
                      }`}
                  />
                </span>
                <span className="hidden sm:inline">
                  {healthLoading ? "Menghubungi..." : "API"}
                </span>
                <RefreshCw
                  className={`h-3 w-3 text-[var(--mute)] ${
                    healthLoading ? "animate-spin text-[var(--acc)]" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              <div ref={apiMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setApiUrlInput(getApiBaseUrl());
                    setApiMenuOpen((prev) => !prev);
                  }}
                  aria-label="Atur URL API backend"
                  title="Atur URL API backend (Pinggy / Colab / localhost)"
                  className={`grid h-8 w-8 cursor-pointer place-items-center rounded-lg border bg-[var(--bg)] text-[var(--ink)] transition hover:border-[var(--acc)] hover:text-[var(--acc)] active:scale-95 ${
                    apiMenuOpen ? "border-[var(--acc)] text-[var(--acc)]" : "border-[var(--line)]"
                  }`}
                >
                  <Link2 className="h-4 w-4" aria-hidden="true" />
                </button>

                {apiMenuOpen && (
                  <div className="wb-popover wb-pop-in absolute right-0 top-[calc(100%+8px)] z-50 w-[min(340px,calc(100vw-2rem))] p-3.5">
                    <p className="text-[13px] font-semibold">URL API Backend</p>
                    <p className="mt-0.5 text-[11.5px] text-[var(--mute)]">
                      Tempel URL Pinggy / Cloudflare Tunnel tanpa perlu redeploy Vercel.
                    </p>
                    <input
                      type="url"
                      value={apiUrlInput}
                      onChange={(e) => setApiUrlInput(e.target.value)}
                      placeholder="https://xxxx.free.pinggy.link"
                      className="wb-input mt-2.5 font-mono text-[12.5px]"
                    />
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setApiBaseUrl(null);
                          setApiUrlInput(DEFAULT_API_BASE_URL);
                          setApiMenuOpen(false);
                          void refreshHealth();
                        }}
                        className="cursor-pointer text-[12px] text-[var(--mute)] hover:text-[var(--ink)]"
                      >
                        Reset default
                      </button>
                      <ActionButton
                        className="wb-btn-sm"
                        onClick={() => {
                          setApiBaseUrl(apiUrlInput);
                          setApiMenuOpen(false);
                          void refreshHealth();
                        }}
                      >
                        Simpan &amp; Cek
                      </ActionButton>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={
                  theme === "light"
                    ? "Aktifkan mode gelap"
                    : "Aktifkan mode terang"
                }
                title={
                  theme === "light"
                    ? "Aktifkan mode gelap"
                    : "Aktifkan mode terang"
                }
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] transition hover:border-[var(--acc)] hover:text-[var(--acc)] active:scale-95"
              >
                {theme === "light" ? (
                  <Moon className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Sun className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <nav
            aria-label="Navigasi mobile"
            className="grid grid-cols-5 gap-1 border-t border-[var(--line)] py-1.5 lg:hidden"
          >
            {STEPS.map((s) => {
              const on = step === s.id;
              const unlocked = canEnter[s.id];
              const Icon = s.icon;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={!unlocked}
                  aria-current={on ? "step" : undefined}
                  onClick={() => {
                    setStep(s.id);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={`flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1.5 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 sm:flex-row sm:gap-1.5 sm:text-[12px] ${on
                    ? "bg-[var(--acc-soft)] text-[var(--acc)]"
                    : "text-[var(--mute)] hover:bg-[var(--bg)] hover:text-[var(--ink)]"
                    }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{s.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <PageHeader
          title={
            step === 0
              ? "Data"
              : step === 1
                ? "Sinyal"
                : step === 2
                  ? "Model"
                  : step === 3
                    ? "Hasil"
                    : "Tata Cara & Variabel"
          }
          description={
            step === 0
              ? "Muat dataset sintetis atau unggah berkas CSV/TSV (diproses di memori)."
              : step === 1
                ? "Inspeksi voltammogram dan pratinjau koreksi baseline airPLS per kurva."
                : step === 2
                  ? "Validasi berbasis grup elektroda; scaler dan tuning hanya di-fit pada fold latih."
                  : step === 3
                    ? activeRun
                      ? `${activeRun.is_synthetic ? "Data sintetis (uji alur kerja)" : `Data ${activeRun.data_origin}`} · ${activeRun.n_folds} fold · ${activeRun.n_features} fitur`
                      : "Evaluasi, interpretabilitas SHAP, dan kontrol negatif."
                    : "Panduan ringkas alur eksperimen dan arti setiap parameter pada Nitrit CV Workbench."
          }
          actions={
            step === 0 && dataset ? (
              <ActionButton onClick={() => setStep(1)} icon={ArrowRight} iconAfter>
                Lanjut ke Sinyal
              </ActionButton>
            ) : step === 1 && dataset ? (
              <ActionButton onClick={() => setStep(2)} icon={ArrowRight} iconAfter>
                Lanjut ke Model
              </ActionButton>
            ) : step === 2 && activeRun ? (
              <ActionButton onClick={() => setStep(3)} icon={ArrowRight} iconAfter>
                Lihat Hasil
              </ActionButton>
            ) : undefined
          }
        />

        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <aside className="hidden w-52 shrink-0 lg:block">
            <nav
              aria-label="Navigasi utama"
              className="sticky top-[78px] space-y-5 rounded-xl border border-[var(--line)] bg-[var(--card)] p-2.5 shadow-[var(--shadow-sm)]"
            >
              <div>
                <p className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--mute)]">
                  Alur Kerja
                </p>
                <div className="space-y-0.5">
                  {STEPS.filter((s) => s.group === "workflow").map(
                    renderSidebarItem
                  )}
                </div>
              </div>

              <div className="border-t border-[var(--line)] pt-3">
                <p className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--mute)]">
                  Referensi
                </p>
                <div className="space-y-0.5">
                  {STEPS.filter((s) => s.group === "docs").map(
                    renderSidebarItem
                  )}
                </div>
              </div>
            </nav>
          </aside>

          <main className="min-w-0 flex-1">
            <div key={step} className="wb-fade">
              {step === 0 && (
                <DataStepView
                  dataset={dataset}
                  onDatasetLoaded={handleDatasetLoaded}
                />
              )}
              {step === 1 && <SignalStepView dataset={dataset} theme={theme} />}
              {step === 2 && (
                <ModelStepView
                  dataset={dataset}
                  lastRun={activeRun}
                  onExperimentComplete={handleExperimentComplete}
                />
              )}
              {step === 3 && (
                <ResultsStepView
                  dataset={dataset}
                  activeRun={activeRun}
                  runs={runs}
                  theme={theme}
                  onSelectRun={(r) => setActiveRun(r)}
                />
              )}
              {step === 4 && <GuideView />}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
