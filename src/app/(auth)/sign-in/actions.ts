"use server";
import { path } from "@/i18n/routes";
import { language } from "@/i18n/locales";
import { redirect } from "next/navigation";
import { client } from "@/lib/supabase/server";
export async function submit(
  signup: boolean,
  prev: { email: string; error: boolean },
  form: FormData,
) {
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
      const { error } = await db.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: signup === true },
      });
      return error ? failure : { email, error: false };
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
    return failure;
  }
  redirect(destination);
}
export async function logout(form: FormData) {
  const supabase = await client(true);
  if (supabase) await supabase.auth.signOut({ scope: "local" });
  redirect("/sign-in?lang=" + language(form.get("lang")));
}
