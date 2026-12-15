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
