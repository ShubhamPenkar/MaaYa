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
  async function measure(route: string, selector: string) {
    await page.locator('nav a[href="/' + route + '"]').waitFor();
    const stats = await page.evaluate(
      ({ route, selector }) =>
        new Promise<{ navigationMs: number; waitMs: number }>(
          (resolve, reject) => {
            const start = performance.now();
            let wait = 0,
              last = start;
            const sample = () => {
              const now = performance.now();
              if (document.querySelector("main [data-skeleton]"))
                wait += now - last;
              last = now;
              if (
                location.pathname === "/" + route &&
                document.querySelector(selector)?.getClientRects().length
              ) {
                resolve({
                  navigationMs: Math.round(now - start),
                  waitMs: Math.round(wait),
                });
              } else if (now - start > 12000)
                reject(Error("No data for " + route));
              else requestAnimationFrame(sample);
            };
            document
              .querySelector<HTMLAnchorElement>('nav a[href="/' + route + '"]')!
              .click();
            requestAnimationFrame(sample);
          },
        ),
      { route, selector },
    );
    console.log(info.project.name, route, stats);
  }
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
      const task = tasks.find((t) => t.id === input.target);
      if (task && input.action === "accept" && task.status === "assigned")
        task.status = "accepted";
      if (task && input.action === "done" && task.status === "accepted") {
        task.status = "done";
        task.completed_at = new Date().toISOString();
      }
      return reply({
        locale: lang,
        alias: "Tara",
        events: [
          ...tables.care_events,
          {
            id: kid,
            kind: "nappy",
            started_at: new Date().toISOString(),
            mine: false,
            by_owner: true,
          },
        ],
        tasks: tasks.map(({ id, public_title, due_at, status }) => ({
          id,
          public_title,
          due_at,
          status,
        })),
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
    await expect(
      p.locator(".careThread small").filter({ hasText: copy[lang].mother }),
    ).toBeVisible();
    if (lang === "mr" && info.project.name === "Mobile Chromium") {
      await p.setViewportSize({ width: 375, height: 812 });
      await p.locator(".careThread").scrollIntoViewIfNeeded();
      await p.screenshot({
        path: "docs/screenshots/phase-1/shared-log.png",
        scale: "css",
        animations: "disabled",
      });
    }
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
    await page.goto("/today");
    await button(page, "Hand it off").click();
    await page
      .getByRole("dialog")
      .getByRole("link", { name: /my village/i })
      .click();
    await expect(page).toHaveURL(/\/my-village$/);
    const p = await guest(await invite("mr"), "mr");
    await button(p, copy.mr.left).click();
    await expect(p.getByText(new RegExp(copy.mr.recent))).toBeVisible();
    await snap(p, "caregiver-mr");
    await page.goto("/my-little-one");
    await expect(page.getByText("Recorded via Aai’s link")).toBeVisible();
    const english = await guest(await invite("en"), "en");
    await snap(english, "caregiver-en");

    await page.reload();
    await expect(
      page.locator(".linkChip[data-link=active]").first(),
    ).toBeVisible();
    await snap(page, "owner-village");
    await measure("today", ".threadCard .handoff button");
    await measure("my-little-one", ".childCard .village");
    await measure("my-village", ".giveTask");
    const rahul = page.getByRole("article").filter({ hasText: "Rahul" });
    const sheet = page.getByRole("dialog");
    await rahul.getByText("Give a task").click();
    await sheet
      .getByLabel("Reminder")
      .selectOption({ label: "Private calendar note" });
    await expect(sheet.getByLabel(/Shared title/)).toHaveValue(
      "Private calendar note",
    );
    await sheet.getByLabel(/Shared title/).fill("Collect parcel");
    await sheet.getByRole("button", { name: "Give a task" }).click();
    await expect(rahul.getByText("Assigned", { exact: true })).toBeVisible();
    await button(english, "Refresh").click();
    await expect(english.getByText("Collect parcel")).toBeVisible();
    await expect(english.locator("main")).not.toContainText(
      "Private calendar note",
    );
    await button(english, "Accept").click();
    await expect(button(english, "Done")).toBeVisible();
    await button(page, "Refresh").click();
    await expect(rahul.getByText("Accepted", { exact: true })).toBeVisible();
    await expect(
      english.locator(".guestTask [data-stitch=accepted]"),
    ).toHaveAccessibleName("You · Accepted");
    if (process.env.STITCH_SHOTS) {
      const small = info.project.name === "Mobile Chromium";
      await english.setViewportSize({ width: small ? 375 : 1366, height: 900 });
      await english.locator(".guestTask").screenshot({
        path:
          "docs/screenshots/round6h/" +
          (small ? "375" : "desktop") +
          "-guest.png",
        scale: "css",
        animations: "disabled",
      });
    }
    await button(english, "Done").click();
    await expect(button(english, "Done")).toHaveCount(0);
    await button(page, "Refresh").click();
    await expect(rahul.getByText("Done (1)", { exact: true })).toBeVisible();
    await rahul.getByText("Give a task").click();
    await expect(sheet.getByLabel("Reminder")).toHaveValue("");
    await sheet.getByLabel(/Shared title/).fill("Buy fruit");
    await sheet.getByRole("button", { name: "Give a task" }).click();
    await expect(rahul.getByText("Buy fruit")).toBeVisible();
    expect(
      tables.reminders.filter((r) => r.title === "Buy fruit"),
    ).toHaveLength(1);
    await button(english, "Refresh").click();
    await expect(english.getByText("Buy fruit")).toBeVisible();
    await rahul
      .locator(".helperTask")
      .filter({ hasText: "Buy fruit" })
      .getByText("Cancel", { exact: true })
      .click();
    await expect(rahul.getByText("Buy fruit")).toHaveCount(0);
    await button(english, "Refresh").click();
    await expect(english.getByText("Buy fruit")).toHaveCount(0);
    await english.close();
    await page.goto("/today");
    await page
      .getByRole("group", { name: "Buy fruit" })
      .getByRole("button", { name: "Hand it off" })
      .click();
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
    await expect(page.locator(".linkChip[data-link=revoked]")).toBeVisible();
    const aai = page.getByRole("article").filter({ hasText: "Aai" });
    const ended = "Link ended — reassign";
    const waiting = "Waiting for Aai to open the new link";
    await expect(aai.getByText(ended, { exact: true })).toBeVisible();
    await page.goto("/today");
    await expect(page.getByText(ended, { exact: true })).toBeVisible();
    await expect(page.getByText(/Assigned to Aai/)).toHaveCount(0);
    await page.goto("/my-village");
    await aai.getByText("Renew", { exact: true }).click();
    await modal.getByRole("button", { name: "Create link" }).click();
    await expect(modal.getByText("Share on WhatsApp")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(aai.getByText(waiting, { exact: true })).toBeVisible();
    await expect(rahul.getByText("Done (1)", { exact: true })).toBeVisible();
    await page.goto("/today");
    await expect(page.getByText(waiting, { exact: true })).toBeVisible();
    await expect(page.getByText(/Assigned to Aai/)).toHaveCount(0);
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
