import { test, expect } from "@playwright/test";
import { mockSession } from "./mockSession";
test.skip(
  process.env.MAAYA_REUSE === "1",
  "Only exercise mocked OTP against the isolated test app",
);
test("mock OTP → check-in and journal CRUD → reminder and child CRUD → onboarding → mixed Today → edit → sign out → returning user", async ({
  page,
}) => {
  test.setTimeout(600000);
  const { server, tables, email, wasSent } = await mockSession();
  try {
    async function login(path: string) {
      await page.goto(path);
      await page.getByLabel("Email", { exact: true }).fill(email);
      await page.getByRole("button", { name: "Send code" }).press("Enter");
      await expect(page.locator("main > [role=status]")).toContainText(
        "If that email can be used",
      );
      expect(wasSent()).toBeTruthy();
      await page.locator("[name=token]").fill("123456");
      await page.locator("form button").press("Enter");
    }
    await login("/sign-up");
    await expect(
      page.getByRole("heading", { name: "Set up your profile" }),
    ).toBeVisible();
    await page.getByLabel("Name", { exact: true }).fill("Asha Rao");
    await page.getByLabel("Planning", { exact: true }).press("Space");
    await page.getByLabel("Parent", { exact: true }).press("Space");
    await page.getByRole("button", { name: "Continue" }).press("Enter");
    await expect(page).toHaveURL("/today");
    await expect(page.locator("main > [role=status]")).toContainText(
      "Profile saved",
    );
    await expect(page.getByRole("heading", { name: /Asha/ })).toBeVisible();
    await expect(page.locator(".timeline")).toContainText("planning visit");
    await expect(page.locator(".timeline")).toContainText(
      "Read a story together",
    );
    await expect(page.locator(".actions")).toHaveCount(0);
    await expect(page.locator(".now time")).toBeVisible();
    await expect(page.locator(".ghost")).toHaveCount(3);
    await expect(page.locator(".daybreak")).toContainText("Nothing scheduled");
    await page.getByRole("button", { name: "Language", exact: true }).click();
    await expect(page.getByRole("dialog").getByRole("link")).toHaveCount(3);
    await page.keyboard.press("Escape");
    await page.reload();
    await expect(page.getByText("Profile saved.")).not.toBeVisible();
    const records = page.locator(".records, .sheet");
    const press = async (name: string) =>
      (async () => {
        const button = page.getByRole("button", { name, exact: true });
        await expect(button).toBeEnabled();
        await button.press("Enter");
      })();
    await records
      .getByRole("button", { name: /planning visit/ })
      .first()
      .click();
    await expect(records.getByLabel("Title")).toHaveValue(/planning visit/);
    await press("Cancel");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await press("Add a reminder");
    await expect(page.locator(".sheet input").first()).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(page.locator(".dismiss")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await press("Add a reminder");
    await press("Save reminder");
    await expect(records.getByLabel("Title")).toBeFocused();
    await records.getByLabel("Title").fill("Fictional garden walk");
    await records.locator("input[type=date]").fill("2099-01-15");
    await records.locator("input[type=time]").fill("10:30");
    await press("Save reminder");
    await expect(records.getByRole("alert")).toContainText("try again");
    await press("Save reminder");
    await expect(
      records.getByRole("group", { name: "Fictional garden walk" }),
    ).toBeVisible();
    await press("Mark done");
    await expect(records.locator("summary")).toContainText("Done today (1)");
    await records.locator("summary").click();
    await press("Undo");
    await press("Edit");
    await records.getByLabel("Title").fill("Fictional garden picnic");
    await press("Save reminder");
    await expect(records.getByText("Fictional garden picnic")).toBeVisible();
    await press("Delete");
    await expect(records.locator(".undo")).toBeVisible();
    expect(tables.reminders[0].deleted_at).toBeTruthy();
    const original = tables.reminders[0].id;
    await records.locator(".undo button").click();
    await expect(records.getByText("Fictional garden picnic")).toBeVisible();
    expect(tables.reminders[0]).toMatchObject({
      id: original,
      deleted_at: null,
    });
    await page.reload();
    await press("Delete");
    await expect(records.locator(".undo")).toBeVisible();
    await expect(records.locator(".undo")).toHaveCount(0);
    await expect(records.getByText("Fictional garden picnic")).toHaveCount(0);
    tables.reminders.push({
      id: crypto.randomUUID(),
      title: "Old walk",
      due_at: "2021-01-01T21:00:00Z",
      completed_at: null,
    });
    await page.reload();
    await press("Edit");
    await expect(records.locator("input[type=date]")).toHaveValue("2021-01-02");
    await records.getByLabel("Title").fill("Old picnic");
    await press("Save reminder");
    await expect(records.getByText("Old picnic")).toBeVisible();
    expect(tables.reminders[1].due_at).toBe("2021-01-01T21:00:00Z");
    await press("Delete");
    await expect(records.locator(".undo")).toBeVisible();
    const response = await page.goto("/for-me");
    expect(response?.headers()["cache-control"]).toContain("no-store");
    await records.getByRole("radio", { name: "Very low" }).press("Space");
    await expect(records.locator("aside a")).toHaveAttribute(
      "href",
      "tel:14416",
    );
    await records.locator("#note").fill("Fictional note");
    await press("Save check-in");
    await expect(records.getByText("Check-in saved")).toBeVisible();
    expect(tables.mood_entries).toHaveLength(1);
    expect(tables.mood_entries[0]).toMatchObject({
      mood: 1,
      note: "Fictional note",
    });
    await records.getByRole("radio", { name: "Good" }).press("Space");
    await expect(records.locator("aside")).toHaveCount(0);
    await press("Update check-in");
    await expect(records.getByText("Check-in saved")).toBeVisible();
    expect(tables.mood_entries).toHaveLength(1);
    expect(tables.mood_entries[0].mood).toBe(4);
    await page.reload();
    await expect(records.getByRole("radio", { name: "Good" })).toBeChecked();
    await expect(records.locator(".strip li")).toHaveCount(14);
    await records.locator(".strip button").last().click();
    await expect(records.locator(".historyDetail")).toContainText("Good");
    await press("Write");
    await press("Save entry");
    await expect(records.locator("#body")).toBeFocused();
    await records.locator("#body").fill("Fictional journal\nSecond line");
    await press("Save entry");
    await expect(records.locator(".journalRow")).toContainText(
      "Fictional journal",
    );
    await expect(records.locator(".journalRow")).not.toContainText(
      "Second line",
    );
    await page.reload();
    await records.locator(".journalRow").press("Enter");
    await expect(records.getByText(/Second line/)).toBeVisible();
    await press("Edit");
    await records.locator("#body").fill("Fictional revision");
    await press("Save entry");
    await expect(records.locator(".journalRow")).toContainText(
      "Fictional revision",
    );
    expect(tables.journals[0].updated_at).toBeTruthy();
    expect(
      await page.evaluate(async () => {
        if (JSON.stringify(localStorage).includes("Fictional")) return false;
        if ((await indexedDB.databases()).length) return false;
        for (const name of await caches.keys())
          for (const req of await (await caches.open(name)).keys())
            if (req.url.includes("/for-me")) return false;
        return true;
      }),
    ).toBe(true);
    await records.locator(".journalRow").click();
    await press("Delete");
    await press("Cancel");
    await press("Delete");
    await press("Yes, delete");
    await expect(records.getByText("Entry deleted")).toBeVisible();
    expect(tables.journals).toHaveLength(0);
    for (const [locale, title] of [
      ["hi", "मेरी डायरी"],
      ["mr", "माझी डायरी"],
    ]) {
      await page.goto("/" + locale + "/for-me");
      await expect(records.getByRole("heading", { name: title })).toBeVisible();
      await expect(records.getByRole("radio")).toHaveCount(5);
    }
    await page.goto("/my-little-one");
    await press("Add your child");
    await records.locator("#display_name").fill("Fictional Tara");
    await records.locator("#born_on").fill("2099-01-01");
    await press("Add child");
    await expect(records.locator("#born_on")).toBeFocused();
    await records.locator("#born_on").fill("2021-03-01");
    await press("Add child");
    await press("Edit");
    await expect(page.getByRole("dialog")).toHaveAccessibleName("Edit child");
    await records.locator("#display_name").fill("Fictional Ira");
    await records.locator("#born_on").fill("");
    await press("Save changes");
    await expect(records.getByText("Fictional Ira")).toBeVisible();
    await page.goto("/hi/my-little-one");
    await expect(records.getByText("बच्चा जोड़ें")).toBeVisible();
    await expect(records.getByText("Fictional Ira")).toBeVisible();
    await page.goto("/mr/my-little-one");
    await expect(records.getByText("मूल जोडा")).toBeVisible();
    await page.goto("/my-little-one");
    await press("Delete");
    await press("Cancel");
    await press("Delete");
    await press("Yes, delete");
    await expect(records.getByText("Fictional Ira")).toHaveCount(0);
    for (const [route, label] of [
      ["hi", "रिमाइंडर जोड़ें"],
      ["mr", "रिमाइंडर जोडा"],
    ]) {
      await page.goto("/" + route + "/today");
      await expect(
        records.getByRole("button", { name: label, exact: true }),
      ).toBeVisible();
    }
    await page.goto("/today");
    await expect(
      records.getByRole("button", { name: "Add a reminder", exact: true }),
    ).toBeVisible();
    await page.locator("header summary").click();
    await page.getByRole("link", { name: "Edit profile" }).click();
    await expect(
      page.getByRole("button", { name: "Save changes" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Cancel" }).click();
    await expect(page).toHaveURL("/today");
    await page.locator("header summary").click();
    await page.getByRole("link", { name: "Edit profile" }).click();
    await page.locator("select").selectOption("mr");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page).toHaveURL("/mr/today");
    await expect(page.locator("main > [role=status]")).toContainText(
      "प्रोफाइल जतन",
    );
    await page.locator("header summary").click();
    await page.locator("header form button").click();
    await expect(page.locator(".actions")).toBeVisible();
    await expect(page).toHaveURL("/mr");
    await expect(page.locator("header summary")).toHaveCount(0);
    await login("/sign-in");
    await expect(page).toHaveURL("/mr/today");
    await expect(page.locator("header summary")).toHaveAccessibleName("Asha");
    if (test.info().project.name === "Edge") {
      for (const width of [360, 1280])
        for (const prefix of ["", "/hi", "/mr"]) {
          await page.setViewportSize({ width, height: 860 });
          await page.goto(prefix + "/today");
          for (const [i, route] of [
            "today",
            "for-me",
            "my-little-one",
            "little-rewind",
            "my-village",
          ].entries()) {
            if (i) await page.locator("nav a").nth(i).click();
            await expect(page).toHaveURL(prefix + "/" + route);
            await expect(page.locator("main > h1")).toBeVisible();
            await expect(
              page.locator('nav a[aria-current="page"]'),
            ).toHaveCount(1);
            await expect(
              page.locator('nav a[aria-current="page"]'),
            ).toHaveAttribute("href", prefix + "/" + route);
            if (i < 3)
              await page.locator(".records[aria-busy=false]").waitFor();
            await page.evaluate(() => document.fonts.ready.then(() => true));
            const overflow = await page.evaluate(() => {
              const problems: string[] = [];
              if (document.documentElement.scrollWidth > innerWidth)
                problems.push("document");
              for (const el of document.querySelectorAll<HTMLElement>(
                "nav a,header a,.choices label,button",
              )) {
                const box = el.getBoundingClientRect(),
                  style = getComputedStyle(el);
                if (
                  !box.width ||
                  !box.height ||
                  el.closest("details:not([open])")
                )
                  continue;
                const horizontal = el.scrollWidth > el.clientWidth + 1,
                  vertical = el.scrollHeight > el.clientHeight + 1;
                if (
                  box.left < -1 ||
                  box.right > innerWidth + 1 ||
                  horizontal ||
                  (vertical && style.overflowY !== "visible")
                )
                  problems.push(
                    [
                      el.tagName,
                      el.className,
                      box.x,
                      box.width,
                      el.scrollWidth,
                      box.height,
                      el.scrollHeight,
                    ].join("/"),
                  );
                if (el.matches("nav a") && style.whiteSpace !== "nowrap")
                  problems.push("nav wrap");
              }
              return problems;
            });
            expect.soft(overflow, prefix + route + " " + width).toEqual([]);
          }
        }
    }
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
