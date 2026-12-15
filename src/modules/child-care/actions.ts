"use server";
import { client } from "@/lib/supabase/server";
import { childSchema } from "@/validation/children";
import { z } from "zod";
export type Kid = { id: string; display_name: string; born_on: string | null };
export type Request =
  | { op: "list" }
  | { op: "save"; id?: string; display_name: string; born_on: string }
  | { op: "delete"; id: string; confirmed: true };
export async function children(
  cmd: Request,
): Promise<{ rows?: Kid[]; error?: string }> {
  const fail = { error: "failed" };
  try {
    const db = await client(true);
    if (!db) return fail;
    const user = (await db.auth.getUser()).data.user;
    if (!user) return fail;
    const table = db.from("children");
    const cols = "id,display_name,born_on";
    if (cmd.op === "list") {
      const { data, error } = await table
        .select(cols)
        .eq("user_id", user.id)
        .order("created_at");
      return error ? fail : { rows: data };
    }
    if (cmd.id !== undefined && !z.uuid().safeParse(cmd.id).success)
      return fail;
    if (cmd.op === "delete" && cmd.confirmed === true && cmd.id) {
      const { data, error } = await table
        .delete()
        .eq("user_id", user.id)
        .eq("id", cmd.id)
        .select("id")
        .single();
      return error || !data ? fail : { rows: [] };
    }
    if (cmd.op !== "save") return fail;
    const parsed = childSchema().safeParse(cmd);
    if (!parsed.success)
      return { error: String(parsed.error.issues[0].path[0] || "failed") };
    const query = cmd.id
      ? table.update(parsed.data).eq("user_id", user.id).eq("id", cmd.id)
      : table.insert({ ...parsed.data, user_id: user.id });
    const { data, error } = await query.select(cols).single();
    return error || !data ? fail : { rows: [data] };
  } catch {
    return fail;
  }
}
