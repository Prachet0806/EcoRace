import { afterEach, describe, expect, it, vi } from "vitest";
import { EcoRaceApiError, api } from "@/lib/api-client";

function mockFetchOnce(status: number, body: unknown) {
  const mock = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  });
  vi.stubGlobal("fetch", mock);
  return mock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("api-client contract", () => {
  it("POSTs runs with the frozen DTO shape", async () => {
    const mock = mockFetchOnce(200, { run_id: "run_x" });
    await api.createRun({ race_count: 20, circuit_ids: ["a"], season_year: 2026 });
    const [url, init] = mock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:8000/api/v1/optimization/runs");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ race_count: 20, circuit_ids: ["a"], season_year: 2026 });
  });

  it("maps the error envelope to EcoRaceApiError codes", async () => {
    mockFetchOnce(422, { error: { code: "INSUFFICIENT_CIRCUITS", message: "short", details: [] } });
    const err = await api.createRun({ race_count: 22, circuit_ids: ["a"], season_year: 2026 }).catch((e) => e);
    expect(err).toBeInstanceOf(EcoRaceApiError);
    expect((err as EcoRaceApiError).code).toBe("INSUFFICIENT_CIRCUITS");
  });

  it("explains an unreachable or still starting server in plain words", async () => {
    const body = { race_count: 20, circuit_ids: ["a"], season_year: 2026 };
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const offline = await api.createRun(body).catch((e) => e);
    // The host answers with an HTML page while the API starts.
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 502, json: () => Promise.reject(new SyntaxError("<")) }));
    const starting = await api.createRun(body).catch((e) => e);
    for (const err of [offline, starting]) {
      expect((err as EcoRaceApiError).code).toBe("SERVER_UNREACHABLE");
      expect((err as Error).message).toContain("waking up");
    }
  });

  it("reports a rate limit at once instead of waiting silently", async () => {
    const mock = mockFetchOnce(429, { error: { code: "RATE_LIMITED", message: "Request quota exceeded.", details: [] } });
    const err = await api.createRun({ race_count: 20, circuit_ids: ["a"], season_year: 2026 }).catch((e) => e);
    expect((err as EcoRaceApiError).code).toBe("RATE_LIMITED");
    expect(mock).toHaveBeenCalledTimes(1);
  });
});
