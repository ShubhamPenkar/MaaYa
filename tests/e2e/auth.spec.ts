import { test, expect } from "@playwright/test";
test("anonymous account access redirects to sign-in", async ({ page }) => {
  await page.goto("/account");
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole("button", { name: "Send code" })).toBeVisible();
});

test("localized profile and sign-in", async ({ page }) => {
  await page.goto("/preferences?lang=mr");
  await expect(
    page.getByRole("heading", { name: "तुमचं प्रोफाइल" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "हिन्दी" }).click();
  await expect(
    page.getByRole("heading", { name: "आपकी प्रोफ़ाइल" }),
  ).toBeVisible();
  await page.getByRole("link", { name: /प्रोफ़ाइल बनाने/ }).click();
  await expect(page.getByRole("button", { name: "कोड भेजें" })).toBeVisible();
  await page.getByRole("link", { name: "मराठी" }).click();
  await expect(page.getByRole("button", { name: "कोड पाठवा" })).toBeVisible();
});
test("new users can choose sign-up before returning to sign-in", async ({
  page,
}) => {
  await page.goto("/today");
  await page.getByRole("link", { name: /Create account/ }).click();
  await expect(page).toHaveURL(/sign-up/);
  await expect(
    page.getByRole("heading", { name: "Create account" }),
  ).toBeVisible();
  await expect(page.locator("input[name=token]")).toHaveCount(0);
  await page
    .getByRole("main")
    .getByRole("link", { name: "Sign in", exact: true })
    .click();
  await expect(page).toHaveURL(/sign-in/);
  await page.getByRole("link", { name: "Create account" }).click();
  await page.getByRole("link", { name: "मराठी" }).click();
  await expect(page).toHaveURL(/sign-up\?lang=mr/);
});
