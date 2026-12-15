import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
it("applies all policies and isolates two authenticated users in embedded PostgreSQL", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as 'select current_setting(''request.jwt.claim.sub'',true)::uuid';
grant usage on schema auth to authenticated;`);
    await db.exec(
      readFileSync("supabase/migrations/20261214000100_foundation.sql", "utf8"),
    );
    await db.exec(
      readFileSync(
        "supabase/migrations/20261215000100_profile_stages.sql",
        "utf8",
      ),
    );
    const r = await db.query(
      "select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' and relrowsecurity",
    );
    expect(r.rows).toHaveLength(10);
    await db.exec(
      readFileSync("supabase/tests/database/isolation.test.sql", "utf8").split(
        "-- pgTAP",
      )[0] + "rollback;",
    );
    await db.exec(
      `create or replace function auth.uid() returns uuid language sql stable as $$select (current_setting('request.jwt.claims',true)::jsonb->>'sub')::uuid$$;grant usage on schema auth to anon;`,
    );
    await expect(
      db.exec(readFileSync("supabase/tests/hosted_rls_check.sql", "utf8")),
    ).rejects.toThrow("PASS 32/32");
    expect((await db.query("select id from auth.users")).rows).toEqual([]);
  } finally {
    await db.close();
  }
}, 60000);
