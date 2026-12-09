import type {
  DatasetResponse,
  HealthResponse,
  PermutationRequest,
  PermutationResponse,
  PreprocessPreviewRequest,
  PreprocessPreviewResponse,
  ShapRequest,
  ShapResponse,
  SyntheticDataRequest,
  TrainGroupCVRequest,
  TrainGroupCVResponse,
} from "./types";

const API_STORAGE_KEY = "nitrit-api-url";

export const DEFAULT_API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"
).replace(/\/+$/, "");

export function getApiBaseUrl(): string {
  if (typeof window === "undefined") {
    return DEFAULT_API_BASE_URL;
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get("api")?.trim().replace(/\/+$/, "");
    if (fromQuery) {
      window.localStorage.setItem(API_STORAGE_KEY, fromQuery);
      return fromQuery;
    }
    const saved = window.localStorage.getItem(API_STORAGE_KEY)?.trim().replace(/\/+$/, "");
    if (saved) {
      return saved;
    }
  } catch {
    // Ignore storage errors in private mode.
  }
  return DEFAULT_API_BASE_URL;
}

export function setApiBaseUrl(nextUrl: string | null): string {
  const cleaned = nextUrl?.trim().replace(/\/+$/, "") || "";
  if (typeof window !== "undefined") {
    try {
      if (cleaned) {
        window.localStorage.setItem(API_STORAGE_KEY, cleaned);
      } else {
        window.localStorage.removeItem(API_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors.
    }
  }
  return getApiBaseUrl();
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  const res = await fetch(url, init);
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = (await res.json()) as { detail?: string };
      if (body?.detail) {
        detail = body.detail;
      }
    } catch {
      // Ignore non-JSON error body
    }
    throw new Error(detail);
  }
  return (await res.json()) as T;
}

export function checkHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>("/health", { cache: "no-store" });
}

export function generateSyntheticDataset(
  payload: SyntheticDataRequest
): Promise<DatasetResponse> {
  return requestJson<DatasetResponse>("/data/synthetic", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function validateUploadedDataset(file: File): Promise<DatasetResponse> {
  const form = new FormData();
  form.append("file", file);
  return requestJson<DatasetResponse>("/data/validate", {
    method: "POST",
    body: form,
  });
}

export function previewPreprocessing(
  payload: PreprocessPreviewRequest
): Promise<PreprocessPreviewResponse> {
  return requestJson<PreprocessPreviewResponse>("/preprocess/preview", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function trainGroupCV(
  payload: TrainGroupCVRequest
): Promise<TrainGroupCVResponse> {
  return requestJson<TrainGroupCVResponse>("/train/group-cv", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function explainShap(payload: ShapRequest): Promise<ShapResponse> {
  return requestJson<ShapResponse>("/explain/shap", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function explainPermutation(
  payload: PermutationRequest
): Promise<PermutationResponse> {
  return requestJson<PermutationResponse>("/explain/permutation", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

