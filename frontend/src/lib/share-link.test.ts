import { describe, expect, it } from "vitest";
import { useCircuits } from "@/features/circuits/useCircuits";
import { parseScenarioQuery, scenarioQuery, type SharedScenario } from "./share-link";

const known = useCircuits().circuits.map((c) => c.id);
const scenario: SharedScenario = {
  circuitIds: known.slice(0, 22),
  seasonYear: 2026,
  maxConsecutive: 2,
  summerBreak: { start: 22, end: 24 },
};

describe("scenario links", () => {
  it("restores the same scenario, including the circuit order", () => {
    const reversed = { ...scenario, circuitIds: [...scenario.circuitIds].reverse(), summerBreak: null };
    for (const s of [scenario, reversed]) expect(parseScenarioQuery(`?${scenarioQuery(s)}`, known)).toEqual(s);
  });

  it("ignores addresses without a scenario", () => {
    expect(parseScenarioQuery("?utm_source=x", known)).toBeNull();
  });

  it("rejects anything the builder could not have made", () => {
    const query = (over: Partial<SharedScenario>) => `?${scenarioQuery({ ...scenario, ...over })}`;
    const ids = scenario.circuitIds;
    for (const bad of [
      query({ circuitIds: ids.slice(0, 19) }),
      query({ circuitIds: [...ids.slice(0, 21), ids[0]] }),
      query({ circuitIds: [...ids.slice(0, 21), "nowhere"] }),
      query({ maxConsecutive: 9 }),
      query({ seasonYear: 2019 }),
      query({ summerBreak: { start: 24, end: 22 } }),
      query({ summerBreak: { start: 22, end: 40 } }),
      query({}).replace("22-24", "soon"),
      `?circuits=${ids.join(".")}`,
    ]) expect(parseScenarioQuery(bad, known), bad).toBe("invalid");
  });
});
