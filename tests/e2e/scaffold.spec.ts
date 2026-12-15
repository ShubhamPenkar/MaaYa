import { test, expect } from "@playwright/test";
for (const [lang, labels] of Object.entries({
  en: ["Today", "For Me", "My Little One", "Little Rewind", "My Village"],
  hi: ["आज", "मेरे लिए", "मेरा बच्चा", "बचपन की यादें", "मेरे अपने"],
  mr: ["आज", "माझ्यासाठी", "माझं बाळ", "बालपणाच्या आठवणी", "माझी माणसं"],
})) {
  test("navigate all five sections in " + lang, async ({ page }, info) => {
    if (process.env.REVIEW_SHOTS === "1" && info.project.name === "Edge")
      await page.setViewportSize({ width: 1280, height: 1080 });
    await page.goto("/");
    await expect(page).toHaveURL("/today");
    await page
      .getByRole("link", {
        name: (
          { en: "English", hi: "हिन्दी", mr: "मराठी" } as Record<string, string>
        )[lang],
        exact: true,
      })
      .click();
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    for (const [i, name] of labels.entries()) {
      await page.getByRole("link", { name, exact: true }).click();
      await expect(page).toHaveURL(
        (lang === "en" ? "" : "/" + lang) +
          "/" +
          ["today", "for-me", "my-little-one", "little-rewind", "my-village"][
            i
          ],
      );
      await expect(page.locator("nav [aria-current]")).toHaveText(name);
      await expect(
        page.getByRole("heading", { name, exact: true }),
      ).toBeVisible();
      await expect(page.locator(".badge")).toHaveText(
        (
          { en: "Sample preview", hi: "नमूना झलक", mr: "नमुना झलक" } as Record<
            string,
            string
          >
        )[lang],
      );
      await expect(page.locator(".land")).toHaveCount(i === 0 ? 1 : 0);
      if (lang === "en" && process.env.REVIEW_SHOTS === "1") {
        const device = info.project.name === "Edge" ? "desktop" : "pixel";
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          path:
            "docs/screenshots/" +
            device +
            "-" +
            new URL(page.url()).pathname.slice(1) +
            ".png",
          scale: "css",
          animations: "disabled",
        });
      }
    }
    await page.reload();
    await expect(page.locator("nav [aria-current]")).toHaveText(labels[4]);
    await page.goBack();
    await expect(page.locator("nav [aria-current]")).toHaveText(labels[3]);
    await expect(page.locator(".help")).toBeVisible();
  });
}
test("signed-out help survives offline reload", async ({ page, context }) => {
  await page.goto("/sign-in");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.locator(".help").click();
  await page.reload();
  for (const n of ["112", "14416"])
    await expect(page.locator('a[href="tel:' + n + '"]')).toBeVisible();
  for (const [name, lang] of [
    ["हिन्दी", "hi"],
    ["मराठी", "mr"],
    ["English", "en"],
  ]) {
    await page.getByRole("link", { name, exact: true }).click();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.locator("main a").first()).toHaveAttribute(
      "href",
      "tel:112",
    );
    await expect(page.locator("main a").last()).toHaveAttribute(
      "href",
      lang === "en" ? "/today" : "/" + lang + "/today",
    );
  }
  await context.setOffline(false);
});
test("review demo path", async ({ page }) => {
  await page.goto("/");
  for (const name of [
    "For Me",
    "My Little One",
    "Little Rewind",
    "My Village",
    "Today",
  ]) {
    await page.getByRole("link", { name, exact: true }).click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  }
  await page.getByRole("link", { name: "हिन्दी", exact: true }).click();
  await page.getByRole("link", { name: "मराठी", exact: true }).click();
  await page.getByRole("link", { name: "English", exact: true }).click();
  await page.getByText(/Set up your profile/).click();
  await expect(page.getByLabel("Name")).toBeDisabled();
  await expect(page.getByLabel("Planning")).toBeDisabled();
  await page.getByText("Sign in to set up your profile").click();
  await expect(page.getByRole("button", { name: "Send code" })).toBeVisible();
  await expect(page.locator("[name=token]")).toHaveCount(0);
  await page.locator(".help").click();
  await expect(page.locator('a[href="tel:112"]')).toBeVisible();
  await page.getByText("← Back to MaaYa").click();
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
});
