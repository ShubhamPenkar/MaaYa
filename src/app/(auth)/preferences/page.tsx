import Link from "next/link";
import { client } from "@/lib/supabase/server";
import { isLocale } from "@/i18n/locales";
import { redirect } from "next/navigation";
async function save(form: FormData) {
  "use server";
  const db = await client(true);
  if (!db) redirect("/sign-in");
  const user = (await db.auth.getUser()).data.user;
  if (!user) redirect("/sign-in");
  const name = String(form.get("name") || "").trim();
  const locale = form.get("lang");
  const stages = ["planning", "pregnant", "parent"].filter((s) =>
    form.getAll("stage").includes(s),
  );
  if (!isLocale(locale) || !name || name.length > 80 || !stages.length)
    redirect("/preferences?state=invalid");
  const { error } = await db
    .from("profiles")
    .upsert(
      { user_id: user.id, display_name: name, locale, stages },
      { onConflict: "user_id" },
    );
  redirect(
    error
      ? "/preferences?state=error"
      : "/preferences?state=saved&lang=" + locale,
  );
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ state?: string; lang?: string }>;
}) {
  const { state, lang } = await searchParams;
  const db = await client();
  const user = db ? (await db.auth.getUser()).data.user : null;
  const profile =
    db && user
      ? (
          await db
            .from("profiles")
            .select("display_name,locale,stages")
            .eq("user_id", user.id)
            .maybeSingle()
        ).data
      : null;
  const locale = isLocale(lang) ? lang : profile?.locale || "en";
  return (
    <main>
      <a href={"/" + locale}>← MaaYa</a>
      <h1>Your profile</h1>
      <p>
        {user
          ? "Select all stages that apply."
          : "Preview only. Sign in before entering personal details to save."}
      </p>
      {state === "error" && (
        <p role="alert">
          Could not save. Check your connection or database setup.
        </p>
      )}
      {state === "invalid" && (
        <p role="alert">Enter a name and select at least one stage.</p>
      )}
      {user && profile && state === "saved" && (
        <p role="status">Profile saved.</p>
      )}
      <form action={save}>
        <label>
          Name
          <input
            required
            name="name"
            maxLength={80}
            defaultValue={profile?.display_name}
          />
        </label>
        <label>
          Language
          <select name="lang" defaultValue={locale}>
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
            <option value="mr">मराठी</option>
          </select>
        </label>
        <fieldset>
          <legend>Motherhood stage · select all that apply</legend>
          {["planning", "pregnant", "parent"].map((s) => (
            <label key={s}>
              <input
                type="checkbox"
                name="stage"
                value={s}
                defaultChecked={profile?.stages?.includes(s)}
              />
              {s[0].toUpperCase() + s.slice(1)}
            </label>
          ))}
        </fieldset>
        {user ? (
          <button>Save profile</button>
        ) : (
          <Link className="primary" href="/sign-in">
            Sign in to save
          </Link>
        )}
      </form>
    </main>
  );
}
