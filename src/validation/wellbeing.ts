import { z } from "zod";
import { india } from "./reminders";
export const moodSchema = z.object({
  mood: z.number().int().min(1).max(5),
  note: z
    .string()
    .refine((v) => Array.from(v).length <= 280)
    .optional(),
});
export const journalSchema = z.object({
  body: z.string().refine((v) => !!v.trim() && Array.from(v).length <= 10000),
});
export type Mood = { entry_date: string; mood: number; note?: string | null };
export function fortnight(entries: Mood[], now = Date.now()) {
  const end = Date.parse(india(now).slice(0, 10));
  return Array.from({ length: 14 }, (_, i) => {
    const date = new Date(end - (13 - i) * 86400000).toISOString().slice(0, 10);
    return { date, entry: entries.find((x) => x.entry_date === date) };
  });
}
