"use server";
import { createHmac, randomBytes } from "node:crypto";
import { z } from "zod";
import { client } from "@/lib/supabase/server";
import { reminderSchema } from "@/validation/reminders";
export type Reminder = {
  id: string;
  title: string;
  due_at: string;
  completed_at: string | null;
};
export type Command =
  | { op: "list" }
  | { op: "save"; id?: string; title: string; date: string; time: string }
  | { op: "done" | "undo" | "delete"; id: string }
  | { op: "restore"; receipt: string };
const secret = randomBytes(32);
function sign(payload: string) {
  return createHmac("sha256", secret).update(payload).digest("hex");
}
export async function reminders(
  cmd: Command,
): Promise<{ rows?: Reminder[]; receipt?: string; error?: string }> {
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
        .select("id,title,due_at,completed_at")
        .eq("user_id", owner)
        .order("due_at");
      return error ? fail : { rows: data };
    }
    if (cmd.op === "delete" && id) {
      const { data, error } = await table
        .delete()
        .eq("user_id", owner)
        .eq("id", id)
        .select()
        .single();
      if (error || !data) return fail;
      const payload = Buffer.from(
        JSON.stringify({ row: data, until: Date.now() + 15000 }),
      ).toString("base64url");
      return { rows: [], receipt: payload + "." + sign(payload) };
    }
    if (cmd.op === "restore") {
      const [payload, mac] = cmd.receipt.split(".");
      if (sign(payload) !== mac) return fail;
      const { row, until } = JSON.parse(
        Buffer.from(payload, "base64url").toString(),
      );
      if (row.user_id !== owner || Date.now() > until) return fail;
      const { error, data } = await table.insert(row).select().single();
      return error || !data ? fail : { rows: [data] };
    }
    if (cmd.op === "save") {
      const parsed = reminderSchema().safeParse(cmd);
      if (!parsed.success)
        return { error: String(parsed.error.issues[0].path[0] || "failed") };
      const query = id
        ? table.update(parsed.data).eq("user_id", owner).eq("id", id)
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
        .select()
        .single();
      return error || !data ? fail : { rows: [data] };
    }
    return fail;
  } catch {
    return fail;
  }
}
