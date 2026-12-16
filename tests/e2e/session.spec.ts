import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { once } from "node:events";
test.skip(
  process.env.MAAYA_REUSE === "1",
  "Only exercise mocked OTP against the isolated test app",
);
test("mock OTP → check-in and journal CRUD → reminder and child CRUD → onboarding → mixed Today → edit → sign out → returning user", async ({
  page,
}) => {
  test.setTimeout(140000);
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
  let simulateFailure = true;
  const jwt = [
    "mock",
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
  try {
    async function login(path: string) {
      await page.goto(path);
      await page.getByLabel("Email", { exact: true }).fill(email);
      await page.getByRole("button", { name: "Send code" }).click();
      await expect(page.locator("main > [role=status]")).toContainText(
        "If that email can be used",
      );
      expect(sent).toBeTruthy();
      await page.locator("[name=token]").fill("123456");
      await page.locator("form button").click();
    }
    await login("/sign-up");
    await expect(
      page.getByRole("heading", { name: "Set up your profile" }),
    ).toBeVisible();
    await page.getByLabel("Name", { exact: true }).fill("Asha Rao");
    await page.getByLabel("Planning", { exact: true }).check();
    await page.getByLabel("Parent", { exact: true }).check();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL("/today");
    await expect(page.locator("main > [role=status]")).toContainText(
      "Profile saved",
    );
    await expect(page.getByRole("heading", { name: /Asha/ })).toBeVisible();
    await expect(page.locator(".sample")).toContainText("planning visit");
    await expect(page.locator(".sample")).toContainText(
      "Read a story together",
    );
    await expect(page.locator(".actions")).toHaveCount(0);
    await page.reload();
    await expect(page.getByText("Profile saved.")).not.toBeVisible();
    const records = page.locator(".records");
    const press = async (name: string) =>
      records.getByRole("button", { name, exact: true }).click();
    await records
      .getByRole("button", { name: "Add as reminder" })
      .first()
      .click();
    await expect(records.getByLabel("Title")).toHaveValue(/planning visit/);
    await press("Cancel");
    await press("Add your first reminder");
    await press("Save");
    await expect(records.getByLabel("Title")).toBeFocused();
    await records.getByLabel("Title").fill("Fictional garden walk");
    await records.locator("input[type=date]").fill("2099-01-15");
    await records.locator("input[type=time]").fill("10:30");
    await press("Save");
    await expect(records.getByRole("alert")).toContainText("try again");
    await press("Save");
    await expect(
      records.getByRole("group", { name: "Fictional garden walk" }),
    ).toBeVisible();
    await press("Mark done");
    await records.locator("summary").click();
    await press("Undo");
    await press("Edit");
    await records.getByLabel("Title").fill("Fictional garden picnic");
    await press("Save");
    await expect(records.getByText("Fictional garden picnic")).toBeVisible();
    await press("Delete");
    await expect(records.locator(".undo")).toBeVisible();
    expect(tables.reminders[0].deleted_at).toBeTruthy();
    const original = tables.reminders[0].id;
    await records.locator(".undo button").click();
    await expect(records.getByText("Fictional garden picnic")).toBeVisible();
    expect(tables.reminders[0]).toMatchObject({
      id: original,
      deleted_at: null,
    });
    await page.reload();
    await press("Delete");
    await expect(records.locator(".undo")).toBeVisible();
    await expect(records.locator(".undo")).toHaveCount(0);
    await expect(records.getByText("Fictional garden picnic")).toHaveCount(0);
    tables.reminders.push({
      id: crypto.randomUUID(),
      title: "Old walk",
      due_at: "2021-01-01T21:00:00Z",
      completed_at: null,
    });
    await page.reload();
    await press("Edit");
    await expect(records.locator("input[type=date]")).toHaveValue("2021-01-02");
    await records.getByLabel("Title").fill("Old picnic");
    await press("Save");
    await expect(records.getByText("Old picnic")).toBeVisible();
    expect(tables.reminders[1].due_at).toBe("2021-01-01T21:00:00Z");
    await press("Delete");
    await expect(records.locator(".undo")).toBeVisible();
    const response = await page.goto("/for-me");
    expect(response?.headers()["cache-control"]).toContain("no-store");
    await records.getByRole("radio", { name: "Very low" }).check();
    await expect(records.locator("aside a")).toHaveAttribute(
      "href",
      "tel:14416",
    );
    await records.locator("#note").fill("Fictional note");
    await press("Save check-in");
    await expect(records.getByText("Check-in saved")).toBeVisible();
    expect(tables.mood_entries).toHaveLength(1);
    expect(tables.mood_entries[0]).toMatchObject({
      mood: 1,
      note: "Fictional note",
    });
    await records.getByRole("radio", { name: "Good" }).check();
    await expect(records.locator("aside")).toHaveCount(0);
    await press("Update check-in");
    await expect(records.getByText("Check-in saved")).toBeVisible();
    expect(tables.mood_entries).toHaveLength(1);
    expect(tables.mood_entries[0].mood).toBe(4);
    await page.reload();
    await expect(records.getByRole("radio", { name: "Good" })).toBeChecked();
    await expect(records.locator(".strip li")).toHaveCount(14);
    await press("Write an entry");
    await press("Save");
    await expect(records.locator("#body")).toBeFocused();
    await records.locator("#body").fill("Fictional journal\nSecond line");
    await press("Save");
    await expect(records.locator(".journalRow")).toContainText(
      "Fictional journal",
    );
    await expect(records.locator(".journalRow")).not.toContainText(
      "Second line",
    );
    await page.reload();
    await records.locator(".journalRow").click();
    await expect(records.getByText(/Second line/)).toBeVisible();
    await press("Edit");
    await records.locator("#body").fill("Fictional revision");
    await press("Save");
    await expect(records.locator(".journalRow")).toContainText(
      "Fictional revision",
    );
    expect(tables.journals[0].updated_at).toBeTruthy();
    expect(
      await page.evaluate(async () => {
        if (JSON.stringify(localStorage).includes("Fictional")) return false;
        if ((await indexedDB.databases()).length) return false;
        for (const name of await caches.keys())
          for (const req of await (await caches.open(name)).keys())
            if (req.url.includes("/for-me")) return false;
        return true;
      }),
    ).toBe(true);
    await records.locator(".journalRow").click();
    await press("Delete");
    await press("Cancel");
    await press("Delete");
    await press("Yes, delete");
    await expect(records.getByText("Entry deleted")).toBeVisible();
    expect(tables.journals).toHaveLength(0);
    for (const [locale, title] of [
      ["hi", "मेरी डायरी"],
      ["mr", "माझी डायरी"],
    ]) {
      await page.goto("/" + locale + "/for-me");
      await expect(records.getByRole("heading", { name: title })).toBeVisible();
      await expect(records.getByRole("radio")).toHaveCount(5);
    }
    await page.goto("/my-little-one");
    await press("Add a child");
    await records.locator("#display_name").fill("Fictional Tara");
    await records.locator("#born_on").fill("2099-01-01");
    await press("Save");
    await expect(records.locator("#born_on")).toBeFocused();
    await records.locator("#born_on").fill("2021-03-01");
    await press("Save");
    await press("Edit");
    await records.locator("#display_name").fill("Fictional Ira");
    await records.locator("#born_on").fill("");
    await press("Save");
    await expect(records.getByText("Fictional Ira")).toBeVisible();
    await page.goto("/hi/my-little-one");
    await expect(records.getByText("बच्चा जोड़ें")).toBeVisible();
    await expect(records.getByText("Fictional Ira")).toBeVisible();
    await page.goto("/mr/my-little-one");
    await expect(records.getByText("मूल जोडा")).toBeVisible();
    await page.goto("/my-little-one");
    await press("Delete");
    await press("Cancel");
    await press("Delete");
    await press("Yes, delete");
    await expect(records.getByText("Fictional Ira")).toHaveCount(0);
    for (const [route, label] of [
      ["hi", "पहला रिमाइंडर"],
      ["mr", "पहिला रिमाइंडर"],
    ]) {
      await page.goto("/" + route + "/today");
      await expect(records.getByText(label, { exact: false })).toBeVisible();
    }
    await page.goto("/today");
    await expect(records.getByText("Add your first reminder")).toBeVisible();
    await page.locator("header summary").click();
    await page.getByRole("link", { name: "Edit profile" }).click();
    await expect(
      page.getByRole("button", { name: "Save changes" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Cancel" }).click();
    await expect(page).toHaveURL("/today");
    await page.locator("header summary").click();
    await page.getByRole("link", { name: "Edit profile" }).click();
    await page.locator("select").selectOption("mr");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page).toHaveURL("/mr/today");
    await expect(page.locator("main > [role=status]")).toContainText(
      "प्रोफाइल जतन",
    );
    await page.locator("header summary").click();
    await page.locator("header form button").click();
    await expect(page.locator(".actions")).toBeVisible();
    await expect(page).toHaveURL("/mr/today");
    await expect(page.locator("header summary")).toHaveCount(0);
    await login("/sign-in");
    await expect(page).toHaveURL("/mr/today");
    await expect(page.locator("header summary")).toHaveText("Asha");
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
