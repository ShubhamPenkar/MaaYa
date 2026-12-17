import { test, expect } from "@playwright/test";
import { mockSession } from "./mockSession";
test.skip(
  !process.env.ROUND4C || process.env.MAAYA_REUSE === "1",
  "Only exercise mocked OTP against the isolated test app",
);
test("Round 4c review", async ({ page }) => {
  test.setTimeout(900000);
  const { server, tables, email } = await mockSession(false);
  try {
    page.setDefaultTimeout(90000);
    const phase = process.env.ROUND4C;
    if (phase !== "before" && phase !== "after") throw Error("Invalid phase");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/sign-up");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByRole("button", { name: "Send code" }).press("Enter");
    await page.locator("[name=token]").waitFor();
    await page.locator("[name=token]").fill("123456");
    await page.locator("form button").press("Enter");
    await page.waitForURL("**/preferences*");
    await page.getByLabel("Name", { exact: true }).fill("Asha Rao");
    await page.getByLabel("Planning", { exact: true }).press("Space");
    await page.getByLabel("Parent", { exact: true }).press("Space");
    await page.getByRole("button", { name: "Continue" }).press("Enter");
    await page.waitForURL("**/today");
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

    for (const lang of ["en", "mr", "hi"]) {
      for (const route of [
        "today",
        "for-me",
        "my-little-one",
        "little-rewind",
        "my-village",
      ]) {
        await page.goto((lang === "en" ? "" : "/" + lang) + "/" + route);
        await page.locator("nav").waitFor();
        if (["today", "for-me", "my-little-one"].includes(route))
          await page.locator(".records[aria-busy=false]").waitFor();
        for (const width of phase === "after"
          ? [360, 375, 1280]
          : [375, 1280]) {
          if (lang === "hi" && width !== 360) continue;
          await page.setViewportSize({ width, height: 840 });
          await page.evaluate(() => document.fonts.ready.then(() => true));
          if (phase === "after") {
            const issues = await page.evaluate(() =>
              [
                document.documentElement,
                ...document.querySelectorAll<HTMLElement>(
                  "header,nav,nav a,header summary,header button",
                ),
              ]
                .filter(
                  (el) =>
                    el.scrollWidth > el.clientWidth + 1 ||
                    (el.matches("nav a") &&
                      el.scrollHeight > el.clientHeight + 1),
                )
                .map((e) => e.tagName),
            );
            expect.soft(issues, lang + route + width).toEqual([]);
          }
          if (width === 360) continue;
          const height = await page.evaluate(
            () => document.documentElement.scrollHeight,
          );
          await page.setViewportSize({ width, height });
          await page.waitForTimeout(180);
          await page.screenshot({
            path:
              "docs/screenshots/round4c/" +
              phase +
              "/" +
              lang +
              "-" +
              width +
              "-" +
              route +
              ".png",
            scale: "css",
            animations: "disabled",
          });
        }
      }
    }
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
