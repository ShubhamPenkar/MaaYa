"use server";
import { redirect } from "next/navigation";
import { client } from "@/lib/supabase/server";
export async function submit(form: FormData) {
  const supabase = await client(true);
  if (!supabase) redirect("/sign-in?state=offline");
  const email = String(form.get("email") || "").trim();
  const token = String(form.get("token") || "").trim();
  const verify = form.get("action") === "verify";
  if (!email || email.length > 254 || (verify && !/^\d{6,10}$/.test(token)))
    redirect("/sign-in?state=error");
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
    !ok ? "/sign-in?state=error" : verify ? "/account" : "/sign-in?state=sent",
  );
}
export async function logout() {
  const supabase = await client(true);
  if (supabase) await supabase.auth.signOut({ scope: "local" });
  redirect("/sign-in");
}
