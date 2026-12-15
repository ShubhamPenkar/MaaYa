import { isLocale } from "./locales";
export const sections = [
  "today",
  "for-me",
  "my-little-one",
  "little-rewind",
  "my-village",
];
export function path(lang: string, i: number) {
  return (lang === "en" ? "" : "/" + lang) + "/" + sections[i];
}
export function route(parts: string[] = []) {
  const prefix = isLocale(parts[0]);
  const lang = prefix ? parts[0] : "en";
  const rest = parts.slice(prefix ? 1 : 0);
  return {
    lang: isLocale(lang) ? lang : ("en" as const),
    i: sections.indexOf(rest[0]),
    rest,
  };
}
