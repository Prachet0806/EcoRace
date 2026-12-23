"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { OptimizeStatus, RunPayload } from "./types";

// ADR-FE-003: single source of truth for the scenario draft.
// Available/selected track lists are DERIVED from canonical circuits +
// selectedTrackIds — never stored as parallel arrays.
export const SEASON_YEAR = 2026;
export const MIN_RACES = 20;
export const MAX_RACES = 24;
export const MIN_STREAK = 2;
export const MAX_STREAK_LIMIT = 4;
export const DEFAULT_STREAK_LIMIT = 3;
export const MAX_WEEK_INDEX = 39;

export type CalendarSource = "custom" | "official-2026-venues";

export interface SummerBreak {
  start: number;
  end: number;
}

interface ScenarioState {
  selectedTrackIds: string[];
  raceCount: number;
  seasonYear: number;
  calendarSource: CalendarSource;
  maxConsecutive: number;
  summerBreak: SummerBreak | null | undefined;
  status: OptimizeStatus;
  errorCode: string | null;
  errorMessage: string | null;
  // In-memory fallback for the immediate optimization result.
  // Guarantees results display even if sessionStorage fails, is blocked, or is full.
  immediateResult: RunPayload | null;
  toggle: (id: string) => void;
  clear: () => void;
  replaceSelection: (ids: string[]) => void;
  loadScenario: (s: Pick<ScenarioState, "selectedTrackIds" | "seasonYear" | "calendarSource" | "maxConsecutive" | "summerBreak">) => void;
  setRaceCount: (n: number) => void;
  setCalendarSource: (s: CalendarSource) => void;
  setMaxConsecutive: (n: number) => void;
  setSummerBreak: (b: SummerBreak | null) => void;
  setOptimizing: () => void;
  setError: (code: string, message: string) => void;
  setDone: (result: RunPayload) => void;
}

export function selectionError(selectedCount: number, raceCount: number): string | null {
  if (selectedCount < raceCount) return `Select ${raceCount - selectedCount} more track${raceCount - selectedCount === 1 ? "" : "s"} (${selectedCount}/${raceCount}).`;
  if (selectedCount > raceCount) return `Deselect ${selectedCount - raceCount} track${selectedCount - raceCount === 1 ? "" : "s"} (${selectedCount}/${raceCount}).`;
  return null;
}

export const useScenarioStore = create<ScenarioState>()(
  persist(
    (set) => ({
      selectedTrackIds: [],
      raceCount: 20,
      seasonYear: SEASON_YEAR,
      calendarSource: "custom" as CalendarSource,
      maxConsecutive: DEFAULT_STREAK_LIMIT,
      summerBreak: undefined as SummerBreak | null | undefined,
      status: "idle",
      errorCode: null,
      errorMessage: null,
      immediateResult: null,
      toggle: (id) =>
        set((s) => ({
          selectedTrackIds: s.selectedTrackIds.includes(id)
            ? s.selectedTrackIds.filter((t) => t !== id)
            : [...s.selectedTrackIds, id],
          status: "idle",
          errorCode: null,
          errorMessage: null,
        })),
      clear: () => set({ selectedTrackIds: [], status: "idle", errorCode: null, errorMessage: null }),
      replaceSelection: (ids) =>
        set({ selectedTrackIds: [...ids], status: "idle", errorCode: null, errorMessage: null }),
      loadScenario: (scenario) =>
        set({ ...scenario, raceCount: scenario.selectedTrackIds.length, status: "idle", errorCode: null, errorMessage: null }),
      setCalendarSource: (calendarSource) =>
        set({ calendarSource, status: "idle", errorCode: null, errorMessage: null }),
      setMaxConsecutive: (n) =>
        set({
          maxConsecutive: Math.min(MAX_STREAK_LIMIT, Math.max(MIN_STREAK, Math.round(n))),
          status: "idle",
          errorCode: null,
          errorMessage: null,
        }),
      setSummerBreak: (summerBreak) => {
        if (summerBreak && summerBreak.start > summerBreak.end) {
          summerBreak = { start: summerBreak.end, end: summerBreak.start };
        }
        return set({ summerBreak, status: "idle", errorCode: null, errorMessage: null });
      },
      setRaceCount: (n) =>
        set({ raceCount: Math.min(MAX_RACES, Math.max(MIN_RACES, n)), status: "idle", errorCode: null, errorMessage: null }),
      setOptimizing: () => set({ status: "optimizing", errorCode: null, errorMessage: null }),
      setError: (code, message) => set({ status: "error", errorCode: code, errorMessage: message }),
      setDone: (result) => set({ status: "idle", immediateResult: result }),
    }),
    { name: "ecorace-scenario", partialize: (s) => ({ selectedTrackIds: s.selectedTrackIds, raceCount: s.raceCount, seasonYear: s.seasonYear, calendarSource: s.calendarSource, maxConsecutive: s.maxConsecutive, summerBreak: s.summerBreak }) as ScenarioState },
  ),
);
