import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mockSession } from "./mockSession";
import { india } from "../../src/validation/reminders";
test.skip(process.env.MAAYA_REUSE === "1", "Isolated mock server only");
test("child vaccines: one private rolling reminder, given, doctor date and custom history", async ({
  page,
}) => {
  const { server, tables, email } = await mockSession(false);
  try {
    const day = (offset: number) =>
      india(Date.now() + 86400000 * offset).slice(0, 10);
    tables.children.push({
      id: randomUUID(),
      display_name: "Tara",
      born_on: day(-42),
    });
    await page.goto("/sign-in");
    await page.getByLabel("Email", { exact: true }).fill(email);
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    await click("Send code");
    await page.locator("[name=token]").fill("123456");
    await page.locator("form button").press("Enter");
    await page.waitForURL("**/preferences*");
    await page.goto("/my-little-one");
    await page.getByText("Vaccines", { exact: true }).click();
    await click("Remind me");
    await expect(
      page.getByRole("status").filter({ hasText: "Reminder set" }),
    ).toBeVisible();
    expect(tables.reminders[0]).toMatchObject({
      source: "vaccination",
      template_key: "opv-1",
      care_plan_id: tables.care_plans[0].id,
    });
    const id = tables.reminders[0].id;
    const article = (name: string) =>
      page.getByRole("article", { name, exact: true });
    async function save(date: string) {
      await page.getByRole("dialog").locator("input[type=date]").fill(date);
      await click("Save changes");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
    await article("Oral polio (bOPV) · 1").getByText("Mark given").click();
    await save(day(-1));
    expect(tables.reminders[0]).toMatchObject({ id, template_key: "penta-1" });
    await article("Pentavalent · 1").getByText("Edit due date").click();
    await save(day(2));
    expect(
      tables.vaccination_records.find((r) => r.item_code === "penta-1")?.due_on,
    ).toBe(day(2));
    await click("Add a vaccine my doctor gave");
    await page.getByLabel("Vaccine name").fill("Example vaccine");
    await save(day(-3));
    expect(
      tables.vaccination_records.find((r) => r.schedule_version === "custom")
        ?.item_code,
    ).toMatch(/^custom-[a-f0-9-]{36}$/);
    expect(tables.reminders).toHaveLength(1);
    await page.reload();
    await page.getByText("Vaccines", { exact: true }).click();
    await page.getByText("Done (2)", { exact: true }).click();
    await expect(article("Example vaccine")).toBeVisible();
    await page.goto("/today");
    await expect(page.getByText(/Vaccines · Fractional IPV/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Hand it off" })).toHaveCount(
      0,
    );
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
