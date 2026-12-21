import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { enabled, send, subscription } from "@/modules/device/push";
export const runtime = "nodejs";
export const maxDuration = 60;
const batch = z
  .array(
    subscription
      .extend({ category: z.enum(["reminders", "vaccines", "tasks"]) })
      .strict(),
  )
  .max(50);
export async function POST(req: Request) {
  if (!enabled()) return new Response(null, { status: 404 });
  const secret = Buffer.from(process.env.PUSH_DISPATCH_SECRET!);
  const value = Buffer.from(req.headers.get("x-maaya-dispatch") ?? "");
  if (secret.length !== value.length || !timingSafeEqual(secret, value))
    return new Response(null, { status: 403 });
  const parsed = batch.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const rows = parsed.data;
  let failed = 0;
  for (let i = 0; i < rows.length; i += 10) {
    const results = await Promise.allSettled(
      rows.slice(i, i + 10).map((row) => send(row, row.category)),
    );
    failed += results.filter((r) => r.status === "rejected").length;
  }
  return Response.json(
    { claimed: rows.length, failed },
    { status: failed ? 502 : 200 },
  );
}
