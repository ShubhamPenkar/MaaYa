import { test, expect } from "@playwright/test";
for (const prefix of ["", "/hi", "/mr"])
  test(
    "private sections return to localized landing " + prefix,
    async ({ page }) => {
      for (const route of [
        "today",
        "for-me",
        "my-little-one",
        "little-rewind",
        "my-village",
      ]) {
        await page.goto(prefix + "/" + route);
        await expect(page).toHaveURL(prefix || "/");
        await expect(page.locator(".translation")).toHaveCount(2);
        await expect(page.locator("nav,.sample")).toHaveCount(0);
      }
    },
  );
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
  await page.getByRole("link", { name: "हिन्दी", exact: true }).click();
  await page.getByRole("link", { name: "मराठी", exact: true }).click();
  await page.getByRole("link", { name: "English", exact: true }).click();
  await page
    .locator(".actions")
    .getByRole("link", { name: "Sign in", exact: true })
    .click();
  await expect(page.getByRole("button", { name: "Send code" })).toBeVisible();
  await expect(page.locator("[name=token]")).toHaveCount(0);
  await page.locator(".help").click();
  await expect(page.locator('a[href="tel:112"]')).toBeVisible();
  await page.getByText("Back to MaaYa").click();
  await expect(page.locator(".hero h1")).toBeVisible();
});
