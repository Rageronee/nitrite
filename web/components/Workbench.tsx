"use client";

import {
  Activity,
  BarChart3,
  Cpu,
  Database,
  History,
  LayoutDashboard,
  LineChart,
  Sliders,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  CVVisualizationView,
  DataExplorerView,
  OverviewView,
  PreprocessingView,
} from "@/components/DataAndSignalViews";
import {
  ExperimentHistoryView,
  ExplainabilityView,
  ModelEvaluationView,
  ModelTrainingView,
} from "@/components/ModelingAndExplainViews";
import { ProvenanceBanner } from "@/components/ProvenanceBanner";
import { API_BASE_URL, checkHealth } from "@/lib/api";
import type {
  DatasetResponse,
  ExperimentRunRecord,
  HealthResponse,
} from "@/lib/types";

const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "data", label: "Data Explorer", icon: Database },
  { id: "cv", label: "CV Visualization", icon: LineChart },
  { id: "preprocess", label: "Preprocessing", icon: Sliders },
  { id: "train", label: "Model Training", icon: Cpu },
  { id: "eval", label: "Model Evaluation", icon: Activity },
  { id: "explain", label: "Explainability", icon: BarChart3 },
  { id: "history", label: "Experiment History", icon: History },
] as const;

export function Workbench() {
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState<boolean>(true);
  const [healthError, setHealthError] = useState<string | null>(null);

  const [dataset, setDataset] = useState<DatasetResponse | null>(null);
  const [runs, setRuns] = useState<ExperimentRunRecord[]>([]);
  const [activeRun, setActiveRun] = useState<ExperimentRunRecord | null>(null);

  const refreshHealth = useCallback(async () => {
    setHealthLoading(true);
    setHealthError(null);
    try {
      const h = await checkHealth();
      setHealth(h);
    } catch (err) {
      setHealth(null);
      setHealthError(
        err instanceof Error
          ? `${err.message} (pastikan FastAPI berjalan atau tunggu cold start HF Spaces)`
          : "Tidak dapat terhubung ke backend."
      );
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    checkHealth()
      .then((h) => {
        if (!active) return;
        setHealth(h);
        setHealthError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setHealth(null);
        setHealthError(
          err instanceof Error
            ? `${err.message} (pastikan FastAPI berjalan atau tunggu cold start HF Spaces)`
            : "Tidak dapat terhubung ke backend."
        );
      })
      .finally(() => {
        if (active) setHealthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function handleDatasetLoaded(ds: DatasetResponse) {
    setDataset(ds);
  }

  function handleExperimentComplete(record: ExperimentRunRecord) {
    setRuns((prev) => [record, ...prev]);
    setActiveRun(record);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f8fa] text-slate-900 lg:flex-row">
      <aside className="w-full shrink-0 border-b border-slate-200 bg-white lg:w-64 lg:border-b-0 lg:border-r">
        <div className="border-b border-slate-200 px-5 py-4">
          <div className="font-mono text-xs font-bold uppercase tracking-wider text-blue-700">
            NITRIT-CV-ML
          </div>
          <div className="mt-0.5 text-xs text-slate-600">
            RGO Voltammetry Workbench
          </div>
        </div>

        <nav className="flex gap-1 overflow-x-auto p-2 lg:flex-col lg:p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex shrink-0 items-center gap-2.5 rounded px-3 py-2 text-left text-xs font-medium transition ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden border-t border-slate-200 p-4 text-[11px] text-slate-500 lg:block">
          <div className="font-mono font-semibold text-slate-700">
            API Endpoint
          </div>
          <div className="mt-0.5 truncate font-mono">{API_BASE_URL}</div>
          <div className="mt-2 flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                health
                  ? "bg-emerald-500"
                  : healthLoading
                    ? "bg-amber-500"
                    : "bg-rose-500"
              }`}
            />
            <span className="font-mono">
              {health
                ? "Connected"
                : healthLoading
                  ? "Connecting..."
                  : "Disconnected"}
            </span>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <ProvenanceBanner dataset={dataset} />

        <main className="mx-auto w-full max-w-6xl flex-1 p-5 lg:p-7">
          {activeTab === "overview" && (
            <OverviewView
              health={health}
              healthLoading={healthLoading}
              healthError={healthError}
              onRefreshHealth={refreshHealth}
              dataset={dataset}
              onNavigate={setActiveTab}
            />
          )}
          {activeTab === "data" && (
            <DataExplorerView
              dataset={dataset}
              onDatasetLoaded={handleDatasetLoaded}
            />
          )}
          {activeTab === "cv" && <CVVisualizationView dataset={dataset} />}
          {activeTab === "preprocess" && <PreprocessingView dataset={dataset} />}
          {activeTab === "train" && (
            <ModelTrainingView
              dataset={dataset}
              onExperimentComplete={handleExperimentComplete}
              onGoToEvaluation={() => setActiveTab("eval")}
            />
          )}
          {activeTab === "eval" && <ModelEvaluationView activeRun={activeRun} />}
          {activeTab === "explain" && <ExplainabilityView dataset={dataset} />}
          {activeTab === "history" && (
            <ExperimentHistoryView
              runs={runs}
              onSelectRun={(run) => {
                setActiveRun(run);
                setActiveTab("eval");
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}

