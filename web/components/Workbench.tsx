"use client";

import { useEffect, useState } from "react";
import { DataStepView, SignalStepView } from "@/components/DataAndSignalViews";
import {
  ModelStepView,
  ResultsStepView,
} from "@/components/ModelingAndExplainViews";
import { checkHealth } from "@/lib/api";
import type {
  DatasetResponse,
  ExperimentRunRecord,
  HealthResponse,
} from "@/lib/types";

const STEPS = [
  { id: 0, label: "Data" },
  { id: 1, label: "Sinyal" },
  { id: 2, label: "Model" },
  { id: 3, label: "Hasil" },
] as const;

const SYNTH_TOOLTIP =
  "Data sintetis hanya untuk menguji pipeline. Jangan dipakai untuk klaim akurasi model atau memilih metode terbaik.";

export function Workbench() {
  const [step, setStep] = useState<number>(0);
  const [theme, setTheme] = useState<"light" | "dark">("light");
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
    setTheme(next);
    document.documentElement.dataset.theme = next;
  }

  function handleDatasetLoaded(ds: DatasetResponse) {
    setDataset(ds);
  }

  function handleExperimentComplete(record: ExperimentRunRecord) {
    setRuns((prev) => [record, ...prev]);
    setActiveRun(record);
  }

  const canEnter = [
    true,
    dataset !== null,
    dataset !== null,
    activeRun !== null,
  ];

  const isDone = [
    dataset !== null,
    dataset !== null && step > 1,
    activeRun !== null,
    false,
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center gap-3 border-b border-[var(--line)] bg-[var(--card)] px-[clamp(16px,4vw,32px)] py-3.5">
        <div className="mr-auto font-semibold tracking-tight">
          Nitrit CV
          <small className="ml-2 font-normal text-[var(--mute)]">
            Voltammetri RGO
          </small>
        </div>

        <span
          title={dataset?.is_synthetic ? SYNTH_TOOLTIP : undefined}
          className={`rounded-full px-2.5 py-0.5 text-[13px] ${
            !dataset
              ? "border border-[var(--line)] text-[var(--mute)]"
              : dataset.is_synthetic
                ? "cursor-help bg-[var(--warnbg)] font-medium text-[var(--warn)]"
                : "border border-[var(--acc)] bg-[var(--acc-soft)] font-medium text-[var(--acc)]"
          }`}
        >
          {!dataset
            ? "Belum ada data"
            : dataset.is_synthetic
              ? "SYNTHETIC · TEST ONLY"
              : dataset.summary.data_origin}
        </span>

        <span className="flex items-center gap-1.5 text-[13px] text-[var(--mute)]">
          <i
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
          aria-label="Ganti tema"
          title={theme === "light" ? "Aktifkan mode gelap" : "Aktifkan mode terang"}
          className="grid h-[34px] w-[34px] cursor-pointer place-items-center rounded-lg border border-[var(--line)] bg-transparent text-[var(--ink)] hover:border-[var(--acc)]"
        >
          ◐
        </button>
      </header>

      {/* Sticky 4-Step Stepper */}
      <nav
        aria-label="Langkah"
        className="sticky top-0 z-10 flex gap-1 overflow-x-auto border-b border-[var(--line)] bg-[var(--card)] px-[clamp(16px,4vw,32px)] py-2.5"
      >
        {STEPS.map((s) => {
          const on = step === s.id;
          const done = !on && isDone[s.id];
          const disabled = !canEnter[s.id];
          return (
            <button
              key={s.id}
              type="button"
              disabled={disabled}
              onClick={() => {
                setStep(s.id);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-[14px] transition disabled:cursor-not-allowed disabled:opacity-40 ${
                on
                  ? "bg-[var(--acc-soft)] font-medium text-[var(--ink)]"
                  : "bg-transparent text-[var(--mute)] hover:bg-[var(--bg)]"
              }`}
            >
              <b
                className={`grid h-[22px] w-[22px] place-items-center rounded-full border text-[12px] font-medium ${
                  on
                    ? "border-[var(--acc)] bg-[var(--acc)] text-[var(--acc-ink)]"
                    : done
                      ? "border-[var(--acc)] text-[var(--acc)]"
                      : "border-[var(--line)]"
                }`}
              >
                {s.id + 1}
              </b>
              <span className={on ? "inline" : "hidden sm:inline"}>
                {s.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Centered Single-Column Workbench */}
      <main className="mx-auto max-w-[920px] px-[clamp(16px,4vw,32px)] py-[clamp(16px,4vw,32px)]">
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
      </main>
    </div>
  );
}
