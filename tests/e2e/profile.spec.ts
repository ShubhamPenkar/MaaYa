import { chromium, test, expect } from "@playwright/test";
test.skip(!process.env.PROFILE_CLOTH, "Opt-in GPU checks");
test("static budget and 4x profile", async () => {
  test.setTimeout(140000);
  const b = await chromium.launch({
    args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
  });
  try {
    for (const mode of [
      "live",
      "reduced",
      "save",
      "memory",
      "cores",
      "webgl",
    ]) {
      const p = await b.newPage({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        reducedMotion: mode === "reduced" ? "reduce" : "no-preference",
      });
      p.on("pageerror", (e) => console.log("client", e.message.slice(0, 90)));
      const session = await p.context().newCDPSession(p);
      await session.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await p.addInitScript((mode) => {
        Object.defineProperty(navigator, "hardwareConcurrency", {
          value: mode === "cores" ? 4 : 8,
        });
        Object.defineProperty(navigator, "deviceMemory", {
          value: mode === "memory" ? 4 : 8,
        });
        if (mode === "save")
          Object.defineProperty(
            (navigator as Navigator & { connection: object }).connection,
            "saveData",
            { value: true },
          );
        if (mode === "webgl") {
          const original = HTMLCanvasElement.prototype.getContext;
          Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
            value: function (kind: string, ...args: unknown[]) {
              return kind.includes("webgl")
                ? null
                : Reflect.apply(original, this, [kind, ...args]);
            },
          });
        }
      }, mode);
      const requests: string[] = [];
      p.on("request", (r) => {
        if (r.url().includes("loom.mjs")) requests.push("scene");
      });
      await p.goto("http://127.0.0.1:3197/");
      await expect(p.locator(".cloth img")).toBeVisible();
      if (mode === "live") {
        await p.mouse.move(105, 140);
        await p
          .locator("canvas[data-live],.cloth[data-fallback]")
          .first()
          .waitFor({ state: "attached", timeout: 18000 });
        await p.waitForFunction(
          () =>
            document.querySelector(".cloth[data-fps],canvas[data-fps]") !==
            null,
          null,
          { timeout: 18000 },
        );
        await p.waitForTimeout(500);
        const stats = await p.evaluate(() => {
          const host = document.querySelector<HTMLElement>(".cloth")!,
            canvas = host.querySelector("canvas");
          return {
            fps: Number(host.dataset.fps ?? canvas?.dataset.fps),
            ratio: canvas ? canvas.width / canvas.clientWidth : null,
            poster: host.dataset.fallback === "fps" && !canvas,
          };
        });
        console.log("4x measured draws", stats);
        expect(stats.fps >= 45 || stats.poster).toBe(true);
        if (stats.ratio) expect(stats.ratio).toBeLessThanOrEqual(1.5);
        await p.screenshot({
          path: "docs/screenshots/round4b/after/profile.png",
        });
      } else {
        await p.mouse.move(50, 70);
        await p.waitForTimeout(2900);
        expect(requests).toEqual([]);
        await expect(p.locator("canvas")).toHaveCount(0);
        console.log(mode, "static, no 3D transfer");
      }
      await p.close();
    }
  } finally {
    await b.close();
  }
});
