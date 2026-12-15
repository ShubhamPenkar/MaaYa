import { createClient } from "@supabase/supabase-js";
import { expect, it } from "vitest";
import { randomUUID } from "node:crypto";
it.skipIf(process.env.RUN_HOSTED_RLS !== "1")(
  "hosted JWT owner isolation",
  async () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const adminKey = process.env.SUPABASE_TEST_ADMIN_KEY;
    if (
      !url ||
      !key ||
      url !== process.env.SUPABASE_ALLOWED_ORIGIN ||
      !/^https:\/\/[a-z]{20}\.supabase\.co$/.test(url) ||
      !adminKey
    )
      throw Error(
        "No approved hosted test fixture credentials. No users created.",
      );
    const opts = {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    };
    const admin = createClient(url, adminKey, opts).auth.admin;
    const ids: string[] = [];
    async function fixture() {
      const email = "maaya-rls-" + randomUUID() + "@example.com";
      const password = randomUUID() + randomUUID();
      const created = await admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (!created.data.user) throw Error("Fixture creation failed");
      const id = created.data.user.id;
      ids.push(id);
      const db = createClient(url!, key!, opts);
      const login = await db.auth.signInWithPassword({ email, password });
      const jwt = login.data.session?.access_token;
      if (!jwt) throw Error("Missing user JWT");
      const { data } = await db.auth.getUser(jwt);
      expect(data.user?.id).toBe(id);
      const role = JSON.parse(
        Buffer.from(jwt.split(".")[1], "base64url").toString(),
      ).role;
      expect(role).toBe("authenticated");
      console.log("Fixture", ids.length, "Auth verified, JWT role =", role);
      return { db, id };
    }
    try {
      const A = await fixture(),
        B = await fixture();
      for (const [table, field] of [
        ["children", "display_name"],
        ["journals", "body"],
        ["reminders", "title"],
      ]) {
        const row = {
          [field]: "fixture",
          ...(table === "reminders"
            ? { due_at: new Date().toISOString() }
            : {}),
        };
        const own = await B.db
          .from(table)
          .insert(row)
          .select("id,user_id")
          .single();
        expect(own.data?.user_id).toBe(B.id);
        const id = own.data!.id;
        for (const result of [
          await A.db.from(table).select("id").eq("id", id),
          await A.db
            .from(table)
            .update({ [field]: "changed" })
            .eq("id", id)
            .select("id"),
          await A.db.from(table).delete().eq("id", id).select("id"),
        ]) {
          expect(result.error).toBeNull();
          expect(result.data).toEqual([]);
        }
        expect(
          (await A.db.from(table).insert({ ...row, user_id: B.id })).error
            ?.code,
        ).toBe("42501");
        expect(
          (await B.db.from(table).select("*").eq("id", id).single()).data?.[
            field
          ],
        ).toBe("fixture");
        console.log(
          table,
          "cross-user read/update/delete = 0; forged insert denied; owner row intact",
        );
      }
    } finally {
      const results = await Promise.allSettled(
        ids.map(async (id) => {
          const { error } = await admin.deleteUser(id);
          if (error) throw Error("cleanup failed");
        }),
      );
      if (results.some((r) => r.status === "rejected"))
        expect.fail("Check synthetic user cleanup in Auth");
      console.log("Synthetic users deleted:", ids.length);
    }
  },
  90000,
);
