import { timingSafeEqual } from "node:crypto";
import postgres from "postgres";
import { enabled, send } from "@/modules/device/push";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(req: Request) {
  if (!enabled()) return new Response(null, { status: 404 });
  const secret = Buffer.from(process.env.PUSH_DISPATCH_SECRET!);
  const value = Buffer.from(req.headers.get("x-maaya-dispatch") ?? "");
  if (secret.length !== value.length || !timingSafeEqual(secret, value))
    return new Response(null, { status: 403 });
  try {
    const db = postgres(process.env.PUSH_DATABASE_URL!, {
      ssl: "verify-full",
      max: 1,
      prepare: false,
      connect_timeout: 8,
      onnotice: () => {},
    });
    const rows = await db<
      { category: string }[]
    >`select * from public.claim_push()`.finally(() => db.end({ timeout: 1 }));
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
  } catch {
    return new Response(null, { status: 503 });
  }
}
