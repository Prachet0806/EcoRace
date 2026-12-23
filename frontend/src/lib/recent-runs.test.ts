import { beforeEach, describe, expect, it } from "vitest";
import { useCircuits } from "@/features/circuits/useCircuits";
import { firstAugustWeeks, seasonWeekends } from "@/features/builder/useSeasonWeekends";
import { official2026VenueIds } from "@/features/geography/official";
import { officialRun } from "./official-run";
import { clearRecentRuns, findSolvedRun, getRun, getStoredRun, isValidRunPayload, recentRunIds, saveRun } from "./recent-runs";
import { useScenarioStore } from "./scenario-store";
import type { RunPayload } from "./types";

// Mock sessionStorage in node environment with configurable failure hooks
const store: Record<string, string> = {};
let throwOnGet = false;
let throwOnSet = false;

const mockSessionStorage = {
  getItem: (key: string) => {
    if (throwOnGet) {
      throw new Error("SecurityError: Storage is disabled or blocked");
    }
    return store[key] ?? null;
  },
  setItem: (key: string, value: string) => {
    if (throwOnSet) {
      throw new Error("QuotaExceededError: DOM Exception 22");
    }
    store[key] = value;
  },
  removeItem: (key: string) => {
    delete store[key];
  },
  clear: () => {
    for (const key of Object.keys(store)) {
      delete store[key];
    }
  },
  get length() {
    return Object.keys(store).length;
  },
  key: (i: number) => Object.keys(store)[i] ?? null,
};
Object.defineProperty(globalThis, "sessionStorage", {
  value: mockSessionStorage,
  writable: true,
});

const mockRaces = Array.from({ length: 20 }, (_, index) => {
  const date = `2026-03-${String(index + 1).padStart(2, "0")}`;
  return {
    race_id: `race_${index + 1}`,
    weekend_id: date,
    friday: date,
    saturday: date,
    sunday: date,
    circuit_id: `circuit_${index + 1}`,
    circuit_name: `Circuit ${index + 1}`,
    latitude: 10 + index,
    longitude: 20 + index,
  };
});

const mockPayload: RunPayload = {
  run_id: "run_0123456789abcdef0123456789abcdef",
  status: "optimal",
  season_year: 2026,
  solver: {
    name: "highs",
    version: "1.5.0",
    runtime_ms: 120,
    seed: 42,
    status: "optimal",
    optimality_proven: true,
    origin: "ortools",
  },
  data_version: "2026.1",
  calendar: {
    races: mockRaces,
    breaks: ["break_1", "break_2", "break_3", "break_4"],
    weekend_count: 24,
    race_count: 20,
    break_count: 4,
    max_streak: 3,
  },
  segments: mockRaces.slice(1).map((race, index) => ({
    segment_id: `segment_${index + 1}`,
    from_race_id: mockRaces[index].race_id,
    to_race_id: race.race_id,
    from_circuit_id: mockRaces[index].circuit_id,
    to_circuit_id: race.circuit_id,
    distance_km: 1000 + index,
  })),
  metrics: {
    total_distance_km: 45000,
    baseline_distance_km: 50000,
    saving_km: 5000,
    baseline_status: "calculated",
  },
    constraints: [{ name: "weather", satisfied: true, violations: [] }],
};

describe("recent-runs and validation", () => {
  beforeEach(() => {
    throwOnGet = false;
    throwOnSet = false;
    sessionStorage.clear();
    useScenarioStore.setState({ immediateResult: null });
  });

  it("validates well-formed RunPayload", () => {
    expect(isValidRunPayload(mockPayload)).toBe(true);
  });

  it("rejects non-object or malformed run payload", () => {
    expect(isValidRunPayload(null)).toBe(false);
    expect(isValidRunPayload("string")).toBe(false);
    expect(isValidRunPayload({ run_id: "invalid_id" })).toBe(false);
    expect(isValidRunPayload({ ...mockPayload, calendar: null })).toBe(false);
    expect(isValidRunPayload({ ...mockPayload, metrics: {} })).toBe(false);
  });

  it("rejects incomplete fields used by the results UI", () => {
    expect(isValidRunPayload({ ...mockPayload, solver: undefined })).toBe(false);
    expect(isValidRunPayload({
      ...mockPayload,
      calendar: { ...mockPayload.calendar, breaks: undefined },
    })).toBe(false);
    expect(isValidRunPayload({
      ...mockPayload,
      metrics: { ...mockPayload.metrics, baseline_status: undefined },
    })).toBe(false);
    expect(isValidRunPayload({
      ...mockPayload,
      calendar: { ...mockPayload.calendar, races: [{ race_id: "incomplete" }] },
    })).toBe(false);
    expect(isValidRunPayload({ ...mockPayload, segments: [{ segment_id: "incomplete" }] })).toBe(false);
    expect(isValidRunPayload({
      ...mockPayload,
      constraints: [{ name: "weather", satisfied: true }],
    })).toBe(false);
  });

  it("rejects segments that reference missing or mismatched races", () => {
    const invalid = {
      ...mockPayload,
      segments: mockPayload.segments.map((segment, index) => index === 0
        ? { ...segment, to_race_id: "missing-race" }
        : segment),
    };
    expect(isValidRunPayload(invalid)).toBe(false);
  });

  it("stores and retrieves a valid run", () => {
    saveRun(mockPayload);
    expect(recentRunIds()).toContain(mockPayload.run_id);
    const retrieved = getRun(mockPayload.run_id);
    expect(retrieved).not.toBeNull();
    expect(retrieved?.run_id).toBe(mockPayload.run_id);
  });

  it("distinguishes missing vs corrupt JSON vs invalid schema", () => {
    expect(getStoredRun("run_0123456789abcdef0123456789abcdef")).toEqual({ status: "missing" });

    sessionStorage.setItem("ecorace:run:run_0123456789abcdef0123456789abcdef", "{ corrupt-json");
    const corruptJson = getStoredRun("run_0123456789abcdef0123456789abcdef");
    expect(corruptJson.status).toBe("corrupt");

    sessionStorage.setItem("ecorace:run:run_0123456789abcdef0123456789abcdef", JSON.stringify({ run_id: "run_0123456789abcdef0123456789abcdef" }));
    const invalidSchema = getStoredRun("run_0123456789abcdef0123456789abcdef");
    expect(invalidSchema.status).toBe("corrupt");
  });

  it("verifies parsed.run_id === runId to prevent returning mismatched stored runs", () => {
    const wrongPayload = {
      ...mockPayload,
      run_id: "run_fedcba9876543210fedcba9876543210",
    };
    // Store wrongPayload under mockPayload's key
    sessionStorage.setItem("ecorace:run:run_0123456789abcdef0123456789abcdef", JSON.stringify(wrongPayload));

    const result = getStoredRun("run_0123456789abcdef0123456789abcdef");
    expect(result.status).toBe("corrupt");
    if (result.status === "corrupt") {
      expect(result.reason).toContain("does not match");
    }
    expect(getRun("run_0123456789abcdef0123456789abcdef")).toBeNull();
  });

  it("handles storage disabled / throwing in getItem", () => {
    throwOnGet = true;
    const res = getStoredRun(mockPayload.run_id);
    expect(res.status).toBe("storage_unavailable");
    expect(getRun(mockPayload.run_id)).toBeNull();
  });

  it("handles quota exceeded during saveRun without throwing", () => {
    throwOnSet = true;
    expect(() => saveRun(mockPayload)).not.toThrow();
  });

  it("keeps result accessible through Zustand store after saveRun failure", () => {
    throwOnSet = true;
    // Simulate saveRun failure during optimization completion
    saveRun(mockPayload);
    useScenarioStore.getState().setDone(mockPayload);

    // In-memory immediate result survives storage failure
    const inMemory = useScenarioStore.getState().immediateResult;
    expect(inMemory).not.toBeNull();
    expect(inMemory?.run_id).toBe(mockPayload.run_id);
  });

  it("treats result as unavailable after a hard refresh when storage is blocked", () => {
    throwOnSet = true;
    saveRun(mockPayload);
    useScenarioStore.getState().setDone(mockPayload);

    // Simulate page reload / fresh tab with blocked storage
    // On hard refresh, in-memory Zustand immediateResult is reset to null
    useScenarioStore.setState({ immediateResult: null });
    throwOnGet = true; // storage remains blocked/disabled

    const stored = getStoredRun(mockPayload.run_id);
    expect(stored.status).toBe("storage_unavailable");
    expect(useScenarioStore.getState().immediateResult).toBeNull();
  });
});

describe("findSolvedRun", () => {
  beforeEach(() => {
    throwOnGet = false;
    throwOnSet = false;
    sessionStorage.clear();
  });

  const official = officialRun.provenance!.scenario;
  const custom = { ...official, circuit_ids: [...official.circuit_ids].reverse() };
  const saved = (over: Partial<RunPayload["solver"]>, data_version = officialRun.data_version): RunPayload => ({
    ...officialRun,
    run_id: "run_00000000000000000000000000000001",
    data_version,
    solver: { ...officialRun.solver, ...over },
    provenance: { ...officialRun.provenance!, scenario: custom },
  });

  it("ships a valid result for the default official scenario", () => {
    expect(isValidRunPayload(officialRun)).toBe(true);
    const august = firstAugustWeeks(seasonWeekends(2026))!;
    expect(findSolvedRun({
      race_count: 24,
      circuit_ids: official2026VenueIds(useCircuits().circuits),
      season_year: 2026,
      max_consecutive: 3,
      summer_break_start: august.start,
      summer_break_end: august.end,
    })).toBe(officialRun);
  });

  it("reuses a proven result only for exactly the same scenario", () => {
    expect(findSolvedRun(custom)).toBeNull();
    saveRun(saved({}));
    expect(findSolvedRun(custom)?.run_id).toBe("run_00000000000000000000000000000001");
    expect(findSolvedRun({ ...custom, max_consecutive: 4 })).toBeNull();
    expect(findSolvedRun({ ...custom, summer_break_start: null, summer_break_end: null })).toBeNull();
  });

  it("solves again when the saved result is unproven or uses other data", () => {
    saveRun(saved({ optimality_proven: false }));
    expect(findSolvedRun(custom)).toBeNull();
    saveRun(saved({}, "older-data"));
    expect(findSolvedRun(custom)).toBeNull();
  });
});
