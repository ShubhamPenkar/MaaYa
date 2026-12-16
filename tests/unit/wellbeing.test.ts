import { it, expect } from "vitest";
import { age } from "../../src/validation/children";
import {
  moodSchema,
  journalSchema,
  fortnight,
} from "../../src/validation/wellbeing";
it("checks mood options and counts Unicode characters as PostgreSQL does", () => {
  for (const mood of [1, 2, 3, 4, 5])
    expect(moodSchema.safeParse({ mood }).success).toBe(true);
  for (const mood of [0, 1.5, 6, "2", null])
    expect(moodSchema.safeParse({ mood }).success).toBe(false);
  for (const n of [280, 281])
    expect(
      moodSchema.safeParse({ mood: 3, note: "🌷".repeat(n) }).success,
    ).toBe(n === 280);
});
it("requires journal text and preserves line breaks", () => {
  for (const body of ["", "  \n", "x".repeat(10001)])
    expect(journalSchema.safeParse({ body }).success).toBe(false);
  for (const body of ["a", "first\nsecond", "x".repeat(10000)])
    expect(journalSchema.parse({ body }).body).toBe(body);
});
it("rolls the strip at midnight IST across a year with missing days", () => {
  const time = Date.parse("2026-12-31T18:30Z");
  const entry = { entry_date: "2026-12-19", mood: 5 };
  const days = fortnight([entry], time);
  expect(days).toHaveLength(14);
  expect(days[0].entry).toEqual(entry);
  expect(days.slice(1).every((x) => !x.entry)).toBe(true);
  expect(days[13].date).toBe("2027-01-01");
  expect(fortnight([], time - 1)[13].date).toBe("2026-12-31");
});
it("uses newborn until the first calendar month", () => {
  expect(age("2024-01-31", "en", "2024-02-28")).toBe("Newborn");
  expect(age("2024-01-31", "en", "2024-02-29")).toBe("1 month");
  expect(age("2026-01-01", "hi", "2026-01-01")).toBe("नवजात");
  expect(age("2026-01-01", "mr", "2026-01-02")).toBe("नवजात बाळ");
});
