import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mockSession } from "./mockSession";
test.skip(process.env.MAAYA_REUSE === "1", "Local mock only");
async function enter(page: Page, email: string) {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/sign-in");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.locator("[name=token]").fill("123456");
  await page.locator("form button").press("Enter");
  await page.waitForURL("**/preferences*");
  await page.goto("/my-little-one");
}
async function snap(page: Page, name: string) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(375);
  if (test.info().project.name === "Mobile Chromium")
    await page.screenshot({
      path: "docs/screenshots/phase-1/" + name + ".png",
      scale: "css",
      animations: "disabled",
    });
}
test("sample scan requires review and saves selected rows only", async ({
  page,
}) => {
  const { server, tables, email } = await mockSession(false);
  try {
    tables.children.push({
      id: randomUUID(),
      display_name: "Kiah",
      born_on: "2025-01-01",
    });
    await enter(page, email);
    await page.getByText("Vaccines", { exact: true }).click();
    await page.getByText("Skip", { exact: true }).click();
    await page.getByText("Scan a vaccine card").click();
    await page.getByLabel(/This is a sample/).check();
    await page
      .getByLabel("Gallery")
      .setInputFiles("data-science/card-scan/card-01.jpg");
    await expect(page.locator(".sampleReview input:checked")).toHaveCount(1);
    expect(tables.vaccination_records).toHaveLength(0);
    await snap(page, "scan-review");
    await page.getByText("Save selected (1)").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(tables.vaccination_records).toHaveLength(1);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
test("owner logs, confirms voice, stops sleep, undoes and switches night mode", async ({
  page,
}) => {
  const { server, tables, email } = await mockSession(false);
  try {
    tables.children.push({
      id: randomUUID(),
      display_name: "Kiah",
      born_on: "2025-01-01",
    });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "mediaDevices", {
        value: { getUserMedia: async () => ({ getTracks: () => [] }) },
      });
      class FakeRecorder {
        mimeType = "audio/webm";
        state = "inactive";
        stream = { getTracks: () => [] };
        ondataavailable?: (e: { data: Blob }) => void;
        onstop?: () => void;
        start() {
          this.state = "recording";
        }
        stop() {
          this.state = "inactive";
          this.ondataavailable?.({ data: new Blob(["sample"]) });
          this.onstop?.();
        }
      }
      Object.defineProperty(window, "MediaRecorder", { value: FakeRecorder });
    });
    await enter(page, email);
    const log = page.locator(".babyLog");
    const button = (name: RegExp) => log.getByRole("button", { name });
    const mic = button(/Hold to talk/);
    await expect(log.getByRole("spinbutton")).toHaveCount(0);
    await button(/^10 m ago$/).click();
    await mic.focus();
    await page.keyboard.down("Space");
    await expect(button(/Listening/)).toBeVisible();
    await page.keyboard.up("Space");
    await expect(button(/Save\?/)).toBeVisible();
    expect(tables.care_events).toHaveLength(0);
    await log.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await snap(page, "voice-confirm");
    await button(/Save\?/).click();
    await expect(log.locator(".lastFeed")).toContainText("Left side");
    expect(tables.care_events).toHaveLength(1);
    await expect(log.locator(".lastFeed")).toContainText("20 m ago");
    await expect(button(/^Now$/)).toHaveAttribute("aria-pressed", "true");
    await button(/night mode/i).click();
    await log.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await snap(page, "night-mode");
    await button(/^Other$/).click();
    await log.getByRole("spinbutton").fill("17");
    await button(/Start sleep/).click();
    await expect(button(/Undo · Sleep · 17 m ago/i)).toBeVisible();
    await button(/Stop sleep/).click();
    await expect(button(/Start sleep/)).toBeVisible();
    await button(/^Other$/).click();
    await log.getByRole("spinbutton").fill("17");
    await button(/^20 m ago$/).click();
    await expect(log.getByRole("spinbutton")).toHaveCount(0);
    await button(/^Nappy$/).click();
    await button(/Undo · Nappy · 20 m ago/).click();
    await expect(button(/Undo · Nappy/)).toHaveCount(0);
    await page.goto("/today");
    await page.getByText("Baby log · Kiah", { exact: true }).first().click();
    await expect(log).toHaveAttribute("data-night", "true");
    await expect(log.locator(".lastFeed")).toContainText("Left side");
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
test("offline owner queue replays once, push stays off, help is the only cached content", async ({
  page,
  context,
}) => {
  const { server, tables, email } = await mockSession(false);
  try {
    tables.children.push({
      id: randomUUID(),
      display_name: "Kiah",
      born_on: "2025-01-01",
    });
    await enter(page, email);
    const log = page.locator(".babyLog");
    await expect(log).toBeVisible();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await context.setOffline(true);
    await log.getByRole("button", { name: "Nappy", exact: true }).click();
    await expect(page.getByText(/Saved on this phone/)).toBeVisible();
    expect(tables.care_events).toHaveLength(0);
    await log.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await snap(page, "offline-banner");
    await context.setOffline(false);
    await expect.poll(() => tables.care_events.length).toBe(1);
    await expect(page.getByText(/Saved on this phone/)).toHaveCount(0);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await page.goto("/today");
    await expect
      .poll(() =>
        page.evaluate(() => Number(localStorage.getItem("maaya-today"))),
      )
      .toBe(1);
    await page.evaluate(() =>
      window.dispatchEvent(new Event("beforeinstallprompt")),
    );
    await expect(
      page.getByRole("button", { name: "Install MaaYa" }),
    ).toHaveCount(0);
    await page.reload();
    await expect
      .poll(() =>
        page.evaluate(() => Number(localStorage.getItem("maaya-today"))),
      )
      .toBe(2);
    await page.evaluate(() =>
      window.dispatchEvent(
        Object.assign(new Event("beforeinstallprompt"), {
          prompt: async () => {
            document.body.dataset.install = "yes";
          },
        }),
      ),
    );
    await page.getByRole("button", { name: "Install MaaYa" }).click();
    await expect(page.locator("body")).toHaveAttribute("data-install", "yes");
    await page.goto("/preferences?lang=en#notifications");
    await expect(page.getByText(/Push is off/)).toBeVisible();
    await page
      .locator("#notifications")
      .evaluate((el) => el.scrollIntoView({ block: "center" }));
    await snap(page, "push-settings");
    expect(tables.care_events).toHaveLength(1);
    const cached = await page.evaluate(async () => {
      const lists = await Promise.all(
        (await caches.keys()).map(async (k) =>
          (await (await caches.open(k)).keys()).map(
            (r) => new URL(r.url).pathname,
          ),
        ),
      );
      return lists.flat().sort();
    });
    expect(cached).toEqual(["/help-hi.html", "/help-mr.html", "/help.html"]);
    expect((await page.request.post("/api/push/dispatch")).status()).toBe(404);
  } finally {
    await context.setOffline(false);
    server.closeAllConnections();
    server.close();
  }
});
