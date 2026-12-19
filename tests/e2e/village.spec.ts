import { test, expect, type Page } from "@playwright/test";
import { createHash, randomUUID } from "node:crypto";
import { mockSession } from "./mockSession";
import { copy } from "../../src/modules/village/shared";
test.skip(process.env.MAAYA_REUSE === "1", "Only use isolated mock server");
test("separate Marathi claim, care log, delegation and instant revoke", async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.setTimeout(120000);
  const { server, tables, email } = await mockSession(false);
  const kid = randomUUID();
  tables.children.push({ id: kid, display_name: "Tara", born_on: null });
  tables.reminders.push({
    id: randomUUID(),
    title: "Private calendar note",
    completed_at: null,
    due_at: new Date(Date.now() + 3600000).toISOString(),
  });
  async function snap(p: Page, name: string) {
    if (process.env.VILLAGE_SHOTS && info.project.name === "Mobile Chromium")
      await p.screenshot({
        path: "docs/screenshots/round6b/" + name + ".png",
        animations: "disabled",
      });
  }
  const button = (p: Page, name: string) =>
    p.getByRole("button", { name, exact: true });
  async function invite(locale: "mr" | "en") {
    await page.goto("/my-village");
    await button(page, "Invite someone").click();
    await page
      .getByLabel("Caregiver nickname")
      .fill(locale === "mr" ? "Aai" : "Rahul");
    const modal = page.getByRole("dialog");
    await modal
      .locator("select")
      .nth(0)
      .selectOption(locale === "mr" ? "mother" : "partner");
    await modal.locator("select").nth(1).selectOption(locale);
    if (locale === "mr") await snap(page, "invite");
    await button(page, "Create link").click();
    const url = await modal
      .getByRole("textbox", { name: "Copy link" })
      .inputValue();
    expect(url.startsWith(baseURL + "/c#" + locale + ".")).toBe(true);
    expect(JSON.stringify(tables).includes(url.split("#")[1])).toBe(false);
    await page.keyboard.press("Escape");
    return url;
  }
  async function guest(url: string, lang: "en" | "mr") {
    const p = await browser.newPage({
      viewport: { width: 412, height: 850 },
      isMobile: true,
      hasTouch: true,
    });
    let link: Record<string, unknown> | undefined;
    await p.route("http://127.0.0.1:54321/**", async (route) => {
      const req = route.request();
      const reply = (data: unknown) =>
        route.fulfill({
          contentType: "application/json",
          headers: { "access-control-allow-origin": "*" },
          body: JSON.stringify(data),
        });
      if (req.method() === "OPTIONS")
        return route.fulfill({
          status: 204,
          headers: {
            "access-control-allow-origin": "*",
            "access-control-allow-methods": "POST, GET",
            "access-control-allow-headers": "* , authorization",
          },
        });
      if (req.url().includes("/signup"))
        return reply({
          user: { id: randomUUID(), is_anonymous: true },
          access_token: "mock-access",
          refresh_token: "mock-refresh",
          token_type: "bearer",
          expires_in: 3600,
        });
      const input = req.postDataJSON();
      if (req.url().includes("claim_invite")) {
        link = tables.caregiver_invites.find(
          (r) =>
            r.digest ===
              createHash("sha256").update(input.token).digest("hex") &&
            !r.expires_at,
        );
        if (link) {
          link.expires_at = new Date(Date.now() + 604800000).toISOString();
          link.last_activity = new Date().toISOString();
        }
        return reply(!!link);
      }
      if (!link || link.revoked_at) return reply(null);
      if (input.action === "feed")
        tables.care_events.push({
          id: randomUUID(),
          kind: "feed",
          child_id: kid,
          invite_id: link.id,
          started_at: new Date().toISOString(),
          mine: true,
          side: input.side_value,
        });
      const tasks = tables.task_assignments.filter(
        (t) => t.invite_id === link?.id,
      );
      if (input.action === "accept" && tasks.length)
        tasks[0].status = "accepted";
      return reply({
        locale: lang,
        alias: "Tara",
        events: tables.care_events,
        tasks,
      });
    });
    const response = await p.goto(url);
    expect(response?.headers()["cache-control"]).toContain("no-store");
    expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
    expect(response?.headers()["content-security-policy"]).toContain(
      "frame-ancestors 'none'",
    );
    await button(p, copy[lang].continue).click();
    await expect(p).toHaveURL(baseURL + "/c");
    await expect(p.getByRole("heading", { name: "Tara" })).toBeVisible();
    return p;
  }
  try {
    if (info.project.name === "Mobile Chromium")
      await page.setViewportSize({ width: 412, height: 1000 });
    await page.goto("/sign-in");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await button(page, "Send code").click();
    await page.locator("[name=token]").fill("123456");
    await page.locator("form button").press("Enter");
    await page.waitForURL("**/preferences*");
    const p = await guest(await invite("mr"), "mr");
    await button(p, copy.mr.left).click();
    await expect(p.getByText(new RegExp(copy.mr.recent))).toBeVisible();
    await snap(p, "caregiver-mr");
    await page.goto("/my-little-one");
    await expect(page.getByText("Recorded via Aai’s link")).toBeVisible();
    const english = await guest(await invite("en"), "en");
    await snap(english, "caregiver-en");
    await english.close();
    await page.reload();
    await expect(
      page.getByText("Active ·", { exact: false }).first(),
    ).toBeVisible();
    await snap(page, "owner-village");
    await page.goto("/today");
    await button(page, "Hand it off").click();
    const modal = page.getByRole("dialog");
    await modal.locator("select").selectOption({ label: "Aai · Tara" });
    const title = modal.getByLabel(/Shared title/);
    await expect(title).toHaveValue("");
    await title.fill("Pick up groceries");
    await modal.getByRole("button", { name: "Hand it off" }).click();
    await expect(modal.getByText("Share on WhatsApp")).toBeVisible();
    await page.keyboard.press("Escape");
    await button(p, copy.mr.refresh).click();
    await button(p, copy.mr.accept).click();
    await expect(button(p, copy.mr.done)).toBeVisible();
    await expect(p.getByText("Private calendar note")).toHaveCount(0);
    await page.reload();
    await expect(page.getByText("Assigned to Aai · Accepted")).toBeVisible();
    await snap(page, "assigned");
    await page.goto("/my-village");
    await page
      .getByRole("article")
      .filter({ hasText: "Aai" })
      .getByText("Revoke", { exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Revoke" })
      .click();
    await expect(page.getByText(/Revoked ·/)).toBeVisible();
    await button(p, copy.mr.nappy).click();
    await expect(p.locator("main").getByRole("alert")).toHaveText(
      copy.mr.invalid,
    );
    await expect(p.getByText("Tara")).toHaveCount(0);
    await p.close();
  } finally {
    server.close();
  }
});
