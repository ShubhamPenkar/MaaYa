import { createServer } from "node:http";
import { once } from "node:events";
export async function mockSession(simulateFailure = true) {
  const email = "review@example.invalid";
  const user = {
    id: "c120be9a-98da-4497-a7cd-31269c69d00f",
    email,
    role: "authenticated",
    aud: "authenticated",
    app_metadata: { provider: "email" },
    user_metadata: {},
    created_at: new Date().toISOString(),
  };
  let profile: Record<string, unknown> | null = null;
  let sent = false;
  const proofs: { otp?: string; verify?: string } = {};
  const tables: Record<string, Record<string, unknown>[]> = {
    reminders: [],
    care_plans: [],
    vaccination_records: [],
    children: [],
    caregivers: [],
    caregiver_invites: [],
    task_assignments: [],
    care_events: [],
    mood_entries: [],
    journals: [],
  };

  const jwt = [
    Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
      "base64url",
    ),
    Buffer.from(
      JSON.stringify({
        sub: user.id,
        role: user.role,
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    ).toString("base64url"),
    "mock",
  ].join(".");
  const server = createServer(async (req, res) => {
    res.setHeader("Content-Type", "application/json");
    const reply = (value: unknown, status = 200) => {
      res.statusCode = status;
      res.end(JSON.stringify(value));
    };
    if (req.url === "/mock/audio")
      return reply({
        kind: "feed",
        side: "left",
        minutes_ago: 20,
        transcript: "twenty minutes ago left feed",
        confidence: 0.94,
      });
    if (req.url === "/mock/image")
      return reply([
        {
          raw_text: "BCG",
          vaccine_guess: "BCG",
          dose_guess: "birth",
          date_given: "2025-01-10",
          confidence: 0.99,
        },
        {
          raw_text: "OPV 1",
          vaccine_guess: "OPV",
          dose_guess: "1",
          date_given: "2025-03-11",
          confidence: 0.67,
        },
        {
          raw_text: "Sample X",
          vaccine_guess: "Sample X",
          dose_guess: "",
          date_given: "2025-01-11",
          confidence: 0.9,
        },
      ]);
    if (req.headers.apikey !== "mock-publishable-key") return reply({}, 401);
    const url = new URL(req.url || "/", "http://localhost");
    let body = "";
    for await (const chunk of req) body += chunk;
    const input = body ? JSON.parse(body) : {};
    if (url.pathname === "/auth/v1/verify")
      proofs.verify = input.gotrue_meta_security?.captcha_token;
    if (url.pathname === "/auth/v1/otp" && input.email === email) {
      proofs.otp = input.gotrue_meta_security?.captcha_token;
      if (proofs.otp === "rejected")
        return reply(
          {
            code: "captcha_failed",
            msg: "Invalid CAPTCHA",
            error_code: "captcha_failed",
          },
          400,
        );
      sent = true;
      return reply({});
    }
    if (
      url.pathname === "/auth/v1/verify" &&
      sent &&
      input.token === "123456" &&
      input.email === email &&
      input.type === "email"
    )
      return reply({
        access_token: jwt,
        refresh_token: "mock-only",
        token_type: "bearer",
        expires_in: 3600,
        user,
      });
    if (req.headers.authorization !== "Bearer " + jwt) return reply({}, 401);
    if (url.pathname === "/auth/v1/user") return reply(user);
    if (url.pathname === "/auth/v1/logout") return reply({}, 204);
    const rpc = url.pathname.split("/").pop();
    if (rpc === "reserve_scan") return reply(true);
    if (rpc === "save_card") {
      for (const s of input.selections)
        tables.vaccination_records.push({
          item_code: s.code,
          completed_on: s.given,
          child_id: input.kid,
          schedule_version: s.label ? "custom" : "in-uip-2026",
          custom_label: s.label,
        });
      return reply(true);
    }
    if (rpc === "village_invite") {
      const id = crypto.randomUUID(),
        caregiver_id = input.contact || crypto.randomUUID();
      if (!input.contact)
        tables.caregivers.push({
          id: caregiver_id,
          alias: input.nickname,
          relationship: input.relation,
          locale: input.language_code,
        });
      for (const g of tables.caregiver_invites)
        if (g.caregiver_id === caregiver_id)
          g.revoked_at = new Date().toISOString();
      tables.caregiver_invites.unshift({
        id,
        caregiver_id,
        child_id: input.child,
        child_alias: tables.children[0]?.display_name,
        digest: input.token_hash,
        deadline: new Date(Date.now() + 86400000).toISOString(),
      });
      return reply(id);
    }
    if (rpc === "village_revoke") {
      const g = tables.caregiver_invites.find((r) => r.id === input.link);
      if (g) g.revoked_at = new Date().toISOString();
      return reply(!!g);
    }
    if (rpc === "village_assign") {
      tables.task_assignments = tables.task_assignments.filter(
        (a) => a.reminder_id !== input.reminder,
      );
      if (input.link)
        tables.task_assignments.push({
          id: crypto.randomUUID(),
          reminder_id: input.reminder,
          invite_id: input.link,
          public_title: input.title_value,
          due_at: input.due,
          status: "assigned",
        });
      return reply(true);
    }
    const table = tables[url.pathname.split("/").pop() || ""];
    if (table) {
      const owner = url.searchParams.get("user_id") === "eq." + user.id;
      if (req.method === "POST") {
        if (Array.isArray(input) && table === tables.vaccination_records) {
          if (input.some((row) => row.user_id !== user.id))
            return reply({}, 403);
          for (const row of input) {
            const old = table.find(
              (r) =>
                r.child_id === row.child_id &&
                r.item_code === row.item_code &&
                r.schedule_version === row.schedule_version,
            );
            if (old) Object.assign(old, row);
            else table.push({ ...row, id: crypto.randomUUID() });
          }
          return reply(null, 201);
        }
        if (table === tables.care_events) {
          if (table.some((r) => r.idempotency_key === input.idempotency_key))
            return reply({ code: "23505" }, 409);
          Object.assign(input, {
            recorded_by: user.id,
            user_id: user.id,
            logged_at: new Date().toISOString(),
          });
        }
        if (input.user_id !== user.id) return reply({}, 403);
        if (simulateFailure) {
          simulateFailure = false;
          return reply({ message: "offline" }, 400);
        }
        if (table === tables.mood_entries) {
          if (
            url.searchParams.get("on_conflict") !== "user_id,entry_date" ||
            !req.headers.prefer?.includes("resolution=merge-duplicates")
          )
            return reply({}, 409);
          const old = table.find((row) => row.entry_date === input.entry_date);
          if (old) return reply(Object.assign(old, input));
        }
        const keys = url.searchParams.get("on_conflict")?.split(",");
        if (keys) {
          const match = table.find((row) =>
            keys.every((k) => row[k] === input[k]),
          );
          if (match) return reply(Object.assign(match, input));
        }
        const item = {
          created_at: new Date().toISOString(),
          id: crypto.randomUUID(),
          completed_at: null,
          ...input,
        };
        table.push(item);
        return reply(item, 201);
      }
      if (!owner) return reply({}, 403);
      if (req.method === "GET" && !url.searchParams.has("id"))
        return reply(
          url.searchParams.get("deleted_at") === "is.null"
            ? table.filter(
                (r) =>
                  !r.deleted_at &&
                  (!url.searchParams.has("or") || r.source !== "vaccination") &&
                  (url.searchParams.get("completed_at") !== "is.null" ||
                    !r.completed_at),
              )
            : table
                .filter((row) => !row.voided_at)
                .filter((row) =>
                  ["child_id", "kind", "source", "care_plan_id"].every(
                    (k) =>
                      !url.searchParams.has(k) ||
                      url.searchParams.get(k) === "eq." + row[k],
                  ),
                ),
        );
      const idx = table.findIndex(
        (r) => "eq." + r.id === url.searchParams.get("id"),
      );
      if (idx < 0) return reply({}, 404);
      if (req.method === "GET") return reply(table[idx]);
      if (req.method === "PATCH") {
        Object.assign(table[idx], input);
        return reply(table[idx]);
      }
      if (req.method === "DELETE") return reply(table.splice(idx, 1)[0]);
    }
    if (url.pathname === "/rest/v1/profiles") {
      if (req.method === "POST" && input.user_id === user.id) {
        profile = input;
        return reply(null, 201);
      }
      if (
        req.method === "GET" &&
        url.searchParams.get("user_id") === "eq." + user.id
      )
        return reply(profile ? [profile] : []);
    }
    return reply({}, 404);
  });
  server.listen(54321, "127.0.0.1");
  await once(server, "listening");
  return { server, tables, email, proofs, wasSent: () => sent };
}
