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

  function renderStepButtons(compact: boolean) {
    return STEPS.map((s) => {
      const on = step === s.id;
      const unlocked = canEnter[s.id];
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
          className={`flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
            compact ? "px-2 py-1.5 text-[12px]" : "px-3 py-1.5 text-[13px]"
          } ${
            on
              ? "bg-[var(--acc-soft)] text-[var(--acc)]"
              : unlocked
                ? "text-[var(--mute)] hover:bg-[var(--bg)] hover:text-[var(--ink)]"
                : "text-[var(--mute)]"
          }`}
        >
          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{s.label}</span>
        </button>
      );
    });
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--ink)]">
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--card)]/95 backdrop-blur-sm">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-14 items-center justify-between gap-3 lg:grid lg:grid-cols-[1fr_auto_1fr]">
            <div className="flex min-w-0 items-center gap-2.5 lg:justify-self-start">
              <BrandMark className="h-6 w-6 shrink-0 text-[var(--acc)]" />
              <div className="flex min-w-0 items-baseline gap-2">
                <span className="truncate text-[14.5px] font-semibold tracking-tight">
                  Nitrit CV
                </span>
                <span className="hidden text-[12px] text-[var(--mute)] xl:inline">
                  Voltammetri RGO
                </span>
              </div>
            </div>

            <nav
              aria-label="Langkah workbench"
              className="hidden items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--bg)] p-1 lg:flex lg:justify-self-center"
            >
              {renderStepButtons(false)}
            </nav>

            <div className="flex shrink-0 items-center gap-2 sm:gap-2.5 lg:justify-self-end">
              <Chip tone={provenance.tone} title={provenance.title}>
                {provenance.label}
              </Chip>

              <span
                className="flex items-center gap-1.5 text-[12.5px] text-[var(--mute)]"
                role="status"
                aria-live="polite"
                title={
                  health
                    ? "API terhubung"
                    : healthLoading
                      ? "Menghubungi API..."
                      : "API offline"
                }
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
                <span className="hidden sm:inline">
                  {health
                    ? "API terhubung"
                    : healthLoading
                      ? "Menghubungi..."
                      : "API offline"}
                </span>
              </span>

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
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-[var(--line)] bg-transparent text-[var(--ink)] transition hover:border-[var(--acc)] hover:text-[var(--acc)]"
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
            aria-label="Langkah workbench mobile"
            className="grid grid-cols-4 gap-1 border-t border-[var(--line)] py-1.5 lg:hidden"
          >
            {renderStepButtons(true)}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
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
