"use client";

import { AlertTriangle, Database, FlaskConical } from "lucide-react";
import type { DatasetResponse } from "@/lib/types";

interface ProvenanceBannerProps {
  dataset: DatasetResponse | null;
}

export function ProvenanceBanner({ dataset }: ProvenanceBannerProps) {
  if (!dataset) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-100/80 px-5 py-2.5 text-xs text-slate-700">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-slate-500" />
          <span className="font-mono font-semibold uppercase tracking-wide text-slate-800">
            Status Data: Menunggu Data BRIN
          </span>
          <span className="hidden text-slate-600 sm:inline">
            — Belum ada dataset aktif. Unggah CSV/TSV di memori atau buat dataset uji{" "}
            <span className="font-mono font-medium">SYNTHETIC / TEST ONLY</span>.
          </span>
        </div>
        <span className="rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-600">
          NO PERFORMANCE CLAIMS
        </span>
      </div>
    );
  }

  if (dataset.is_synthetic) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-300 bg-amber-50 px-5 py-2.5 text-xs text-amber-950">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
          <span className="font-mono font-semibold uppercase tracking-wide">
            SYNTHETIC / TEST ONLY
          </span>
          <span className="text-amber-900">
            — Data uji sintetis ({dataset.summary.n_curves} kurva,{" "}
            {dataset.summary.n_electrodes} elektroda). Dilarang digunakan untuk klaim
            akurasi model atau penetapan metode terbaik.
          </span>
        </div>
        <span className="rounded border border-amber-300 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-amber-800">
          TEST-ONLY MODE
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-200 bg-blue-50 px-5 py-2.5 text-xs text-blue-950">
      <div className="flex items-center gap-2">
        <FlaskConical className="h-4 w-4 shrink-0 text-blue-700" />
        <span className="font-mono font-semibold uppercase tracking-wide">
          {dataset.summary.data_origin}
        </span>
        <span className="text-blue-900">
          — Data eksperimen aktif di memori sesi ({dataset.summary.n_curves} kurva,{" "}
          {dataset.summary.n_electrodes} elektroda). Tidak disimpan ke disk atau repo.
        </span>
      </div>
      <span className="rounded border border-blue-300 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-blue-800">
        IN-MEMORY SESSION
      </span>
    </div>
  );
}

