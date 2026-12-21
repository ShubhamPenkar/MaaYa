"use server";
import { z } from "zod";
import { member } from "../assist/server";
import { subscription, send, enabled } from "./push";
const preferences = z.object({
  reminders: z.boolean(),
  vaccines: z.boolean(),
  tasks: z.boolean(),
});
export type Preferences = z.infer<typeof preferences>;
export async function manage(
  op: "load" | "save" | "delete" | "test",
  raw: unknown,
  options?: Preferences,
) {
  try {
    const ctx = await member();
    if (!ctx) return null;
    const row = subscription.parse(raw);
    const table = ctx.db.from("push_subscriptions");
    if (op === "delete") {
      await table
        .delete()
        .eq("user_id", ctx.id)
        .eq("endpoint", row.endpoint)
        .throwOnError();
      return { active: false };
    }
    if (!enabled()) return null;
    if (op === "save") {
      const opts = preferences.parse(options);
      await table
        .upsert({ ...row, ...opts }, { onConflict: "endpoint" })
        .throwOnError();
      return { active: true, opts };
    }
    const { data } = await table
      .select("reminders,vaccines,tasks")
      .eq("user_id", ctx.id)
      .eq("endpoint", row.endpoint)
      .eq("auth_key", row.auth_key)
      .eq("p256dh", row.p256dh)
      .maybeSingle()
      .throwOnError();
    if (op === "test" && data) await send(row, "test");
    return data
      ? { active: true, opts: preferences.parse(data) }
      : { active: false };
  } catch {
    return null;
  }
}
