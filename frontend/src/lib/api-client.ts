// ADR-FE-002: single typed FastAPI client. Components must not call fetch() directly.
import type { ApiError, RunPayload } from "./types";
import { useToastStore } from "./useToastStore";

const BASE_URL = process.env.NEXT_PUBLIC_ECORACE_API_URL ?? "http://localhost:8000";

export class EcoRaceApiError extends Error {
  code: string;
  details: unknown[];
  status: number;

  constructor(payload: ApiError, status: number) {
    super(payload.error.message);
    this.code = payload.error.code;
    this.details = payload.error.details;
    this.status = status;
  }
}

// No usable answer: offline, or the host's own error page while the API starts.
function unreachable(status: number): EcoRaceApiError {
  return new EcoRaceApiError({
    error: {
      code: "SERVER_UNREACHABLE",
      message: "We couldn't reach the EcoRace server. It may still be waking up. Check your connection and try again in a minute.",
      details: [],
    },
  }, status);
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  }).catch(() => { throw unreachable(0); });
  const body = (await res.json().catch(() => { throw unreachable(res.status); })) as T | ApiError;
  if (!res.ok) {
    if (body && typeof body === "object" && "error" in body) throw new EcoRaceApiError(body as ApiError, res.status);
    throw unreachable(res.status);
  }
  return body as T;
}

function notifyError(error: EcoRaceApiError) {
  if (error.status >= 500 || error.code === "SOLVER_OVERLOADED") {
    useToastStore.getState().add(error.message, "error", 8000);
  }
}

export const api = {
  baseUrl: BASE_URL,
  health: () => request<{ status: string; dataset_version: string }>("/api/v1/health"),
  createRun: (body: {
    race_count: number;
    circuit_ids: string[];
    season_year: number;
    max_consecutive?: number;
    summer_break_start?: number | null;
    summer_break_end?: number | null;
  }) =>
    request<RunPayload>("/api/v1/optimization/runs", {
      method: "POST", body: JSON.stringify(body),
    }).catch((e) => {
      if (e instanceof EcoRaceApiError) notifyError(e);
      throw e;
    }),
};
