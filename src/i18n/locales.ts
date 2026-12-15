import en from "./en.json";
import hi from "./hi.json";
import mr from "./mr.json";
// TODO-native-review: रिमाइंडर for reminders, distinct from childhood आठवणी.
export const messages = { en, hi, mr };
export const locales = ["en", "hi", "mr"] as const;
export type Locale = (typeof locales)[number];
export function isLocale(s: unknown): s is Locale {
  return locales.some((l) => l === s);
}
export function language(s: unknown): Locale {
  return isLocale(s) ? s : "en";
}
