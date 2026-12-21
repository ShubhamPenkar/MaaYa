"use server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { member, readMedia, samplesEnabled } from "./server";
import { cardPrompt, cardSchema } from "./gemini";
import { schedule } from "../vaccines/schedules/in-uip-2026";
import { match } from "./map";
export async function scan(file: File, demo: boolean) {
  try {
    const ctx = await member();
    if (
      !ctx ||
      !samplesEnabled() ||
      demo !== true ||
      file.type !== "image/jpeg" ||
      file.size > 900000 ||
      !file.size
    )
      return null;
    const { data, error } = await ctx.db.rpc("reserve_scan");
    if (error) return null;
    if (!data) return "limit" as const;
    const rows = await readMedia(file, cardPrompt, cardSchema, demo);
    return rows.map((row) => ({
      ...row,
      code: match(
        row,
        schedule.map((s) => s.code),
      ),
    }));
  } catch {
    return null;
  }
}
const selection = z.object({
  code: z.string().nullable(),
  label: z.string().trim().min(1).max(120).nullable(),
  given: z.iso.date(),
  previous: z.iso.date().nullable(),
});
export async function saveCard(
  child: string,
  input: z.input<typeof selection>[],
) {
  try {
    const ctx = await member();
    if (!ctx) return false;
    const selections = z
      .array(selection)
      .min(1)
      .max(40)
      .parse(input)
      .map((r) => {
        if (r.code === null && r.label)
          return { ...r, code: "custom-" + randomUUID() };
        if (r.label || !schedule.some((d) => d.code === r.code)) throw Error();
        return r;
      });
    if (new Set(selections.map((r) => r.code)).size !== selections.length)
      return false;
    const { data, error } = await ctx.db.rpc("save_card", {
      kid: z.uuid().parse(child),
      selections,
    });
    return !error && data === true;
  } catch {
    return false;
  }
}
