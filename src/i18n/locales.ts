export const locales = ["en", "hi", "mr"] as const;
export function isLocale(value: unknown): value is (typeof locales)[number] {
  return locales.some((locale) => locale === value);
}
export const messages = {
  en: { status: "Project scaffold" },
  hi: { status: "परियोजना का ढाँचा" },
  mr: { status: "प्रकल्पाचा आराखडा" },
} satisfies Record<(typeof locales)[number], { status: string }>;
