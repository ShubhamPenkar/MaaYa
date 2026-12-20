"use server";

import { z } from "zod";
import { client } from "@/lib/supabase/server";
import { india, reminderSchema } from "@/validation/reminders";
export type Reminder = {
  id: string;
  title: string;
  due_at: string;
  completed_at: string | null;
  source?: string | null;
};
export type Command =
  | { op: "list" }
  | { op: "save"; id?: string; title: string; date: string; time: string }
  | { op: "done" | "undo" | "delete" | "undelete"; id: string };
export async function reminders(
  cmd: Command,
): Promise<{ rows?: Reminder[]; error?: string }> {
  const fail = { error: "failed" };
  try {
    const db = await client(true);
    if (!db) return fail;
    const user = (await db.auth.getUser()).data.user;
    if (!user) return fail;
    const table = db.from("reminders");
    const owner = user.id;
    const id = "id" in cmd ? cmd.id : undefined;
    if (id !== undefined && !z.uuid().safeParse(id).success) return fail;
    if (cmd.op === "list") {
      const { data, error } = await table
        .select("id,title,due_at,completed_at,source")
        .eq("user_id", owner)
        .is("deleted_at", null)
        .order("due_at");
      return error ? fail : { rows: data };
    }
    if ((cmd.op === "delete" || cmd.op === "undelete") && id) {
      const deleting = cmd.op === "delete";
      const q = table
        .update({ deleted_at: deleting ? new Date().toISOString() : null })
        .eq("user_id", owner)
        .eq("id", id);
      const { data, error } = await (
        deleting ? q.is("deleted_at", null) : q.not("deleted_at", "is", null)
      )
        .select("id,title,due_at,completed_at,source")
        .single();
      return error || !data ? fail : { rows: deleting ? [] : [data] };
    }
    if (cmd.op === "save") {
      let previous: string | undefined;
      if (id) {
        const { data, error } = await db
          .from("reminders")
          .select("due_at")
          .eq("user_id", owner)
          .eq("id", id)
          .is("deleted_at", null)
          .single();
        if (error || !data) return fail;
        previous = data.due_at;
      }
      const parsed = reminderSchema(
        Date.now(),
        previous ? india(Date.parse(previous)).slice(0, 10) : undefined,
      ).safeParse(cmd);
      if (!parsed.success)
        return { error: String(parsed.error.issues[0].path[0] || "failed") };
      const query = id
        ? table
            .update(
              previous &&
                india(Date.parse(previous)) === cmd.date + "T" + cmd.time
                ? { title: parsed.data.title }
                : parsed.data,
            )
            .eq("user_id", owner)
            .eq("id", id)
            .eq("due_at", previous!)
            .is("deleted_at", null)
        : table.insert({ ...parsed.data, user_id: owner });
      const { data, error } = await query.select().single();
      return error || !data ? fail : { rows: [data] };
    }
    if ((cmd.op === "done" || cmd.op === "undo") && id) {
      const { data, error } = await table
        .update({
          completed_at: cmd.op === "done" ? new Date().toISOString() : null,
        })
        .eq("id", id)
        .eq("user_id", owner)
        .is("deleted_at", null)
        .select()
        .single();
      return error || !data ? fail : { rows: [data] };
    }
    return fail;
  } catch {
    return fail;
  }
}
