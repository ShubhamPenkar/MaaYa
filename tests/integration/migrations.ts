import type { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
export async function migrate(db: PGlite) {
  for (const file of readdirSync("supabase/migrations")
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    if (file === "20261219000200_cleanup_schedule.sql") {
      const cron = await db.query(
        "select 1 from pg_available_extensions where name = 'pg_cron'",
      );
      if (!cron.rows.length) continue;
    }
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  }
}
