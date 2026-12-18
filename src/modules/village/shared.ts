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
};
export type Task = {
  id: string;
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
  return [
    t[e.kind],
    e.side && t[e.side],
    stamp(e.started_at, lang),
    e.ended_at && stamp(e.ended_at, lang),
  ]
    .filter(Boolean)
    .join(" · ");
}
