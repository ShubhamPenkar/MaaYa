"use server";
import { z } from "zod";
import { client } from "@/lib/supabase/server";
import {
  fortnight,
  journalSchema,
  moodSchema,
  type Mood,
} from "@/validation/wellbeing";
export type Journal = { id: string; body: string; created_at: string };
export type Request =
  | { op: "load"; offset?: number }
  | { op: "mood"; date: string; mood: number; note: string }
  | { op: "write"; id?: string; body: string }
  | { op: "delete"; id: string };
type Result = {
  now: number;
  moods?: Mood[];
  entries?: Journal[];
  more?: boolean;
};
// Never include request data, PostgREST details, tokens or user identifiers.
function unavailable(step: string, error?: { code?: string } | null) {
  const code = error?.code;
  console.error(
    "For Me request failed",
    step,
    code && /^(?:[A-Z0-9]{5}|PGRST\d{3})$/.test(code) ? code : "unavailable",
  );
  return null;
}
const fields = "id,body,created_at";
export async function wellbeing(cmd: Request): Promise<Result | null> {
  try {
    const db = await client(true);
    if (!db) return unavailable("configuration");
    const owner = (await db.auth.getUser()).data.user?.id;
    if (!owner) return unavailable("session");
    const now = Date.now();
    const days = fortnight([], now);
    const today = days[13].date;
    const journals = db.from("journals");
    if (cmd.op === "load") {
      const offset = cmd.offset ?? 0;
      if (!z.number().int().nonnegative().safeParse(offset).success)
        return null;
      const list = await journals
        .select(fields)
        .eq("user_id", owner)
        .order("created_at", { ascending: false })
        .order("id")
        .range(offset, offset + 20);
      if (list.error) return unavailable("list", list.error);
      const page = {
        now,
        entries: list.data.slice(0, 20),
        more: list.data.length > 20,
      };
      if (offset) return page;
      const moods = await db
        .from("mood_entries")
        .select("entry_date,mood,note")
        .eq("user_id", owner)
        .gte("entry_date", days[0].date)
        .lte("entry_date", today);
      return moods.error
        ? unavailable("history", moods.error)
        : { ...page, moods: moods.data };
    }
    if (cmd.op === "mood") {
      const parsed = moodSchema.safeParse(cmd);
      if (!parsed.success || cmd.date !== today) return null;
      const row = await db
        .from("mood_entries")
        .upsert(
          {
            user_id: owner,
            entry_date: today,
            mood: parsed.data.mood,
            note: parsed.data.note || null,
          },
          { onConflict: "user_id,entry_date" },
        )
        .select("entry_date,mood,note")
        .single();
      return row.error || !row.data
        ? unavailable("mutation", row.error)
        : { now, moods: [row.data] };
    }
    if (cmd.id !== undefined && !z.uuid().safeParse(cmd.id).success)
      return null;
    if (cmd.op === "delete" && cmd.id) {
      const row = await journals
        .delete()
        .eq("user_id", owner)
        .eq("id", cmd.id)
        .select("id")
        .single();
      return row.error || !row.data
        ? unavailable("mutation", row.error)
        : { now };
    }
    if (cmd.op !== "write") return null;
    const parsed = journalSchema.safeParse(cmd);
    if (!parsed.success) return null;
    const q = cmd.id
      ? journals
          .update({ ...parsed.data, updated_at: new Date(now).toISOString() })
          .eq("user_id", owner)
          .eq("id", cmd.id)
      : journals.insert({ user_id: owner, ...parsed.data });
    const row = await q.select(fields).single();
    return row.error || !row.data
      ? unavailable("mutation", row.error)
      : { now, entries: [row.data] };
  } catch {
    return unavailable("connection");
  }
}
