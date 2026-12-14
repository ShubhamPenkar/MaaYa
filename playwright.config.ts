import { defineConfig, devices } from "@playwright/test";
const baseURL = "http://127.0.0.1:3197";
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
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3197",
    url: baseURL,
    timeout: 150000,
    stdout: "pipe",
  },
});
