import { expect, it, vi } from "vitest";
const { send, verify, lookup } = vi.hoisted(() => ({
  lookup: vi.fn(),
  send: vi.fn(),
  verify: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  client: async () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: lookup }) }) }),
    auth: { signInWithOtp: send, verifyOtp: verify },
  }),
}));
vi.mock("@/i18n/locales", () => ({ language: (v: string) => v || "en" }));
vi.mock("@/i18n/routes", () => ({
  path: (lang: string) => "/" + lang + "/today",
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw Error(url);
  },
}));
import { submit } from "../../src/app/(auth)/sign-in/actions";
for (const signup of [true, false]) {
  it(
    signup
      ? "signup permits account creation and opens profile"
      : "sign-in never creates a user",
    async () => {
      const form = new FormData();
      const email = "demo@example.invalid";
      form.set("email", email);
      send.mockResolvedValueOnce({ error: null });
      const result = await submit(signup, { email: "", error: false }, form);
      expect(send).toHaveBeenLastCalledWith({
        email,
        options: { shouldCreateUser: signup },
      });
      expect(result).toEqual({ email, error: false });
      form.set("token", "123456");
      verify.mockResolvedValueOnce({
        data: { user: { id: "demo" } },
        error: null,
      });
      lookup.mockResolvedValueOnce({ data: signup ? null : { locale: "mr" } });
      await expect(submit(signup, result, form)).rejects.toThrow(
        signup ? "/preferences?lang=en" : "/mr/today",
      );
      expect(verify).toHaveBeenLastCalledWith({
        email,
        token: "123456",
        type: "email",
      });
    },
  );
}
it("does not expose email eligibility on either form", async () => {
  for (const mode of [true, false]) {
    const form = new FormData();
    form.set("email", "test@example.invalid");
    send.mockResolvedValueOnce({ error: { message: "denied" } });
    expect(await submit(mode, { email: "", error: false }, form)).toEqual({
      email: "test@example.invalid",
      error: false,
    });
  }
});
