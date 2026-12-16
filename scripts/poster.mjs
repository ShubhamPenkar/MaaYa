/* global window,document,console */
import { chromium } from "playwright";
import sharp from "sharp";
import { readFileSync } from "node:fs";
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e.message));
  await page.route("http://127.0.0.1:3281/**", (r) =>
    r.request().url().endsWith(".mjs")
      ? r.fulfill({
          contentType: "text/javascript",
          body: readFileSync("public/loom.mjs"),
        })
      : r.fulfill({
          contentType: "text/html",
          body: '<style>body{margin:0;background:#24305e}canvas{width:100vw;height:100vh}</style><canvas></canvas><script type="module">import{mount}from"/loom.mjs";window.view=await mount(document.querySelector("canvas"),true)</script>',
        }),
  );
  for (const [width, height, name] of [
    [1280, 560, "wide"],
    [480, 680, "small"],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("http://127.0.0.1:3281/");
    await page.locator("canvas[data-live]").waitFor({ timeout: 10000 });
    await sharp(await page.screenshot())
      .webp({ quality: 76 })
      .toFile("public/cloth-" + name + ".webp");
  }
} finally {
  await browser.close();
}
