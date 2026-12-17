import { test, expect, chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { mockSession } from "./mockSession";
test.skip(
  !process.env.EFFECTS || process.env.MAAYA_REUSE === "1",
  "Opt-in local recordings only",
);
test("motion walkthrough", async () => {
  test.setTimeout(500000);
  const { server, tables, email } = await mockSession(false);
  const phase = process.env.EFFECTS!,
    active = phase === "after";
  if (!["before", "after", "reduced"].includes(phase))
    throw Error("Unknown recording phase");
  const folder = "docs/screenshots/round4b/" + phase;
  mkdirSync(folder, { recursive: true });
  const browser = await chromium.launch({
    args: [
      "--enable-unsafe-swiftshader",
      "--use-angle=swiftshader",
      "--enable-webgl",
    ],
  });
  const size = { width: 440, height: 850 };
  const context = await browser.newContext({
    viewport: size,
    reducedMotion: phase === "reduced" ? "reduce" : "no-preference",
    recordVideo: { dir: "test-results/film", size },
  });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "deviceMemory", { value: 8 });
    Object.defineProperty(navigator, "hardwareConcurrency", { value: 8 });
  });
  const page = await context.newPage();
  const pause = (t = 550) => page.waitForTimeout(t);
  const goto = async (path: string) => {
    await page.goto("http://127.0.0.1:3197" + path);
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await pause(350);
  };
  const shot = (name: string) =>
    page.screenshot({ path: folder + "/" + name + ".png" });
  const sections: [string, number, number][] = [];
  // Synchronize chapter boundaries to a visible pre-roll. The first captured
  // frame can lag browser creation on a busy machine.
  await page.setContent('<body style="background:black"></body>');
  await pause(2300);
  await page.evaluate(() => (document.body.style.background = "white"));
  const start = Date.now();
  await pause(500);
  let point = start;
  function begin() {
    point = Date.now();
  }
  async function end(name: string) {
    await pause(550);
    sections.push([name, (point - start) / 1000, (Date.now() - point) / 1000]);
    console.log("filmed", name);
  }
  const press = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const move = async (x: number, y: number) => {
    await page.mouse.move(x, y, { steps: 12 });
    await pause(350);
  };
  const film = page.video()!;
  try {
    await goto("/");
    if (active) {
      await page.mouse.move(41, 130);
      await page.locator("canvas[data-live]").waitFor({ timeout: 20000 });
    } else await expect(page.locator("canvas[data-live]")).toHaveCount(0);
    begin();
    await pause();
    await move(23, 340);
    await move(380, 450);
    await shot("cloth");
    await move(112, 330);
    await pause(700);
    await end("cloth");
    begin();
    for (let i = 0; i < 13; i++) {
      await page.mouse.wheel(0, 85);
      await pause(120);
      if (i === 5) await shot("thread");
    }
    await end("thread");
    await goto("/sign-up");
    await page.locator("[name=email]").fill(email);
    await press("Send code");
    await page.locator("[name=token]").fill("123456");
    await page.locator("form button").click();
    await page.locator("[name=name]").fill("Asha Rao");
    await page.locator("[name=stage]").last().check();
    await press("Continue");
    await page.waitForURL("**/today");
    tables.reminders.push({
      id: crypto.randomUUID(),
      title: "Read a story together",
      due_at: new Date(Date.now() + 1200000).toISOString(),
      completed_at: null,
    });
    tables.children.push({
      id: crypto.randomUUID(),
      display_name: "Aarav Rao",
      born_on: "2025-06-03",
    });
    await goto("/today");
    await page.locator(".threadCard").waitFor();
    begin();
    await move(18, 104);
    await move(421, 169);
    await shot("sky");
    await move(40, 120);
    await end("sky");
    async function edit(name: string) {
      begin();
      const edit = page
        .getByRole("button", { name: "Edit", exact: true })
        .first();
      const box = (await edit.boundingBox())!;
      await page.mouse.move(box.x + 13, box.y + 18);
      await page.mouse.down();
      await pause(300);
      await shot(name + "-press");
      await page.mouse.up();
      await page.locator(".sheet").waitFor();
      await pause();
      await shot(name + "-sheet");
      const b = (await page.locator(".sheet").boundingBox())!;
      await page.mouse.move(220, b.y + 12);
      await page.mouse.down();
      await page.mouse.move(220, b.y + 127, { steps: 10 });
      await pause(120);
      await page.mouse.move(220, b.y + 210, { steps: 6 });
      await page.mouse.up();
      await pause();
      if (!active) await page.keyboard.press("Escape");
      await expect(page.locator(".sheet")).toHaveCount(0);
      await end(name);
    }
    await edit("reminder");
    begin();
    await pause();
    await press("Mark done");
    await pause(150);
    await shot("knot");
    await page.locator("summary").last().waitFor();
    await pause(450);
    if (!(await page.locator(".done").isVisible()))
      await page.locator("main details summary").click();
    await end("knot");
    begin();
    await page.locator("nav a").nth(2).click();
    await page.locator(".kid").waitFor();
    await pause(500);
    await page.locator("nav a").nth(1).click();
    await page.locator(".choices").waitFor();
    await pause(500);
    await page.locator("nav a").nth(2).click();
    await page.locator(".kid").waitFor();
    await shot("tabs");
    await end("tabs");
    await edit("child");
    await goto("/for-me");
    begin();
    await pause();
    await page.getByRole("radio", { name: "Good" }).check();
    await pause();
    await press("Save check-in");
    await page.locator(".sheet").waitFor({ state: "hidden" });
    await pause(400);
    await shot("mood");
    await end("mood");
    await pause(2300);
    begin();
    await press("Write an entry");
    await page
      .locator("#body")
      .pressSequentially("A sunny walk in the garden.", { delay: 32 });
    await pause(400);
    await press("Save entry");
    await page.locator(".journalRow").waitFor();
    await pause();
    await shot("journal");
    await end("journal");
    if (phase !== "before") {
      await goto("/today");
      await page.locator(".daybreak").waitFor({ timeout: 10000 });
      begin();
      for (const [index, hour] of [8, 13, 18, 22].entries()) {
        await page.clock.setFixedTime(
          new Date(
            "2026-12-17T" + String(hour).padStart(2, "0") + ":00:00+05:30",
          ),
        );
        await page.evaluate(() =>
          document.dispatchEvent(new Event("visibilitychange")),
        );
        await expect(page.locator(".daybreak")).toHaveAttribute(
          "data-period",
          String(index),
        );
        await pause(650);
        await shot(["morning", "afternoon", "evening", "night"][index]);
      }
      await end("periods");
    }
  } finally {
    await context.close();
    await browser.close();
    server.closeAllConnections();
    server.close();
  }
  const video = await film.path();
  const encoder = process.env.FFMPEG_PATH || "ffmpeg";
  const probe = execFileSync(encoder, [
    "-v",
    "error",
    "-i",
    video,
    "-t",
    "4",
    "-vf",
    "scale=1:1,fps=25",
    "-pix_fmt",
    "gray",
    "-f",
    "rawvideo",
    "pipe:1",
  ]);
  const black = probe.findIndex((value) => value < 20);
  const white = probe.findIndex((value, i) => i > black && value > 235);
  if (black < 0 || white < 0) throw Error("Video sync missing");
  const offset = white / 25;
  console.log("Video pre-roll", offset);
  for (const [name, from, duration] of sections)
    execFileSync(process.env.FFMPEG_PATH || "ffmpeg", [
      "-loglevel",
      "error",
      "-y",
      "-ss",
      String(Math.max(0, from + offset - 0.2)),
      "-i",
      video,
      "-t",
      String(duration + 0.45),
      "-pix_fmt",
      "yuv420p",
      "-c:v",
      "libx264",
      "-crf",
      "19",
      "-preset",
      "veryfast",
      "-movflags",
      "+faststart",
      folder + "/" + name + ".mp4",
    ]);
});
