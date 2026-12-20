"use server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { client } from "@/lib/supabase/server";
import { locales } from "@/i18n/locales";
import { india } from "@/validation/reminders";
import { at, canMarkAll, tracker, validGiven, type RecordRow } from "./tracker";
import { schedule, version } from "./schedules/in-uip-2026";
import { copy } from "./copy";

const code = z
  .string()
  .refine(
    (c) =>
      schedule.some((i) => i.code === c) || /^custom-[0-9a-f-]{36}$/.test(c),
  );
const command = z.discriminatedUnion("op", [
  z.object({ op: z.literal("list") }),
  z.object({ op: z.literal("catchup"), visits: z.array(z.iso.date()).max(9) }),
  z.object({ op: z.literal("all"), visit: z.iso.date(), date: z.iso.date() }),
  z.object({ op: z.enum(["clear", "untick"]), code }),
  z.object({ op: z.literal("remind") }),
  z.object({
    op: z.literal("custom"),
    label: z.string().trim().min(1).max(120),
    date: z.iso.date(),
  }),
  z.object({
    op: z.enum(["given", "override"]),
    code,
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

    if (
      "date" in cmd &&
      (cmd.date < birth ||
        (cmd.op !== "override" && !validGiven(cmd.date, birth, today)))
    )
      return null;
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
        .select("id,paused_at,anchor_date,template_version")
        .eq("user_id", user_id)
        .eq("child_id", child_id)
        .eq("kind", "vaccination")
        .throwOnError(),
    ]);

    const plan = plans.data[0];
    const planId = plan?.id ?? randomUUID();
    // Legacy plans used the birthday as anchor. Only visit-based plans have a
    // reliable tracking date. Never infer overdue history from the birthday.
    const template = version + ":visits";
    const anchor =
      plan?.template_version === template ? plan.anchor_date : null;
    const started = anchor ?? today;
    const offer =
      !anchor &&
      !records.data.length &&
      today > at(birth, { weeks: 2 }) &&
      cmd.op === "list";
    const rows = records.data;
    const table = db.from("vaccination_records");
    const conflict = { onConflict: "child_id,schedule_version,item_code" };
    if (cmd.op === "custom") {
      const row = {
        ...base,
        schedule_version: "custom",
        item_code: "custom-" + randomUUID(),
        custom_label: cmd.label,
        completed_on: cmd.date,
        due_on: null,
      };
      await table.insert(row).throwOnError();
      rows.push(row);
    } else if (cmd.op === "catchup" || cmd.op === "all") {
      const selected = cmd.op === "all" ? [cmd.visit] : cmd.visits;
      const visits = tracker(birth, today, rows, lang, started).visits.filter(
        (v) => selected.includes(v.date),
      );
      if (
        visits.length !== selected.length ||
        (cmd.op === "all" && !canMarkAll(visits[0], today)) ||
        (cmd.op === "catchup" && visits.some((v) => v.date >= today))
      )
        return null;
      // A single statement records missing doses without replacing a known date.
      const updates = visits.flatMap((v) =>
        v.items
          .filter((d) => d.state !== "done")
          .map((d) => ({
            ...base,
            schedule_version: version,
            item_code: d.code,
            completed_on: cmd.op === "all" ? cmd.date : v.date,
          })),
      );
      if (updates.length) {
        await table.upsert(updates, conflict).throwOnError();
        for (const u of updates) {
          const existing = rows.find(
            (r) =>
              r.item_code === u.item_code && r.schedule_version === version,
          );
          if (existing) existing.completed_on = u.completed_on;
          else rows.push({ ...u, due_on: null, custom_label: null });
        }
      }
    } else if ("code" in cmd) {
      const custom = cmd.code.startsWith("custom-");
      const schedule_version = custom ? "custom" : version;
      const existing = rows.find(
        (r) =>
          r.item_code === cmd.code && r.schedule_version === schedule_version,
      );
      if (custom && !existing) return null;
      const update: Partial<Pick<RecordRow, "completed_on" | "due_on">> =
        cmd.op === "given"
          ? { completed_on: cmd.date }
          : cmd.op === "override"
            ? { due_on: cmd.date }
            : cmd.op === "untick"
              ? { completed_on: null }
              : { completed_on: null, due_on: null };
      const row = {
        ...base,
        schedule_version,
        item_code: cmd.code,
        custom_label: existing?.custom_label ?? null,
        ...update,
      };
      await table.upsert(row, conflict).throwOnError();
      if (existing) Object.assign(existing, update);
      else rows.push({ completed_on: null, due_on: null, ...row });
    }
    const enable = cmd.op === "remind";
    if (!anchor && (offer || rows.length || cmd.op !== "list" || plan)) {
      await db
        .from("care_plans")
        .upsert(
          {
            ...base,
            id: planId,
            kind: "vaccination",
            template_version: template,
            anchor_date: started,
          },
          { onConflict: "id", ignoreDuplicates: !plan },
        )
        .throwOnError();
    }
    const { visits, next, doses } = tracker(birth, today, rows, lang, started);
    const view = { visits, next, custom: doses.filter((d) => !d.visit), offer };
    if (enable && !next) return null;
    if (enable || plan) {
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
