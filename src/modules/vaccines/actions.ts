"use server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { client } from "@/lib/supabase/server";
import { locales } from "@/i18n/locales";
import { india } from "@/validation/reminders";
import { tracker, validGiven, type RecordRow } from "./tracker";
import { schedule, version } from "./schedules/in-uip-2026";
import { copy } from "./copy";

const command = z.discriminatedUnion("op", [
  z.object({ op: z.literal("list") }),
  z.object({ op: z.literal("remind") }),
  z.object({
    op: z.literal("custom"),
    label: z.string().trim().min(1).max(120),
    date: z.iso.date(),
  }),
  z.object({
    op: z.enum(["given", "override"]),
    code: z.string().refine((code) => schedule.some((i) => i.code === code)),
    date: z.iso.date(),
  }),
]);
export type Command = z.input<typeof command>;
export async function vaccines(child: string, locale: string, input: Command) {
  try {
    const lang = z.enum(locales).parse(locale);
    const cmd = command.parse(input);
    const child_id = z.uuid().parse(child);
    const db = await client(true);
    if (!db) return null;
    const user = (await db.auth.getUser()).data.user;
    if (!user || user.is_anonymous) return null;
    const user_id = user.id;
    const { data: kid } = await db
      .from("children")
      .select("born_on,display_name")
      .eq("user_id", user_id)
      .eq("id", child_id)
      .single();
    const birth = kid?.born_on;
    if (!birth) return null;
    const today = india().slice(0, 10);
    const base = { user_id, child_id };
    if ("date" in cmd) {
      if (
        cmd.date < birth ||
        (cmd.op !== "override" && !validGiven(cmd.date, birth, today))
      )
        return null;
      const table = db.from("vaccination_records");
      if (cmd.op === "custom") {
        await table
          .insert({
            ...base,
            schedule_version: "custom",
            item_code: "custom-" + randomUUID(),
            custom_label: cmd.label,
            completed_on: cmd.date,
          })
          .throwOnError();
      } else {
        await table
          .upsert(
            {
              ...base,
              schedule_version: version,
              item_code: cmd.code,
              ...(cmd.op === "given"
                ? { completed_on: cmd.date }
                : { due_on: cmd.date }),
            },
            { onConflict: "child_id,schedule_version,item_code" },
          )
          .throwOnError();
      }
    }
    const [records, plans] = await Promise.all([
      db
        .from("vaccination_records")
        .select("schedule_version,item_code,due_on,completed_on,custom_label")
        .eq("user_id", user_id)
        .eq("child_id", child_id)
        .returns<RecordRow[]>()
        .throwOnError(),
      db
        .from("care_plans")
        .select("id,paused_at")
        .eq("user_id", user_id)
        .eq("child_id", child_id)
        .eq("kind", "vaccination")
        .throwOnError(),
    ]);
    const view = tracker(birth, today, records.data, lang);
    const next = view.next;
    const plan = plans.data[0];
    const enable = cmd.op === "remind";
    if (enable && !next) return null;
    // Deterministic IDs keep simultaneous opt-ins on the same plan and reminder.
    const planId = plan?.id ?? child_id;
    if (enable || plan) {
      if (enable && !plan)
        await db
          .from("care_plans")
          .upsert(
            {
              ...base,
              id: planId,
              kind: "vaccination",
              template_version: version,
              anchor_date: birth,
            },
            { onConflict: "id", ignoreDuplicates: true },
          )
          .throwOnError();
      const { data } = await db
        .from("reminders")
        .select("id,template_key,completed_at,deleted_at,due_at")
        .eq("user_id", user_id)
        .eq("care_plan_id", planId)
        .eq("source", "vaccination")
        .throwOnError();
      const current = data[0];
      const active = !!current && !current.deleted_at && !plan?.paused_at;
      if (enable || active) {
        if (!next) {
          if (current && !current.completed_at)
            await db
              .from("reminders")
              .update({ completed_at: new Date().toISOString() })
              .eq("user_id", user_id)
              .eq("id", current.id)
              .throwOnError();
        } else {
          const due_at = next.date + "T09:00:00+05:30";
          const move =
            current?.template_key !== next.code ||
            Date.parse(current.due_at) !== Date.parse(due_at);
          if (enable || move) {
            await db
              .from("reminders")
              .upsert(
                {
                  id: current?.id ?? planId,
                  user_id,
                  source: "vaccination",
                  care_plan_id: planId,
                  template_key: next.code,
                  title: (
                    copy[lang].title +
                    " · " +
                    next.title +
                    " · " +
                    kid.display_name
                  ).slice(0, 120),
                  due_at,
                  completed_at: null,
                  deleted_at: null,
                },
                { onConflict: "id" },
              )
              .throwOnError();
          }
          return {
            ...view,
            today,
            reminding: enable || move || !current?.completed_at,
          };
        }
      }
    }
    return { ...view, today, reminding: false };
  } catch {
    return null;
  }
}
