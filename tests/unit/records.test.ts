import { expect, it } from "vitest";
import { reminderSchema, india, group } from "../../src/validation/reminders";
import { childSchema, age } from "../../src/validation/children";
const now = Date.parse("2026-01-01T20:30:00Z");
const reminder = { title: "Walk", date: "2026-01-02", time: "00:45" };
it("validates India dates, times, trimmed length and allows earlier today", () => {
  expect(india(now)).toBe("2026-01-02T02:00");
  const schema = reminderSchema(now);
  expect(schema.parse(reminder).due_at).toBe("2026-01-02T00:45:00+05:30");
  for (const changes of [
    { title: " " },
    { title: "a".repeat(121) },
    { date: "2026-01-01" },
    { date: "2026-02-30" },
    { time: "24:00" },
    { time: "" },
  ])
    expect(schema.safeParse({ ...reminder, ...changes }).success).toBe(false);
  expect(
    schema.safeParse({ ...reminder, title: "a".repeat(120) }).success,
  ).toBe(true);
});
it("groups by Kolkata day and completion", () => {
  const row = {
    due_at: reminderSchema(now).parse(reminder).due_at,
    completed_at: null,
  };
  expect(group(row, now)).toBe("overdue");
  expect(group({ ...row, completed_at: "done" }, now)).toBe("done");
  expect(group({ ...row, due_at: "2026-01-02T18:29Z" }, now)).toBe("today");
  expect(group({ ...row, due_at: "2026-01-02T18:30Z" }, now)).toBe("upcoming");
});
it("allows absent birth dates and rejects future dates and blank names", () => {
  const c = childSchema("2026-02-28");
  const k = { display_name: "Fictional Tara" };
  expect(c.parse(k).born_on).toBeNull();
  expect(c.parse({ ...k, born_on: "" }).born_on).toBeNull();
  for (const born_on of ["2026-03-01", "2026-02-29"])
    expect(c.safeParse({ ...k, born_on }).success).toBe(false);
  expect(c.safeParse({ display_name: " " }).success).toBe(false);
});
it("formats calendar ages with month-end, leap-day and localized singulars", () => {
  expect(age("2024-08-31", "en", "2026-02-28")).toBe("1 year 6 months");
  expect(age("2024-02-29", "en", "2025-02-28")).toBe("1 year");
  expect(age("2025-03-30", "hi", "2025-04-30")).toContain("महीना");
  expect(age("2025-03-30", "mr", "2025-04-30")).toContain("महिना");
  expect(age(null, "en")).toBe("");
  expect(age("2026-01-01", "en", "2026-01-02")).toBe("Newborn");
});

it("allows only the original past day on edit", () => {
  const schema = reminderSchema(now, "2025-12-30");
  expect(schema.safeParse({ ...reminder, date: "2025-12-30" }).success).toBe(
    true,
  );
  expect(schema.safeParse({ ...reminder, date: "2025-12-31" }).success).toBe(
    false,
  );
});
