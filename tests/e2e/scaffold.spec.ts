import { test, expect } from "@playwright/test";
for (const [path, lang, status] of [
  ["/", "en", "Project scaffold"],
  ["/hi", "hi", "परियोजना का ढाँचा"],
  ["/mr", "mr", "प्रकल्पाचा आराखडा"],
]) {
  test("renders " + lang, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.getByRole("heading", { name: "MaaYa" })).toBeVisible();
    await expect(page.getByRole("separator")).toHaveCSS("height", "1px");
    await expect(page.getByText(status)).toBeVisible();
  });
}
