import { defineConfig, devices } from "@playwright/test";
const reuse = process.env.MAAYA_REUSE === "1";
const baseURL = reuse ? "http://127.0.0.1:3000" : "http://127.0.0.1:3197";
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 60000,
  expect: { timeout: 12000 },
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
        command:
          process.env.MAAYA_BUILD_TEST === "1"
            ? "npm run start -- --hostname 127.0.0.1 --port 3197"
            : "npm run dev -- --hostname 127.0.0.1 --port 3197",
        env: {
          NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
          NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "mock-publishable-key",
          SUPABASE_ALLOWED_ORIGIN: "",
        },
        url: baseURL,
        timeout: 150000,
        stdout: "pipe",
      },
});
