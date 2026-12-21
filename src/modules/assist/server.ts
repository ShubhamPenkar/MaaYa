import { client } from "@/lib/supabase/server";
import { generate } from "./gemini";
import type { z } from "zod";
function mock() {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_URL === "http://127.0.0.1:54321" &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY === "mock-publishable-key"
  );
}
export function samplesEnabled() {
  return (
    mock() ||
    (!!process.env.GEMINI_API_KEY &&
      (process.env.NODE_ENV === "development" ||
        process.env.MAAYA_SAMPLE_AI === "1"))
  );
}
export async function member() {
  const db = await client(true);
  if (!db) return null;
  const user = (await db.auth.getUser()).data.user;
  return user && !user.is_anonymous ? { db, id: user.id } : null;
}
export async function readMedia<T>(
  file: File,
  prompt: string,
  schema: z.ZodType<T>,
  demo: boolean,
) {
  if (!demo || file.size > 900000 || !file.size) throw Error();
  if (!samplesEnabled()) throw Error();
  if (mock())
    return schema.parse(
      await (
        await fetch("http://127.0.0.1:54321/mock/" + file.type.split("/")[0], {
          cache: "no-store",
        })
      ).json(),
    );
  return generate(prompt, schema, [
    {
      mimeType: file.type.split(";")[0],
      data: Buffer.from(await file.arrayBuffer()).toString("base64"),
    },
  ]);
}
