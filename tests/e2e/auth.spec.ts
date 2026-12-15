import { test, expect } from "@playwright/test";
test("anonymous account access redirects to sign-in", async ({ page }) => {
  await page.goto("/account");
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole("button", { name: "Send code" })).toBeVisible();
});
