import type { DatasetResponse, ExperimentRunRecord } from "@/lib/types";

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(
  content: string,
  filename: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/**
 * Export dataset curves (long format matching upload schema) as CSV.
 */
export function exportDatasetCurvesCsv(
  curves: DatasetResponse["curves"],
  dataOrigin: string,
  isSynthetic: boolean
): void {
  const header = [
    "curve_id",
    "electrode_id",
    "batch_id",
    "potential_v",
    "current_a",
    "concentration_uM",
    "data_origin",
  ].join(",");

  const rows: string[] = [header];
  for (const c of curves) {
    const len = Math.min(c.potential_v.length, c.current_a.length);
    for (let i = 0; i < len; i++) {
      rows.push(
        [
          escapeCsvCell(c.curve_id),
          escapeCsvCell(c.electrode_id),
          escapeCsvCell(c.batch_id),
          c.potential_v[i],
          c.current_a[i],
          c.concentration_uM,
          escapeCsvCell(dataOrigin),
        ].join(",")
      );
    }
  }

  const tag = isSynthetic ? "synthetic" : dataOrigin.toLowerCase();
  triggerDownload(
    rows.join("\n"),
    `nitrit-dataset-${tag}.csv`,
    "text/csv;charset=utf-8;"
  );
}

/**
 * Export out-of-fold residuals of an experiment run as CSV.
 */
export function exportResidualsCsv(run: ExperimentRunRecord): void {
  const header = [
    "curve_id",
    "group",
    "fold",
    "y_true_uM",
    "y_pred_uM",
    "residual_uM",
  ].join(",");

  const rows = [
    header,
    ...run.residuals.map((r) =>
      [
        escapeCsvCell(r.curve_id),
        escapeCsvCell(r.group),
        r.fold,
        r.y_true,
        r.y_pred,
        r.residual,
      ].join(",")
    ),
  ];

  triggerDownload(
    rows.join("\n"),
    `nitrit-residuals-${run.model_name}-${run.run_id}.csv`,
    "text/csv;charset=utf-8;"
  );
}

/**
 * Export full experiment run record (metrics, CI, residuals) as JSON.
 */
export function exportRunJson(run: ExperimentRunRecord): void {
  triggerDownload(
    JSON.stringify(run, null, 2),
    `nitrit-run-${run.model_name}-${run.run_id}.json`,
    "application/json;charset=utf-8;"
  );
}

/**
 * Export session experiment history table as CSV.
 */
export function exportHistoryCsv(runs: ExperimentRunRecord[]): void {
  const header = [
    "run_id",
    "timestamp",
    "model_name",
    "strategy",
    "n_folds",
    "n_features",
    "rmse_uM",
    "mae_uM",
    "r2",
    "nrmse",
    "is_synthetic",
    "data_origin",
  ].join(",");

  const rows = [
    header,
    ...runs.map((r) =>
      [
        escapeCsvCell(r.run_id),
        escapeCsvCell(r.timestamp),
        escapeCsvCell(r.model_name),
        escapeCsvCell(r.resolved_outer_strategy),
        r.n_folds,
        r.n_features,
        r.metrics.rmse,
        r.metrics.mae,
        r.metrics.r2,
        r.metrics.nrmse,
        r.is_synthetic,
        escapeCsvCell(r.data_origin),
      ].join(",")
    ),
  ];

  triggerDownload(
    rows.join("\n"),
    `nitrit-history-${runs.length}runs.csv`,
    "text/csv;charset=utf-8;"
  );
}

