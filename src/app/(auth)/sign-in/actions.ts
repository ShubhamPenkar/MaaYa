"use server";
import { path } from "@/i18n/routes";
import { language } from "@/i18n/locales";
import { redirect } from "next/navigation";
import { client } from "@/lib/supabase/server";
type EmailState = { email: string; error: boolean; retry?: number };
export async function submit(
  signup: boolean,
  prev: EmailState,
  form: FormData,
): Promise<EmailState> {
  const lang = language(form.get("lang"));
  const db = await client(true);
  const email = prev.email || String(form.get("email") || "").trim();
  const token = String(form.get("token") || "").trim();
  const failure = { email: prev.email, error: true };
  if (
    !db ||
    !email ||
    email.length > 254 ||
    (prev.email && !/^\d{6,10}$/.test(token))
  )
    return failure;
  let destination = "/preferences?lang=" + lang;
  try {
    if (!prev.email) {
      const required = !!process.env.TURNSTILE_SITE_KEY;
      const proof = form.get("captchaToken");
      const captchaToken =
        required && typeof proof === "string" ? proof.trim() : undefined;
      const retry = { ...failure, retry: (prev.retry ?? 0) + 1 };
      if (required && (!captchaToken || captchaToken.length > 2048))
        return retry;
      const { error } = await db.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: signup === true,
          ...(captchaToken ? { captchaToken } : {}),
        },
      });
      if (required && error?.code === "captcha_failed") return retry;
      return { email, error: false };
    }
    const { data, error } = await db.auth.verifyOtp({
      email,
      token,
      type: "email",
    });
    if (error || !data.user) return failure;
    const profile = await db
      .from("profiles")
      .select("locale")
      .eq("user_id", data.user.id)
      .maybeSingle();
    if (profile.error) destination = "/account?lang=" + lang;
    else if (profile.data) destination = path(language(profile.data.locale), 0);
  } catch {
    return prev.email ? failure : { email, error: false };
  }
  redirect(destination);
}
export async function logout(form: FormData) {
  const supabase = await client(true);
  if (supabase) await supabase.auth.signOut({ scope: "local" });
  redirect(path(language(form.get("lang")), 0));
}
