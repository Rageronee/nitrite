"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  Activity,
  BarChart3,
  Cpu,
  Database,
  Moon,
  Sun,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { DataStepView, SignalStepView } from "@/components/DataAndSignalViews";
import {
  ModelStepView,
  ResultsStepView,
} from "@/components/ModelingAndExplainViews";
import { BrandMark } from "@/components/graphics";
import { Chip } from "@/components/ui";
import { checkHealth } from "@/lib/api";
import type {
  DatasetResponse,
  ExperimentRunRecord,
  HealthResponse,
} from "@/lib/types";

type StepId = 0 | 1 | 2 | 3;

const STEPS: ReadonlyArray<{ id: StepId; label: string; icon: LucideIcon }> = [
  { id: 0, label: "Data", icon: Database },
  { id: 1, label: "Sinyal", icon: Activity },
  { id: 2, label: "Model", icon: Cpu },
  { id: 3, label: "Hasil", icon: BarChart3 },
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

  const [dataset, setDataset] = useState<DatasetResponse | null>(null);
  const [runs, setRuns] = useState<ExperimentRunRecord[]>([]);
  const [activeRun, setActiveRun] = useState<ExperimentRunRecord | null>(null);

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
  ];

  const provenance = !dataset
    ? { label: "Belum ada data", tone: "mute" as const, title: undefined }
    : dataset.is_synthetic
      ? {
          label: "SYNTHETIC · TEST ONLY",
          tone: "warn" as const,
          title: SYNTH_TOOLTIP,
        }
      : {
          label: dataset.summary.data_origin,
          tone: "ok" as const,
          title: undefined,
        };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--ink)]">
      <header className="border-b border-[var(--line)] bg-[var(--card)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6 lg:px-8">
          <div className="mr-auto flex items-center gap-2.5">
            <BrandMark className="h-6 w-6 text-[var(--acc)]" />
            <div className="leading-tight">
              <div className="text-[15px] font-semibold tracking-tight">
                Nitrit CV
              </div>
              <div className="text-[12px] text-[var(--mute)]">
                Voltammetri RGO
              </div>
            </div>
          </div>

          <Chip tone={provenance.tone} title={provenance.title}>
            {provenance.label}
          </Chip>

          <span
            className="flex items-center gap-1.5 text-[13px] text-[var(--mute)]"
            role="status"
            aria-live="polite"
          >
            <i
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                health
                  ? "bg-[var(--ok)]"
                  : healthLoading
                    ? "bg-amber-500"
                    : "bg-rose-500"
              }`}
            />
            {health
              ? "API terhubung"
              : healthLoading
                ? "Menghubungi API..."
                : "API offline"}
          </span>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === "light" ? "Aktifkan mode gelap" : "Aktifkan mode terang"
            }
            title={
              theme === "light" ? "Aktifkan mode gelap" : "Aktifkan mode terang"
            }
            className="grid h-10 w-10 cursor-pointer place-items-center rounded-lg border border-[var(--line)] bg-transparent text-[var(--ink)] transition hover:border-[var(--acc)] hover:text-[var(--acc)]"
          >
            {theme === "light" ? (
              <Moon className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Sun className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      <nav
        aria-label="Langkah workbench"
        className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--card)]"
      >
        <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 py-2 sm:px-6 lg:px-8">
          {STEPS.map((s) => {
            const on = step === s.id;
            const unlocked = canEnter[s.id];
            const done = s.id < step && unlocked;
            const Icon = s.icon;
            return (
              <button
                key={s.id}
                type="button"
                disabled={!unlocked}
                aria-current={on ? "step" : undefined}
                aria-label={`Langkah ${s.id + 1}: ${s.label}${
                  unlocked ? "" : " (terkunci)"
                }`}
                onClick={() => {
                  setStep(s.id);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={`flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-[14px] transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  on
                    ? "bg-[var(--acc-soft)] font-medium text-[var(--ink)]"
                    : unlocked
                      ? "bg-transparent text-[var(--ink)] hover:bg-[var(--bg)]"
                      : "bg-transparent text-[var(--mute)]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`grid h-[26px] w-[26px] place-items-center rounded-full border ${
                    on
                      ? "border-[var(--acc)] bg-[var(--acc)] text-[var(--acc-ink)]"
                      : done
                        ? "border-[var(--acc)] bg-[var(--acc-soft)] text-[var(--acc)]"
                        : unlocked
                          ? "border-[var(--acc)] text-[var(--acc)]"
                          : "border-[var(--line)]"
                  }`}
                >
                  <Icon className="h-[15px] w-[15px]" />
                </span>
                <span className="hidden sm:inline">{s.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
        <div key={step} className="wb-fade">
          {step === 0 && (
            <DataStepView
              dataset={dataset}
              onDatasetLoaded={handleDatasetLoaded}
              onNext={() => setStep(1)}
            />
          )}
          {step === 1 && (
            <SignalStepView
              dataset={dataset}
              theme={theme}
              onNext={() => setStep(2)}
            />
          )}
          {step === 2 && (
            <ModelStepView
              dataset={dataset}
              lastRun={activeRun}
              onExperimentComplete={handleExperimentComplete}
              onNext={() => setStep(3)}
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
        </div>
      </main>
    </div>
  );
}
