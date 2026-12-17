import subsetFont from "subset-font";
import { build, transform } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const dest = "public/start";
mkdirSync(dest, { recursive: true });
const { outputFiles } = await build({
  entryPoints: ["scripts/render-landing.tsx"],
  platform: "node",
  bundle: true,
  write: false,
  format: "cjs",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  external: ["react", "react/*", "react-dom/*"],
});
mkdirSync("node_modules/.cache", { recursive: true });
writeFileSync("node_modules/.cache/landing.cjs", outputFiles[0].contents);
const pages = require("../node_modules/.cache/landing.cjs").pages;
const base = readFileSync("src/app/globals.css", "utf8")
  .replace(
    '@import "tailwindcss";',
    readFileSync("node_modules/tailwindcss/preflight.css", "utf8"),
  )
  .replace("@theme static", ":root");
const html = pages();
const glyphs =
  html.map(({ markup }) => markup.replace(/<[^>]+>/g, " ")).join(" ") +
  "Enable tilt झुकाव चालू करें कल सक्षम करा";
let fonts = "";
for (const [font, weight, file] of [
  [
    "Baloo",
    "400 800",
    "@fontsource-variable/baloo-2/files/baloo-2-latin-wght-normal",
  ],
  [
    "BalooIndic",
    "400 800",
    "@fontsource-variable/baloo-2/files/baloo-2-devanagari-wght-normal",
  ],
  ...["latin", "devanagari"].flatMap((l) =>
    [400, 600].map((w) => [
      l === "latin" ? "Mukta" : "MuktaIndic",
      w,
      "@fontsource/mukta/files/mukta-" + l + "-" + w + "-normal",
    ]),
  ),
]) {
  const name = file.split("/").pop() + ".woff2";
  const data = await subsetFont(
    readFileSync("node_modules/" + file + ".woff2"),
    glyphs,
    { targetFormat: "woff2" },
  );
  writeFileSync(dest + "/" + name, data);
  fonts +=
    "@font-face{font-family:" +
    font +
    ";font-weight:" +
    weight +
    ";font-display:swap;src:url(/start/" +
    name +
    ") format('woff2')}";
}
const small =
  "data:image/webp;base64," +
  readFileSync("public/cloth-small.webp").toString("base64");
const css = await transform(
  fonts +
    ":root{--heading:Baloo;--headingIndic:BalooIndic;--body:Mukta;--bodyIndic:MuktaIndic}" +
    base,
  { loader: "css", minify: true },
);
for (const { lang, markup } of html) {
  writeFileSync(
    dest + "/" + lang + ".html",
    `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>MaaYa</title><meta name="theme-color" content="#24305E"><link rel="manifest" href="/manifest.json"><link rel="icon" href="/icon-192.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><style>${css.code}</style></head><body>${markup.replace("/cloth-small.webp", small)}<script type="module" src="/start/boot.js"></script></body></html>`,
  );
}
await build({
  entryPoints: { boot: "scripts/start.ts" },
  format: "esm",
  bundle: true,
  minify: true,
  splitting: true,
  outdir: dest,
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
});
