import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { once } from "node:events";
test.skip(
  process.env.MAAYA_REUSE === "1",
  "Only exercise mocked OTP against the isolated test app",
);
test("mock OTP → onboarding → mixed Today → edit → sign out → returning user", async ({
  page,
}) => {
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
      await expect(page.getByRole("status")).toContainText(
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
    await expect(page.getByRole("status")).toContainText("Profile saved");
    await expect(page.getByRole("heading", { name: /Asha/ })).toBeVisible();
    await expect(page.locator(".sample")).toContainText("planning visit");
    await expect(page.locator(".sample")).toContainText(
      "Read a story together",
    );
    await expect(page.locator(".actions")).toHaveCount(0);
    await page.reload();
    await expect(page.getByText("Profile saved.")).not.toBeVisible();
    await page.locator("summary").click();
    await page.getByRole("link", { name: "Edit profile" }).click();
    await expect(
      page.getByRole("button", { name: "Save changes" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Cancel" }).click();
    await expect(page).toHaveURL("/today");
    await page.locator("summary").click();
    await page.getByRole("link", { name: "Edit profile" }).click();
    await page.locator("select").selectOption("mr");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page).toHaveURL("/mr/today");
    await expect(page.getByRole("status")).toContainText("प्रोफाइल जतन");
    await page.locator("summary").click();
    await page.locator("header form button").click();
    await expect(page.locator(".actions")).toBeVisible();
    await expect(page).toHaveURL("/mr/today");
    await expect(page.locator("summary")).toHaveCount(0);
    await login("/sign-in");
    await expect(page).toHaveURL("/mr/today");
    await expect(page.locator("summary")).toHaveText("Asha");
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
