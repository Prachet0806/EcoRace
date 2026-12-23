import { describe, expect, it } from "vitest";
import { selectionError, useScenarioStore } from "@/lib/scenario-store";

describe("selectionError (20–24 circuits)", () => {
  it("accepts any count in range", () => {
    for (const count of [20, 22, 24]) expect(selectionError(count)).toBeNull();
    expect(selectionError(18)).toContain("2 more circuits");
    expect(selectionError(19)).toContain("1 more circuit.");
    expect(selectionError(26)).toContain("Remove 2 circuits");
  });
});

describe("scenario store (single source of truth)", () => {
  it("toggles and clears without parallel arrays", () => {
    const { toggle, clear } = useScenarioStore.getState();
    toggle("monza");
    toggle("spa");
    expect(useScenarioStore.getState().selectedTrackIds).toEqual(["monza", "spa"]);
    toggle("monza");
    expect(useScenarioStore.getState().selectedTrackIds).toEqual(["spa"]);
    clear();
    expect(useScenarioStore.getState().selectedTrackIds).toEqual([]);
  });

  it("replaces the selection and tracks the calendar source", () => {
    const s = useScenarioStore.getState();
    s.replaceSelection(["a", "b"]);
    expect(useScenarioStore.getState().selectedTrackIds).toEqual(["a", "b"]);
    s.setCalendarSource("official-2026-venues");
    expect(useScenarioStore.getState().calendarSource).toBe("official-2026-venues");
    s.setCalendarSource("custom");
    s.clear();
    expect(useScenarioStore.getState().selectedTrackIds).toEqual([]);
  });

  it("clamps the streak limit to 2–4", () => {
    const { setMaxConsecutive } = useScenarioStore.getState();
    setMaxConsecutive(99);
    expect(useScenarioStore.getState().maxConsecutive).toBe(4);
    setMaxConsecutive(0);
    expect(useScenarioStore.getState().maxConsecutive).toBe(2);
    setMaxConsecutive(2);
    expect(useScenarioStore.getState().maxConsecutive).toBe(2);
    setMaxConsecutive(3);
  });

  it("normalizes inverted summer breaks", () => {
    const s = useScenarioStore.getState();
    s.setSummerBreak({ start: 21, end: 19 });
    expect(useScenarioStore.getState().summerBreak).toEqual({ start: 19, end: 21 });
    s.setSummerBreak(null);
    expect(useScenarioStore.getState().summerBreak).toBeNull();
  });
});
