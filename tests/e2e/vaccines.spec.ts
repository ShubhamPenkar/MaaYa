import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mockSession } from "./mockSession";
import { india } from "../../src/validation/reminders";
test.skip(process.env.MAAYA_REUSE === "1", "Isolated mock server only");
test("375px visits: catch up, all given, partly given, private reminder, doctor date and custom history", async ({
  page,
}, info) => {
  test.setTimeout(100000);
  await page.setViewportSize({ width: 375, height: 812 });
  const { server, tables, email } = await mockSession(false);
  try {
    const day = (offset: number) =>
      india(Date.now() + 86400000 * offset).slice(0, 10);
    tables.children.push({
      id: randomUUID(),
      display_name: "Kiah",
      born_on: day(-63),
    });
    const child = tables.children[0].id;
    tables.care_plans.push({ id: child, child_id: child, kind: "other" });
    await page.goto("/sign-in");
    await page.getByLabel("Email", { exact: true }).fill(email);
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    const dialog = page.getByRole("dialog");
    const shot = async (name: string) => {
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBeLessThanOrEqual(375);
      if (info.project.name === "Mobile Chromium" && process.env.VISIT_SHOTS) {
        if (await dialog.isVisible())
          await expect
            .poll(() =>
              dialog.evaluate((el) => el.getBoundingClientRect().bottom),
            )
            .toBeLessThanOrEqual(813);
        await page.screenshot({
          path: "docs/screenshots/round7-1/" + name + ".png",
          animations: "disabled",
          scale: "css",
        });
      }
    };
    await click("Send code");
    await page.locator("[name=token]").fill("123456");
    await page.locator("form button").press("Enter");
    await page.waitForURL("**/preferences*");
    const open = async () => {
      await page.goto("/my-little-one");
      await page.getByText("Vaccines", { exact: true }).click();
    };
    await open();
    await expect(dialog).toContainText("Kiah is 2 months");
    await expect(dialog.getByRole("checkbox")).toHaveCount(2);
    await expect(dialog.locator(":checked")).toHaveCount(0);
    await shot("01-catch-up");
    await click("Skip");
    await expect(dialog).toHaveCount(0);
    const card = (name: string) =>
      page.getByRole("article", { name, exact: true });
    await expect(card("Birth")).toContainText("Not marked yet");
    await expect(page.locator(".vaccines")).not.toContainText("Overdue");
    await page.reload();
    await page.getByText("Vaccines", { exact: true }).click();
    await click("Catch up");
    await dialog.getByLabel(/Birth/).check();
    await dialog.getByLabel(/6 weeks/).check();
    await click("Save");
    await expect(dialog).toHaveCount(0);
    expect(tables.vaccination_records).toHaveLength(8);
    await expect(card("10 weeks")).toContainText("3 vaccines");
    const scroll = async () =>
      page.locator(".vaccines").evaluate((el) =>
        window.scrollBy({
          top: el.getBoundingClientRect().top - 72,
          behavior: "instant",
        }),
      );
    await scroll();
    await shot("02-next-visit");
    await page.getByText(/^Later visits/).click();
    await expect(page.getByText("Kiah is here")).toBeVisible();
    await page.getByText("Kiah is here").evaluate((el) =>
      window.scrollBy({
        top: el.getBoundingClientRect().top - 240,
        behavior: "instant",
      }),
    );
    const thread = page.locator(".visitThread");
    await expect(thread).not.toContainText("10 weeks");
    const rows = thread.locator(".visitRow > summary");
    await expect(rows).toHaveCount(6);
    await shot("03-thread");
    await rows.first().click();
    const future = card("14 weeks");
    await expect(future).toBeVisible();
    await expect(future.getByText("All given")).toHaveCount(0);
    await future.getByText("View doses").click();
    await future.getByRole("button", { name: /Oral polio/ }).click();
    await expect(dialog.getByLabel("Given on")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await rows.first().click();
    await page.getByText(/^Later visits/).click();
    await click("Remind me");
    await expect(
      page.getByRole("status").filter({ hasText: "Reminder set" }),
    ).toBeVisible();
    expect(tables.care_plans).toHaveLength(2);
    expect(tables.care_plans[0]).toMatchObject({ kind: "other", id: child });
    expect(tables.care_plans[1].id).not.toBe(child);
    expect(tables.reminders[0]).toMatchObject({
      source: "vaccination",
      template_key: "opv-2",
      care_plan_id: tables.care_plans[1].id,
    });
    const id = tables.reminders[0].id;
    await card("10 weeks").getByText("All given").click();
    await expect(dialog.locator("input")).toHaveValue(day(0));
    await dialog.locator("input").fill(day(-1));
    await click("Save");
    await page.getByText("Done (3)", { exact: true }).click();
    await expect(card("10 weeks")).toContainText("Done");
    expect(tables.care_plans).toHaveLength(2);
    expect(tables.care_plans[0]).toMatchObject({ kind: "other", id: child });
    expect(tables.care_plans[1].id).not.toBe(child);
    expect(tables.reminders[0]).toMatchObject({ id, template_key: "opv-3" });
    const box = card("10 weeks").getByRole("checkbox", { name: /Oral polio/ });
    await expect(box).toBeChecked();
    await box.click();
    await expect(box).not.toBeChecked();
    await expect(card("10 weeks")).toContainText("Partly given");
    await scroll();
    await shot("04-partial");
    await card("10 weeks")
      .getByRole("button", { name: /Oral polio/ })
      .click();
    const form = dialog.locator("form").filter({ hasText: "Doctor’s date" });
    await form.locator("input").fill(day(2));
    await form.getByText("Save").click();
    await expect(dialog).toHaveCount(0);
    expect(
      tables.vaccination_records.find((r) => r.item_code === "opv-2")?.due_on,
    ).toBe(day(2));
    await card("10 weeks")
      .getByRole("button", { name: /Oral polio/ })
      .click();
    await shot("05-dose");
    await click("Clear");
    await expect(dialog).toHaveCount(0);
    expect(
      tables.vaccination_records.find((r) => r.item_code === "opv-2")?.due_on,
    ).toBeNull();
    await card("10 weeks")
      .getByRole("button", { name: /Oral polio/ })
      .click();
    const given = dialog.locator("form").filter({ hasText: "Given on" });
    await given.locator("input").fill(day(-1));
    await given.getByText("Save").click();
    await expect(dialog).toHaveCount(0);
    await click("Add a vaccine my doctor gave");
    await page.getByLabel("Vaccine name").fill("Example vaccine");
    await dialog.locator("input[type=date]").fill(day(-3));
    await click("Save");
    await expect(dialog).toHaveCount(0);
    expect(
      tables.vaccination_records.find((r) => r.schedule_version === "custom")
        ?.item_code,
    ).toMatch(/^custom-[a-f0-9-]{36}$/);
    expect(tables.reminders).toHaveLength(1);
    await page.reload();
    await page.getByText("Vaccines", { exact: true }).click();
    await page.getByText("Done (4)", { exact: true }).click();
    await expect(page.getByText("Example vaccine")).toBeVisible();
    await page.goto("/today");
    await expect(page.getByText(/^Vaccines · Oral polio/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Hand it off" })).toHaveCount(
      0,
    );
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
