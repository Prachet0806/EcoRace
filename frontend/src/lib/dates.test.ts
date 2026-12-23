import { expect, it } from "vitest";
import { weekendDates } from "./dates";

it("formats race weekends, including across a month end", () => {
  expect(weekendDates("2026-03-06", "2026-03-08")).toBe("6–8 Mar");
  expect(weekendDates("2026-10-30", "2026-11-01")).toBe("30 Oct – 1 Nov");
});
