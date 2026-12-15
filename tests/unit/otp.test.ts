import { expect, it, vi } from "vitest";
const { send, verify } = vi.hoisted(() => ({ send: vi.fn(), verify: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  client: async () => ({ auth: { signInWithOtp: send, verifyOtp: verify } }),
}));
vi.mock("@/i18n/locales", () => ({ language: () => "en" }));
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
      verify.mockResolvedValueOnce({ error: null });
      await expect(submit(signup, result, form)).rejects.toThrow(
        signup ? "/preferences?lang=en" : "/account?lang=en",
      );
      expect(verify).toHaveBeenLastCalledWith({
        email,
        token: "123456",
        type: "email",
      });
    },
  );
}
