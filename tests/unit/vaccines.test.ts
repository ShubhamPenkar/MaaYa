import { it, expect } from "vitest";
import {
  at,
  canMarkAll,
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
it("allows bulk completion through day seven across a month boundary", () => {
  expect(canMarkAll({ when: "2028-03-01" }, "2028-02-23")).toBe(true);
  expect(canMarkAll({ when: "2028-03-02" }, "2028-02-23")).toBe(false);
});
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
it("groups all scheduled doses by birth age and prioritizes incomplete history", () => {
  const view = tracker("2026-01-01", "2026-03-04", [], "en", "2026-03-04");
  expect(view.visits.map((v) => v.items.length)).toEqual([
    3, 5, 3, 5, 4, 4, 1, 1, 1,
  ]);
  expect(view.next?.code).toBe("bcg-birth");
  expect(view.visits[0].items.find((d) => d.code === "hepB-birth")?.state).toBe(
    "ask",
  );
  expect(view.visits[1].status).toBe("unmarked");
  expect(view.visits[2].status).toBe("upcoming");
});
it("distinguishes history from a missed target while tracking", () => {
  const state = (start: string) =>
    tracker("2026-01-01", "2026-03-04", [], "hi", start).visits[1].status;
  expect(state("2026-02-11")).toBe("overdue");
  expect(state("2026-02-13")).toBe("unmarked");
});
it("keeps doctor dates in the original visit and puts missing doses before future dates", () => {
  const visit = tracker("2026-01-01", "2026-03-04", [], "mr").visits;
  const rows = visit.slice(0, 2).flatMap((v) =>
    v.items.map((d) => ({
      schedule_version: version,
      item_code: d.code,
      completed_on: v.date,
      due_on: null,
      custom_label: null,
    })),
  );
  const full = tracker("2026-01-01", "2026-03-04", rows, "mr", "2026-03-04");
  expect(full.next?.code).toBe("opv-2");
  const partial = tracker(
    "2026-01-01",
    "2026-03-04",
    rows.slice(0, -1),
    "mr",
    "2026-03-04",
  );
  expect(partial.visits[1].status).toBe("partial");
  expect(partial.next?.code).toBe("pcv-1");
  const rescheduled = tracker(
    "2026-01-01",
    "2026-03-04",
    [
      ...rows.slice(0, -1),
      { ...rows[7], completed_on: null, due_on: "2026-04-02" },
    ],
    "mr",
  );
  expect(rescheduled.visits[1].when).toBe("2026-04-02");
  expect(rescheduled.next?.code).toBe("opv-2");
});
