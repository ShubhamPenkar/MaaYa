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
  visit: string | null;
  planned: string;
  code: string;
  title: string;
  date: string;
  state: "unmarked" | "due" | "overdue" | "upcoming" | "done" | "ask";
  je: boolean;
  override: boolean;
};
export function tracker(
  birth: string,
  today: string,
  rows: RecordRow[],
  lang: Locale,
  started = birth,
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
          : date < started && date < today
            ? "unmarked"
            : today < end
              ? "due"
              : "overdue";
    return {
      visit: at(birth, item.due),
      planned: date,
      code: item.code,
      title: item.name[lang] + " · " + item.doseLabel[lang],
      date: r?.completed_on ?? date,
      state,
      je: item.endemicOnly,
      override: !!r?.due_on,
    };
  });
  for (const r of rows)
    if (r.schedule_version === "custom" && r.custom_label)
      doses.push({
        visit: null,
        planned: r.due_on ?? today,
        code: r.item_code,
        title: r.custom_label,
        date: r.completed_on ?? r.due_on ?? today,
        state: r.completed_on ? "done" : "unmarked",
        je: false,
        override: false,
      });

  const dates = [...new Set(schedule.map((item) => at(birth, item.due)))];
  const visits = dates.map((date, index) => {
    const items = doses.filter((d) => d.visit === date);
    const remaining = items
      .filter((d) => d.state !== "done")
      .sort((a, b) => a.date.localeCompare(b.date));
    const target = remaining.find(
      (d) => d.state !== "ask" && (!d.je || d.override),
    );
    const status: Dose["state"] | "partial" = !remaining.length
      ? "done"
      : remaining.length < items.length
        ? "partial"
        : (target?.state ?? "ask");
    return {
      date,
      index,
      items,
      target,
      status,
      when: target?.date ?? remaining[0]?.date ?? items[0].date,
    };
  });
  const next = visits
    .map((v) => v.target)
    .filter((d): d is Dose => !!d)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  return { doses, next, visits };
}
export type Visit = ReturnType<typeof tracker>["visits"][number];
export const canMarkAll = (visit: Pick<Visit, "when">, today: string) =>
  visit.when <= at(today, { days: 7 });
export const defaultGiven = (due: string, today: string) =>
  due < today ? due : today;
export const validGiven = (date: string, birth: string, today: string) =>
  date >= birth && date <= today;
