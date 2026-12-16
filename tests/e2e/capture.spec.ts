import { test, expect } from "@playwright/test";
import { mockSession } from "./mockSession";
test.skip(
  !process.env.REVIEW_PHASE || process.env.MAAYA_REUSE === "1",
  "Only exercise mocked OTP against the isolated test app",
);
test("design review", async ({ page }) => {
  test.setTimeout(360000);
  const { server, tables, email } = await mockSession(false);
  try {
    const phase = "after";

    async function snap(name: string) {
      for (const width of [375, 1280]) {
        await page.setViewportSize({
          width,
          height: width === 375 ? 812 : 900,
        });
        await page.evaluate(() => document.fonts.ready.then(() => true));
        await expect(page.locator("body")).toHaveCSS(
          "background-color",
          "rgb(243, 244, 246)",
        );
        const modal = await page.locator(".sheet").count();
        if (!modal) {
          const height = await page.evaluate(
            () => document.documentElement.scrollHeight,
          );
          await page.setViewportSize({ width, height });
        }
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(200);
        await page.screenshot({
          path:
            "docs/screenshots/round4/" +
            phase +
            "/" +
            width +
            "-" +
            name +
            ".png",
          fullPage: false,
          animations: "disabled",
        });
      }
    }
    for (const route of [
      "",
      "help.html",
      "preferences",
      "sign-in",
      "sign-up",
    ]) {
      await page.goto("/" + route);
      await snap(route || "home");
    }
    for (const width of [360, 1280])
      for (const lang of ["en", "hi", "mr"]) {
        await page.setViewportSize({ width, height: 840 });
        for (const url of [
          lang === "en" ? "/" : "/" + lang,
          "/sign-in?lang=" + lang,
          "/sign-up?lang=" + lang,
          "/preferences?lang=" + lang,
          lang === "en" ? "/help.html" : "/help-" + lang + ".html",
        ]) {
          await page.goto(url);
          await page.evaluate(() => document.fonts.ready.then(() => true));
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
            url + width,
          ).toBe(true);
        }
      }
    await page.goto("/sign-up");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByRole("button", { name: "Send code" }).press("Enter");
    await page.locator("[name=token]").waitFor();
    await snap("code");
    await page.locator("[name=token]").fill("123456");
    await page.locator("form button").press("Enter");
    await page.waitForURL("**/preferences*");
    await snap("onboarding");
    await page.getByLabel("Name", { exact: true }).fill("Asha Rao");
    await page.getByLabel("Planning", { exact: true }).press("Space");
    await page.getByLabel("Parent", { exact: true }).press("Space");
    await page.getByRole("button", { name: "Continue" }).press("Enter");
    await page.waitForURL("**/today");
    for (const route of ["today", "my-little-one", "for-me"]) {
      await page.goto("/" + route);
      await page.locator(".records[aria-busy=false]").waitFor();
      await snap(route + "-empty");
    }
    for (const [idx, title] of [
      "Pick up the groceries",
      "Call the clinic",
      "Read a story together",
      "Pack a snack",
    ].entries())
      tables.reminders.push({
        id: crypto.randomUUID(),
        title,
        due_at: new Date(
          Date.now() + [-90, 65, 180, -180][idx] * 60000,
        ).toISOString(),
        completed_at: idx === 3 ? new Date().toISOString() : null,
      });
    tables.children.push({
      id: crypto.randomUUID(),
      display_name: "Aarav Rao",
      born_on: "2025-06-03",
    });
    tables.journals.push({
      id: crypto.randomUUID(),
      body: "A quiet walk in the garden\nWe watched two little birds build a nest.",
      created_at: new Date().toISOString(),
    });
    for (const i of [1, 2, 4, 6, 7, 10, 11, 13])
      tables.mood_entries.push({
        entry_date: new Date(Date.now() + 19800000 - i * 86400000)
          .toISOString()
          .slice(0, 10),
        mood: 2 + (i % 4),
      });
    for (const route of [
      "preferences",
      "account",
      "little-rewind",
      "my-village",
      "today",
      "my-little-one",
      "for-me",
    ]) {
      await page.goto("/" + route);
      if (["today", "my-little-one", "for-me"].includes(route))
        await page.locator(".records[aria-busy=false]").waitFor();
      await snap(route);
      if (route === "today" || route === "my-little-one") {
        await page
          .getByRole("button", { name: "Edit", exact: true })
          .first()
          .press("Enter");
        await snap(route + "-edit");
        await page.keyboard.press("Escape");
      }
      if (route === "for-me") {
        await page.getByRole("radio", { name: "Very low" }).press("Space");
        await snap("support");
        await page.keyboard.press("Escape");
        await page
          .getByRole("button", { name: "Write an entry" })
          .press("Enter");
        await snap("journal-write");
        await page.keyboard.press("Escape");
        await page.locator(".journalRow").first().press("Enter");
        await snap("journal-read");
      }
    }
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
