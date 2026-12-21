"use server";
import { z } from "zod";
import { member, readMedia } from "../assist/server";
import { voicePrompt, voiceSchema } from "./voice";
const create = z.object({
  op: z.literal("log"),
  child: z.uuid(),
  key: z.uuid(),
  kind: z.enum(["feed", "nappy", "sleep"]),
  side: z.enum(["left", "right", "bottle"]).nullable(),
  at: z.iso.datetime(),
});
const request = z.discriminatedUnion("op", [
  create,
  z.object({
    op: z.enum(["stop", "undo"]),
    child: z.uuid(),
    id: z.uuid(),
    byKey: z.boolean().optional(),
    at: z.iso.datetime(),
  }),
]);
export type Entry = z.infer<typeof request>;
export async function record(owner: string, input: Entry) {
  try {
    const ctx = await member();
    if (!ctx || owner !== ctx.id) return "denied";
    const c = request.parse(input);
    const table = ctx.db.from("care_events");
    const now = Date.now();
    if (Date.parse(c.at) > now + 300000 || Date.parse(c.at) < now - 172800000)
      return "invalid";
    if (c.op === "log") {
      if ((c.kind === "feed") !== !!c.side) return "invalid";
      const { error } = await table.insert({
        child_id: c.child,
        kind: c.kind,
        side: c.side,
        started_at: c.at,
        idempotency_key: c.key,
      });
      if (error?.code === "23505") return "ok";
      return error ? "failed" : "ok";
    }
    const match = () =>
      ctx.db
        .from("care_events")
        .select("id,kind,started_at,logged_at,ended_at,voided_at,recorded_by")
        .eq("user_id", owner)
        .eq(c.byKey ? "idempotency_key" : "id", c.id)
        .eq("child_id", c.child)
        .single();
    const { data: r } = await match();
    if (!r) return "invalid";
    if (c.op === "undo") {
      if (
        r.recorded_by !== owner ||
        now - Date.parse(r.logged_at ?? r.started_at) > 900000
      )
        return "invalid";
      if (r.voided_at) return "ok";
    } else {
      if (
        r.kind !== "sleep" ||
        r.voided_at ||
        c.at < new Date(r.started_at).toISOString()
      )
        return "invalid";
      if (r.ended_at) return "ok";
    }
    let query = table
      .update(
        c.op === "undo"
          ? { voided_at: new Date(now).toISOString() }
          : { ended_at: c.at },
      )
      .eq("user_id", owner)
      .eq("child_id", c.child)
      .eq("id", r.id)
      .is("voided_at", null);
    if (c.op === "stop") query = query.is("ended_at", null);
    const { error } = await query.select("id").single();
    return error ? "failed" : "ok";
  } catch {
    return "failed";
  }
}
export async function hear(file: File, demo: boolean) {
  try {
    if (
      !(await member()) ||
      demo !== true ||
      !/^audio\/(webm|mp4|ogg|wav|mpeg|aac)(;|$)/.test(file.type)
    )
      return null;
    return await readMedia(file, voicePrompt, voiceSchema, demo);
  } catch {
    return null;
  }
}
