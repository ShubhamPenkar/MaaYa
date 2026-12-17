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
  const tables: Record<string, Record<string, unknown>[]> = {
    reminders: [],
    children: [],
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
    if (req.headers.apikey !== "mock-publishable-key") return reply({}, 401);
    const url = new URL(req.url || "/", "http://localhost");
    let body = "";
    for await (const chunk of req) body += chunk;
    const input = body ? JSON.parse(body) : {};
    if (url.pathname === "/auth/v1/otp" && input.email === email) {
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
    const table = tables[url.pathname.split("/").pop() || ""];
    if (table) {
      const owner = url.searchParams.get("user_id") === "eq." + user.id;
      if (req.method === "POST") {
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
            ? table.filter((r) => !r.deleted_at)
            : table,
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
  return { server, tables, email, wasSent: () => sent };
}
