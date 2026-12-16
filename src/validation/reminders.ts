import { z } from "zod";
export function india(now = Date.now()) {
  return new Date(now + 330 * 60000).toISOString().slice(0, 16);
}
export function reminderSchema(now = Date.now(), existingDate?: string) {
  return z
    .object({
      title: z.string().trim().min(1).max(120),
      date: z.iso
        .date()
        .refine((d) => d === existingDate || d >= india(now).slice(0, 10)),
      time: z.iso.time({ precision: -1 }),
    })
    .transform(({ title, date, time }) => ({
      title,
      due_at: date + "T" + time + ":00+05:30",
    }));
}
export function group(
  r: { due_at: string; completed_at: string | null },
  now: number,
) {
  if (r.completed_at) return "done";
  const due = Date.parse(r.due_at);
  return due < now
    ? "overdue"
    : india(due).slice(0, 10) === india(now).slice(0, 10)
      ? "today"
      : "upcoming";
}
