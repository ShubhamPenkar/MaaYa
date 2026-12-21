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
