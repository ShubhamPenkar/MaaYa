"use server";
import { randomBytes, createHash } from "node:crypto";
import { client } from "@/lib/supabase/server";
import { viewer } from "@/lib/supabase/viewer";
import { z } from "zod";
import {
  relations,
  type Person,
  type Grant,
  type Care,
  type Task,
} from "./shared";
import { locales } from "@/i18n/locales";
async function owner() {
  const member = await viewer();
  if (!member || member.user.is_anonymous) return null;
  const db = await client(true);
  return db ? { db, id: member.user.id } : null;
}
export async function household(mode: "village" | "today" | "log") {
  try {
    const ctx = await owner();
    if (!ctx) return null;
    const { db, id } = ctx;
    const [people, links, kids, tasks, events, open] = await Promise.all([
      db
        .from("caregivers")
        .select("id,alias,relationship,locale")
        .eq("user_id", id)
        .returns<Person[]>(),
      db
        .from("caregiver_invites")
        .select(
          "id,caregiver_id,child_id,child_alias,deadline,expires_at,revoked_at,last_activity",
        )
        .eq("user_id", id)
        .order("created_at", { ascending: false })
        .returns<Grant[]>(),
      mode !== "log"
        ? db
            .from("children")
            .select("id,display_name")
            .eq("user_id", id)
            .returns<{ id: string; display_name: string }[]>()
        : null,
      db
        .from("task_assignments")
        .select(
          "id,invite_id,reminder_id,status,due_at,public_title,accepted_at,completed_at",
        )
        .eq("user_id", id)
        .neq("status", "cancelled")
        .returns<(Task & { invite_id: string; reminder_id: string })[]>(),
      mode !== "village"
        ? db
            .from("care_events")
            .select(
              "id,invite_id,child_id,started_at,ended_at,kind,side,logged_at,recorded_by",
            )
            .eq("user_id", id)
            .is("voided_at", null)
            .gte("started_at", new Date(Date.now() - 172800000).toISOString())
            .order("started_at", { ascending: false })
            .returns<
              (Care & {
                recorded_by: string;
                logged_at: string | null;
                invite_id: string;
                child_id: string;
              })[]
            >()
        : null,
      mode === "village"
        ? db
            .from("reminders")
            .select("id,title,due_at")
            .or("source.is.null,source.neq.vaccination")
            .eq("user_id", id)
            .is("completed_at", null)
            .is("deleted_at", null)
            .order("due_at")
            .returns<{ id: string; title: string; due_at: string }[]>()
        : null,
    ]);
    if ([people, links, kids, tasks, events, open].some((r) => r?.error))
      return null;
    return {
      owner: id,
      open: open?.data ?? [],
      people: people.data ?? [],
      links: links.data ?? [],
      kids: kids?.data ?? [],
      tasks: tasks?.data ?? [],
      events: events?.data ?? [],
    };
  } catch {
    return null;
  }
}
const command = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("create"),
    child: z.uuid(),
    contact: z.uuid().nullable(),
    alias: z.string().trim().min(1).max(60),
    relation: z.enum(relations),
    lang: z.enum(locales),
  }),
  z.object({ op: z.literal("revoke"), link: z.uuid() }),
  z.object({
    op: z.literal("assign"),
    reminder: z.uuid(),
    link: z.uuid(),
    title: z.string().trim().min(1).max(120),
    due: z.iso.datetime(),
  }),
  z.object({ op: z.literal("cancel"), reminder: z.uuid() }),
]);
export async function change(input: z.input<typeof command>) {
  try {
    const ctx = await owner();
    if (!ctx) return null;
    const { db } = ctx,
      c = command.parse(input);
    if (c.op === "create") {
      const token = c.lang + "." + randomBytes(32).toString("base64url");
      const { data, error } = await db.rpc("village_invite", {
        contact: c.contact,
        child: c.child,
        nickname: c.alias,
        relation: c.relation,
        language_code: c.lang,
        token_hash: createHash("sha256").update(token).digest("hex"),
      });
      return data && !error ? token : null;
    }
    if (c.op === "assign") {
      const { data } = await db
        .from("reminders")
        .select("source")
        .eq("user_id", ctx.id)
        .eq("id", c.reminder)
        .single();
      if (!data || data.source === "vaccination") return null;
    }
    const r =
      c.op === "revoke"
        ? await db.rpc("village_revoke", { link: c.link })
        : await db.rpc("village_assign", {
            reminder: c.reminder,
            link: c.op === "assign" ? c.link : null,
            title_value: c.op === "assign" ? c.title : null,
            due: c.op === "assign" ? c.due : null,
          });
    return r.data === true && !r.error ? "ok" : null;
  } catch {
    return null;
  }
}
