"use server";
import { language } from "@/i18n/locales";
import { redirect } from "next/navigation";
import { client } from "@/lib/supabase/server";
export async function submit(form: FormData) {
  const lang = language(form.get("lang"));
  const sign = "/sign-in?lang=" + lang + "&state=";
  const supabase = await client(true);
  if (!supabase) redirect(sign + "offline");
  const email = String(form.get("email") || "").trim();
  const token = String(form.get("token") || "").trim();
  const verify = form.get("action") === "verify";
  if (!email || email.length > 254 || (verify && !/^\d{6,10}$/.test(token)))
    redirect(sign + "error");
  let ok: boolean;
  try {
    const result = verify
      ? await supabase.auth.verifyOtp({ email, token, type: "email" })
      : await supabase.auth.signInWithOtp({ email });
    ok = !result.error;
  } catch {
    ok = false;
  }
  redirect(
    !ok ? sign + "error" : verify ? "/account?lang=" + lang : sign + "sent",
  );
}
export async function logout(form: FormData) {
  const supabase = await client(true);
  if (supabase) await supabase.auth.signOut({ scope: "local" });
  redirect("/sign-in?lang=" + language(form.get("lang")));
}
