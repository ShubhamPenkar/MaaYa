import { schedule, version, type Age } from "./schedules/in-uip-2026";
import type { Locale } from "@/i18n/locales";
export function at(birth: string, age: Age) {
  const date = new Date(birth + "T00:00:00Z");
  if ("months" in age) {
    const day = date.getUTCDate();
    date.setUTCMonth(date.getUTCMonth() + age.months, 1);
    const end = new Date(date);
    end.setUTCMonth(date.getUTCMonth() + 1, 0);
    date.setUTCDate(Math.min(day, end.getUTCDate()));
  } else
    date.setUTCDate(
      date.getUTCDate() + ("days" in age ? age.days : 7 * age.weeks),
    );
  return date.toISOString().slice(0, 10);
}
export type RecordRow = {
  item_code: string;
  schedule_version: string;
  completed_on: string | null;
  due_on: string | null;
  custom_label: string | null;
};
export type Dose = {
  code: string;
  title: string;
  date: string;
  state: "due" | "overdue" | "upcoming" | "done" | "ask";
  je: boolean;
  override: boolean;
};
export function tracker(
  birth: string,
  today: string,
  rows: RecordRow[],
  lang: Locale,
) {
  const doses = schedule.map((item): Dose => {
    const r = rows.find(
      (x) => x.schedule_version === version && x.item_code === item.code,
    );
    const date = r?.due_on ?? at(birth, item.due);
    const end =
      item.windowEnd && !r?.due_on
        ? at(birth, item.windowEnd)
        : at(date, { days: 1 });
    const limit = at(
      birth,
      item.code.startsWith("td-") ? { months: 204 } : item.maxAge,
    );
    const state = r?.completed_on
      ? "done"
      : today >= limit || date >= limit
        ? "ask"
        : today < date
          ? "upcoming"
          : today < end
            ? "due"
            : "overdue";
    return {
      code: item.code,
      title: item.name[lang] + " · " + item.doseLabel[lang],
      date: r?.completed_on ?? date,
      state,
      je: item.endemicOnly,
      override: !!r?.due_on,
    };
  });
  for (const r of rows)
    if (r.schedule_version === "custom" && r.custom_label && r.completed_on)
      doses.push({
        code: r.item_code,
        title: r.custom_label,
        date: r.completed_on,
        state: "done",
        je: false,
        override: false,
      });
  doses.sort((a, b) => a.date.localeCompare(b.date));
  // A district-only dose needs an explicit doctor date before auto-selection.
  const eligible = doses.filter((d) => !d.je || d.override);
  const next =
    eligible.find((d) => d.state === "due") ??
    eligible.find((d) => d.state === "upcoming") ??
    eligible.find((d) => d.state === "overdue");
  return { doses, next };
}
export const validGiven = (date: string, birth: string, today: string) =>
  date >= birth && date <= today;
