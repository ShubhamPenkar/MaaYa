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
    await db.exec(
      readFileSync(
        "supabase/migrations/20261216000100_journal_mood.sql",
        "utf8",
      ),
    );
    await db.exec(`begin;
    insert into auth.users values ('00000000-0000-4000-8000-000000000003');
    set local role authenticated;
    set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000003';
    insert into mood_entries(mood) values(2);
    do $$begin
      insert into mood_entries(mood) values(3);
      raise exception 'Duplicate mood accepted';
    exception when unique_violation then null; end$$;
    insert into mood_entries(mood) values(4) on conflict(user_id,entry_date) do update set mood=excluded.mood;`);
    expect((await db.query("select mood from mood_entries")).rows).toEqual([
      { mood: 4 },
    ]);
    await db.exec("rollback");
    const r = await db.query(
      "select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' and relrowsecurity",
    );
    expect(r.rows).toHaveLength(11);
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
    ).rejects.toThrow("PASS 40/40");
    expect((await db.query("select id from auth.users")).rows).toEqual([]);
  } finally {
    await db.close();
  }
}, 60000);
