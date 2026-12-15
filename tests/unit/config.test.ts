import { expect, it } from "vitest";
import { config } from "../../src/lib/supabase/config";
it("only accepts loopback or an explicitly approved exact Supabase origin", () => {
  const good = "https://" + "a".repeat(20) + ".supabase.co";
  const check = (url: string, origin?: string) =>
    config({
      NODE_ENV: "test",
      NEXT_PUBLIC_SUPABASE_URL: url,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test",
      SUPABASE_ALLOWED_ORIGIN: origin,
    });
  expect(check(good)).toBeNull();
  expect(check(good, good)).toBeTruthy();
  expect(check(good + ".example.org", good)).toBeNull();
  expect(check("http://127.0.0.1:54321")).toBeTruthy();
});
