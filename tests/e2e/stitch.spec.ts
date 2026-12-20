import { test, expect, type Locator } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mockSession } from "./mockSession";

test.skip(process.env.MAAYA_REUSE === "1", "Only use mock sessions");
test("stitch cards, visible polling, notifications and helper navigation", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  const mobile = info.project.name === "Mobile Chromium";
  await page.setViewportSize(
    mobile ? { width: 375, height: 812 } : { width: 1366, height: 900 },
  );
  const { server, tables, email } = await mockSession(false);
  const helper = "54de874b-00c1-4953-bc94-98d0cbcb6c31",
    kid = randomUUID(),
    rem = randomUUID(),
    id = randomUUID();
  const now = Date.now();
  const iso = (mins: number) => new Date(now + mins * 60000).toISOString();
  const grant = {
    id,
    caregiver_id: helper,
    child_id: kid,
    child_alias: "Tara",
    deadline: iso(1440),
    expires_at: iso(3000),
    revoked_at: null as string | null,
  };
  const task = {
    id: randomUUID(),
    reminder_id: rem,
    invite_id: id,
    status: "assigned",
    public_title: "Buy diapers",
    due_at: iso(125),
    accepted_at: null as string | null,
    completed_at: null as string | null,
  };
  tables.children.push({ id: kid, display_name: "Tara", born_on: null });
  tables.reminders.push({
    id: rem,
    title: "Buy diapers",
    completed_at: null,
    due_at: task.due_at,
  });
  tables.caregivers.push({
    id: helper,
    alias: "Sasha",
    relationship: "sibling",
    locale: "en",
  });
  tables.caregiver_invites.push(grant);
  tables.task_assignments.push(task);
  for (const [kind, side, mins] of [
    ["feed", "left", 5],
    ["feed", "right", 10],
    ["feed", "bottle", 22],
    ["nappy", null, 30],
    ["sleep", null, 125],
  ] as const)
    tables.care_events.push({
      id: randomUUID(),
      kind,
      side,
      started_at: iso(-mins),
      ended_at: kind === "sleep" ? iso(-46) : null,
      child_id: kid,
      invite_id: id,
    });
  async function shot(name: string, el: Locator) {
    await expect(el).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    expect(
      await el.evaluate((node) => node.scrollWidth <= node.clientWidth + 1),
    ).toBe(true);
    if (process.env.STITCH_SHOTS)
      await el.screenshot({
        path:
          "docs/screenshots/round6h/" +
          (mobile ? "375" : "desktop") +
          "-" +
          name +
          ".png",
        scale: "css",
        animations: "disabled",
        style: "header,nav,.fab{visibility:hidden!important}",
      });
  }
  const card = page.locator(".helperCard");
  const samples: Record<string, string> = {};
  async function check(state: string, label: string) {
    const status = card.locator(".helperTask [data-stitch=" + state + "]");
    await expect(status).toHaveAttribute("aria-label", label);
    await expect(status.getByText(label, { exact: true })).toBeVisible();
    await expect(status.locator(".stitchRail")).toBeVisible();
    await expect(page.locator(".taskToast")).toHaveCount(0);
    const expected =
      state === "assigned"
        ? 0
        : state === "accepted"
          ? 0.5
          : state === "done"
            ? 1
            : state === "ended"
              ? 0.3
              : 0.62;
    await expect
      .poll(() =>
        status
          .locator(".sewn")
          .evaluate(
            (node) => new DOMMatrix(getComputedStyle(node).transform).d,
          ),
      )
      .toBeCloseTo(expected, 2);
    await expect(card.locator(":scope > .stitchStatus")).toHaveCount(0);
    await expect(card.locator(".linkChip")).toHaveText(
      state === "waiting"
        ? "Pending"
        : state === "ended"
          ? "Expired"
          : "Active",
    );
    await expect(status.locator(".stitchRail")).toHaveCSS("width", "4px");
    await shot(state, card);
    samples[state] = await status.evaluate(
      (el) => el.closest(".helperTask")!.outerHTML,
    );
  }
  try {
    await page.goto("/sign-in");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByRole("button", { name: "Send code" }).click();
    await page.locator("[name=token]").fill("123456");
    await page.locator("form button").press("Enter");
    await page.waitForURL("**/preferences*");

    await page.goto("/today");
    const link = page.getByRole("link", { name: /Sasha · 1/ });
    await expect(link).toBeVisible();
    await expect(
      page.locator(".threadCard [data-stitch=assigned]"),
    ).toBeVisible();
    await shot("today", page.locator("main"));
    await link.click();
    await expect(card).toBeFocused();
    await check("assigned", "Assigned");
    task.status = "accepted";
    task.accepted_at = iso(-5);

    await expect(page.locator(".taskToast")).toHaveText(
      "Sasha accepted ‘Buy diapers’",
      { timeout: 26000 },
    );

    await check("accepted", "Accepted");
    await expect(card.locator(".helperTask .needle .helperInitial")).toHaveText(
      "S",
    );
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        value: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    task.status = "done";
    task.completed_at = iso(0);
    const posts: string[] = [];
    page.on("request", (r) => {
      if (r.method() === "POST") posts.push(r.url());
    });
    // Stay hidden for one full polling period.
    await page.waitForTimeout(20500);
    expect(posts).toHaveLength(0);
    await expect(
      card.locator(".helperTask [data-stitch=accepted]"),
    ).toBeVisible();
    await page.evaluate(() => {
      Reflect.deleteProperty(document, "hidden");
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(page.locator(".taskToast")).toHaveText(
      "Sasha finished ‘Buy diapers’",
    );

    const history = card.locator(".helperDone");
    await expect(history.locator("summary")).toHaveText("Done (1)");
    await expect(history.locator(".helperTask")).toBeHidden();
    await shot("collapsed", card);
    await history.locator("summary").click();
    await expect(history.locator("button")).toHaveCount(0);
    await expect(history.locator(".taskGlyph")).toBeVisible();
    await check("done", "Done");
    await expect(card.locator(".helperTask .threadKnot")).toBeVisible();
    for (const [title, mins] of [
      ["Oldest", -120],
      ["Expired", -1441],
      ["Middle", -60],
    ] as const) {
      tables.task_assignments.push({
        ...task,
        id: randomUUID(),
        reminder_id: randomUUID(),
        public_title: title,
        completed_at: iso(mins),
      });
    }
    await page.getByRole("button", { name: "Refresh" }).click();
    await expect(history.locator("summary")).toHaveText("Done (3)");
    await expect(history.locator("strong")).toHaveText([
      "Buy diapers",
      "Middle",
      "Oldest",
    ]);
    expect(tables.task_assignments).toHaveLength(4);
    tables.task_assignments.splice(1);
    await page.emulateMedia({ reducedMotion: "reduce" });
    tables.task_assignments[0] = {
      ...task,
      id: randomUUID(),
      status: "assigned",
      accepted_at: null,
    };
    grant.revoked_at = iso(-2);
    tables.caregiver_invites.unshift({
      ...grant,
      id: randomUUID(),
      expires_at: null,
      revoked_at: null,
    });
    await page.getByRole("button", { name: "Refresh" }).click();
    await check("waiting", "Waiting for Sasha to open the new link");
    tables.caregiver_invites[0].deadline = iso(-2);
    await page.getByRole("button", { name: "Refresh" }).click();
    await check("ended", "Link ended — reassign");
    // Arrange copies of rendered task cards only in this isolated visual test.
    await page.evaluate(
      ({ samples, mobile }) => {
        const grid = document.createElement("section");
        grid.id = "state-grid";
        grid.className = "village";
        grid.style.cssText =
          "display:grid;grid-template-columns:repeat(" +
          (mobile ? 2 : 5) +
          ", minmax(0,1fr));align-items:start;gap:10px;padding:10px;background:var(--paper);width:100%;";
        for (const state of [
          "assigned",
          "accepted",
          "waiting",
          "ended",
          "done",
        ]) {
          grid.insertAdjacentHTML("beforeend", samples[state]);
        }
        document.body.append(grid);
      },
      { samples, mobile },
    );
    const grid = page.locator("#state-grid");
    await expect(grid.locator(".helperTask")).toHaveCount(5);
    const fills = await grid
      .locator(".stitchStatus")
      .evaluateAll((nodes) =>
        nodes.map((n) => getComputedStyle(n, "::before").backgroundColor),
      );
    expect(new Set(fills).size).toBe(5);
    await expect(grid).toHaveCSS("width", mobile ? "375px" : "1366px");
    await shot("grid", grid);
    await page.goto("/my-little-one");
    await expect(page.locator(".careThread li")).toHaveCount(5);
    await expect(page.locator(".careThread")).toContainText("1 h 19 m");
    await shot("log", page.locator(".childCard"));
  } finally {
    server.close();
  }
});
