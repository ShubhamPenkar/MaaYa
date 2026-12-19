import { defineConfig, devices } from "@playwright/test";
const reuse = process.env.MAAYA_REUSE === "1";
const baseURL = reuse ? "http://127.0.0.1:3000" : "http://127.0.0.1:3197";
const production = process.env.MAAYA_BUILD_TEST === "1";
function isolatedServer(port: number, siteKey = "") {
  return {
    command:
      "npm run " +
      (production ? "start" : "dev") +
      " -- --hostname 127.0.0.1 --port " +
      port,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "mock-publishable-key",
      SUPABASE_ALLOWED_ORIGIN: "",
      TURNSTILE_SITE_KEY: siteKey,
    },
    url: "http://127.0.0.1:" + port,
    timeout: 150000,
    stdout: "pipe" as const,
  };
}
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
    : [
        isolatedServer(3197),
        ...(production
          ? [
              isolatedServer(3198, "1x00000000000000000000AA"),
              isolatedServer(3199, "2x00000000000000000000AB"),
            ]
          : []),
      ],
});
