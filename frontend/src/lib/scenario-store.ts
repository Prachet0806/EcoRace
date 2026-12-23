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
  setCalendarSource: (s: CalendarSource) => void;
  setMaxConsecutive: (n: number) => void;
  setSummerBreak: (b: SummerBreak | null) => void;
  setOptimizing: () => void;
  setError: (code: string, message: string) => void;
  setDone: (result: RunPayload) => void;
}

// Every selected circuit hosts one race, so the selection sets the race count.
export function selectionError(selectedCount: number): string | null {
  const missing = MIN_RACES - selectedCount;
  const extra = selectedCount - MAX_RACES;
  if (missing > 0) return `Select ${missing} more circuit${missing === 1 ? "" : "s"}.`;
  if (extra > 0) return `Remove ${extra} circuit${extra === 1 ? "" : "s"}. The maximum is ${MAX_RACES}.`;
  return null;
}

export const useScenarioStore = create<ScenarioState>()(
  persist(
    (set) => ({
      selectedTrackIds: [],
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
        set({ ...scenario, status: "idle", errorCode: null, errorMessage: null }),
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
      setOptimizing: () => set({ status: "optimizing", errorCode: null, errorMessage: null }),
      setError: (code, message) => set({ status: "error", errorCode: code, errorMessage: message }),
      setDone: (result) => set({ status: "idle", immediateResult: result }),
    }),
    { name: "ecorace-scenario", partialize: (s) => ({ selectedTrackIds: s.selectedTrackIds, seasonYear: s.seasonYear, calendarSource: s.calendarSource, maxConsecutive: s.maxConsecutive, summerBreak: s.summerBreak }) as ScenarioState },
  ),
);
