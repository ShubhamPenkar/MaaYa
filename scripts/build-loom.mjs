/* global console */
import { build } from "esbuild";
import { gzipSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
// Fiber accepts a custom renderer. Exclude Three's unused default renderer.
const result = await build({
  entryPoints: ["scripts/loom.mjs"],
  bundle: true,
  format: "esm",
  platform: "browser",
  minify: true,
  write: false,
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [
    {
      name: "three-core",
      setup(b) {
        b.onResolve({ filter: /^three$/ }, () => ({
          path: "core",
          namespace: "thin",
        }));
        b.onLoad({ filter: /.*/, namespace: "thin" }, () => ({
          contents:
            'export * from "three/src/Three.Core.js"; export class WebGLRenderer{constructor(){throw Error("Supply the cloth renderer")}}',
          resolveDir: resolve("."),
        }));
      },
    },
  ],
});
const code = result.outputFiles[0].contents;
const size = gzipSync(code).byteLength;
console.log("3D ESM bytes", code.length, "gzipped", size);
if (size > 180000) throw Error("Cloth bundle exceeds 180 KB");
writeFileSync("public/loom.mjs", code);
