import { it, expect } from "vitest";
import {
  at,
  tracker,
  validGiven,
  type RecordRow,
} from "../../src/modules/vaccines/tracker";
import {
  schedule,
  version,
} from "../../src/modules/vaccines/schedules/in-uip-2026";
const state = (code: string, today: string, rows: RecordRow[] = []) =>
  tracker("2024-01-31", today, rows, "en").doses.find((d) => d.code === code)
    ?.state;
it("covers unique vaccine codes, with only JE district-specific", () => {
  expect(new Set(schedule.map((d) => d.code)).size).toBe(27);
  expect(schedule.filter((d) => d.endemicOnly).map((d) => d.code)).toEqual([
    "je-1",
    "je-2",
  ]);
});
it("clamps end of month from original birthday, including leap years", () => {
  expect(at("2024-01-31", { months: 1 })).toBe("2024-02-29");
  expect(at("2023-01-31", { months: 1 })).toBe("2023-02-28");
  expect(at("2024-02-29", { months: 12 })).toBe("2025-02-28");
  expect(at("2024-01-31", { weeks: 6 })).toBe("2024-03-13");
});
it("uses target days, windows and maximum ages separately", () => {
  expect(state("opv-1", "2024-03-12")).toBe("upcoming");
  expect(state("opv-1", "2024-03-13")).toBe("due");
  expect(state("opv-1", "2024-03-14")).toBe("overdue");
  expect(state("opv-0", "2024-02-15")).toBe("ask");
  expect(state("hepB-birth", "2024-02-01")).toBe("ask");
  expect(state("mr-1", "2025-01-30")).toBe("due");
  expect(state("mr-1", "2025-01-31")).toBe("overdue");
  expect(state("ipv-3", "2025-01-31")).toBe("ask");
  expect(state("je-2", "2026-01-31")).toBe("ask");
  expect(state("td-y16", "2040-01-31")).toBe("due");
  expect(state("td-y16", "2041-01-31")).toBe("ask");
});
it("prioritises recorded history then maximum age over doctor dates", () => {
  const row = {
    item_code: "mr-1",
    schedule_version: version,
    due_on: "2025-02-01",
    completed_on: null,
    custom_label: null,
  };
  expect(state("mr-1", "2025-01-31", [row])).toBe("upcoming");
  expect(state("mr-1", "2029-02-01", [row])).toBe("ask");
  expect(
    state("mr-1", "2029-02-01", [{ ...row, completed_on: "2025-01-31" }]),
  ).toBe("done");
});
it("accepts only given dates from birth through today inclusive", () => {
  const ok = (d: string) => validGiven(d, "2024-02-29", "2024-03-02");
  expect(
    ["2024-02-28", "2024-02-29", "2024-03-02", "2024-03-03"].map(ok),
  ).toEqual([false, true, true, false]);
});
