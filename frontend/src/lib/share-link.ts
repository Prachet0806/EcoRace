import { MAX_RACES, MAX_STREAK_LIMIT, MAX_WEEK_INDEX, MIN_RACES, MIN_STREAK, SEASON_YEAR, type SummerBreak } from "./scenario-store";
import { useToastStore } from "./useToastStore";

// A link carries the scenario, never the result: opening it fills the builder.
export interface SharedScenario {
  circuitIds: string[];
  seasonYear: number;
  maxConsecutive: number;
  summerBreak: SummerBreak | null;
}

export function scenarioQuery({ circuitIds, seasonYear, maxConsecutive, summerBreak }: SharedScenario): string {
  return new URLSearchParams({
    circuits: circuitIds.join("."),
    season: String(seasonYear),
    streak: String(maxConsecutive),
    break: summerBreak ? `${summerBreak.start}-${summerBreak.end}` : "none",
  }).toString();
}

/** Returns null when the address holds no scenario. Links are untrusted input. */
export function parseScenarioQuery(search: string, knownIds: string[]): SharedScenario | "invalid" | null {
  const params = new URLSearchParams(search);
  const circuits = params.get("circuits");
  if (circuits === null) return null;

  const circuitIds = circuits.split(".");
  const maxConsecutive = Number(params.get("streak"));
  const breakText = params.get("break") ?? "";
  const range = /^(\d{1,2})-(\d{1,2})$/.exec(breakText);
  const summerBreak = range ? { start: Number(range[1]), end: Number(range[2]) } : null;
  const valid = circuitIds.length >= MIN_RACES && circuitIds.length <= MAX_RACES
    && new Set(circuitIds).size === circuitIds.length
    && circuitIds.every((id) => knownIds.includes(id))
    && params.get("season") === String(SEASON_YEAR)
    && Number.isInteger(maxConsecutive) && maxConsecutive >= MIN_STREAK && maxConsecutive <= MAX_STREAK_LIMIT
    && (summerBreak ? summerBreak.start <= summerBreak.end && summerBreak.end <= MAX_WEEK_INDEX : breakText === "none");
  return valid ? { circuitIds, seasonYear: SEASON_YEAR, maxConsecutive, summerBreak } : "invalid";
}

export async function copyScenarioLink(scenario: SharedScenario): Promise<void> {
  const link = `${window.location.origin}/?${scenarioQuery(scenario)}`;
  try {
    await navigator.clipboard.writeText(link);
    useToastStore.getState().add("Link copied. It opens this scenario in the builder.", "success");
  } catch {
    // No clipboard access, for example over plain HTTP on a LAN address.
    window.prompt("Copy this link:", link);
  }
}
