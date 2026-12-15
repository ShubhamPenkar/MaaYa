import { defineConfig, devices } from "@playwright/test";
const reuse = process.env.MAAYA_REUSE === "1";
const baseURL = reuse ? "http://127.0.0.1:3000" : "http://127.0.0.1:3197";
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  use: { baseURL },
  projects: [
    { name: "Edge", use: { ...devices["Desktop Edge"], channel: "msedge" } },
    {
      name: "Mobile Chromium",
      use: { ...devices["Pixel 7"], browserName: "chromium" },
    },
  ],
  webServer: reuse
    ? undefined
    : {
        command: "npm run dev -- --hostname 127.0.0.1 --port 3197",
        url: baseURL,
        timeout: 150000,
        stdout: "pipe",
      },
});
