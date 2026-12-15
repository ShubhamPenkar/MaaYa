import { z } from "zod";
import { india } from "./reminders";
import { messages, type Locale } from "@/i18n/locales";
export function childSchema(today = india().slice(0, 10)) {
  return z.object({
    display_name: z.string().trim().min(1).max(120),
    born_on: z
      .union([
        z.literal(""),
        z.iso.date().refine((d) => d <= today && d >= "0001-01-01"),
      ])
      .nullish()
      .transform((v) => v || null),
  });
}
export function age(
  born: string | null,
  lang: Locale,
  today = india().slice(0, 10),
) {
  if (!born || born > today) return "";
  const [y, m, d] = today.split("-").map(Number);
  const [by, bm, bd] = born.split("-").map(Number);
  const total =
    (y - by) * 12 +
    m -
    bm -
    Number(d < Math.min(bd, new Date(Date.UTC(y, m, 0)).getUTCDate()));
  const years = Math.floor(total / 12),
    months = total % 12;
  const t = messages[lang];
  const fmt = new Intl.NumberFormat(lang + "-IN");
  return (
    [
      years ? fmt.format(years) + " " + (years === 1 ? t.year : t.years) : "",
      months
        ? fmt.format(months) + " " + (months === 1 ? t.month : t.months)
        : "",
    ]
      .filter(Boolean)
      .join(" ") || t.babyAge
  );
}
