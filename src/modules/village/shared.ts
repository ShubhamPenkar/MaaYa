import en from "./en.json";
import hi from "./hi.json";
import mr from "./mr.json";
import type { Locale } from "@/i18n/locales";
export const copy = { en, hi, mr };
export const relations = [
  "partner",
  "mother",
  "mil",
  "father",
  "sibling",
  "friend",
  "nanny",
  "other",
] as const;
export type Person = {
  id: string;
  alias: string;
  relationship: (typeof relations)[number];
  locale: Locale;
};
export type Grant = {
  id: string;
  caregiver_id: string;
  child_id: string;
  child_alias: string;
  deadline: string;
  expires_at: string | null;
  revoked_at: string | null;
  last_activity: string | null;
};
export type Care = {
  id: string;
  kind: "feed" | "sleep" | "nappy";
  side: "left" | "right" | "bottle" | null;
  started_at: string;
  ended_at: string | null;
  mine: boolean;
  by_owner?: boolean;
};
export type Task = {
  id: string;
  completed_at?: string | null;
  accepted_at?: string | null;
  public_title: string;
  due_at: string;
  status: "assigned" | "accepted" | "done";
};
export type Board = {
  alias: string;
  locale: Locale;
  events: Care[];
  tasks: Task[];
};
export function stamp(time: string, lang: Locale, date = false) {
  return new Intl.DateTimeFormat(lang + "-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    ...(date ? { day: "numeric", month: "short" } : {}),
  }).format(new Date(time));
}
export function describe(e: Care, lang: Locale) {
  const t = copy[lang];
  if (e.kind === "sleep") {
    const clock = new Intl.DateTimeFormat(lang + "-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
    const parts = (date: string) => clock.formatToParts(new Date(date));
    const start = parts(e.started_at);
    const render = (items: Intl.DateTimeFormatPart[]) =>
      items
        .map((p) => p.value)
        .join("")
        .trim()
        .replace(/\s+/g, " ")
        .toLowerCase();
    if (!e.ended_at) return t.sleeping.replace("{time}", render(start));
    const end = parts(e.ended_at);
    const period = (items: Intl.DateTimeFormatPart[]) =>
      items.find((p) => p.type === "dayPeriod")?.value;
    const from =
      period(start) === period(end)
        ? start.filter((p) => p.type !== "dayPeriod")
        : start;
    const mins = Math.max(
      0,
      Math.floor((Date.parse(e.ended_at) - Date.parse(e.started_at)) / 60000),
    );
    const number = new Intl.NumberFormat(lang + "-IN");
    const duration = [
      mins >= 60 && number.format(Math.floor(mins / 60)) + " " + t.hours,
      (mins % 60 !== 0 || mins === 0) &&
        number.format(mins % 60) + " " + t.minutes,
    ]
      .filter(Boolean)
      .join(" ");
    return (
      t.sleep + " · " + render(from) + "–" + render(end) + " (" + duration + ")"
    );
  }
  return [
    t[e.kind],
    e.side && t[e.side],
    stamp(e.started_at, lang),
    e.ended_at && stamp(e.ended_at, lang),
  ]
    .filter(Boolean)
    .join(" · ");
}
export function relativeTime(
  iso: string,
  lang: Locale,
  now = Date.now(),
  accepted = false,
) {
  const t = copy[lang],
    delta = Date.parse(iso) - now;
  const mins = Math.floor(Math.abs(delta) / 60000);
  if (!mins) return accepted ? t.just : t.now;
  const size = mins >= 1440 ? 1440 : mins >= 60 ? 60 : 1;
  const amount = Math.floor(mins / size);
  const unit =
    size === 1440
      ? t.day
      : size === 60
        ? lang === "hi" && amount === 1
          ? "घंटा"
          : t.hour
        : t.minute;
  const text = new Intl.NumberFormat(lang + "-IN").format(amount) + " " + unit;
  return (accepted ? t.since : delta >= 0 ? t.future : t.past).replace(
    "{time}",
    text,
  );
}
export function recentDone<T extends Task>(tasks: T[], now = Date.now()) {
  return tasks
    .filter(
      (task): task is T & { completed_at: string } =>
        task.status === "done" &&
        !!task.completed_at &&
        Date.parse(task.completed_at) > now - 86400000,
    )
    .sort((a, b) => Date.parse(b.completed_at) - Date.parse(a.completed_at));
}
