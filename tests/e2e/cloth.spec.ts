import { expect, test } from "@playwright/test";
test("cloth debug reports live on the first rendered frame", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "Edge", "Desktop Edge WebGL check");
  await page.goto("/?cloth=debug");
  await page.mouse.move(90, 140);
  const label = page.locator(".hero [data-cloth-debug]");
  await expect(label).toHaveText("live");
  await expect(label).toBeVisible();
  await expect(page.locator(".cloth canvas[data-live]")).toBeVisible();
});
test("cloth budget reason is visible only with debug enabled", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "deviceMemory", { value: 3 }),
  );
  await page.goto("/?cloth=debug");
  await page.mouse.move(90, 140);
  const label = page.locator(".hero [data-cloth-debug]");
  await expect(label).toHaveText("memory=3");
  await expect(label).toBeVisible();
  await page.goto("/");
  await page.mouse.move(120, 150);
  await expect(label).toHaveCount(0);
});
