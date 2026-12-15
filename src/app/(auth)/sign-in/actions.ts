"use server";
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
  try {
    if (!prev.email) {
      const { error } = await db.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: signup === true },
      });
      return error ? failure : { email, error: false };
    }
    const { error } = await db.auth.verifyOtp({ email, token, type: "email" });
    if (error) return failure;
  } catch {
    return failure;
  }
  redirect((signup ? "/preferences" : "/account") + "?lang=" + lang);
}
export async function logout(form: FormData) {
  const supabase = await client(true);
  if (supabase) await supabase.auth.signOut({ scope: "local" });
  redirect("/sign-in?lang=" + language(form.get("lang")));
}
