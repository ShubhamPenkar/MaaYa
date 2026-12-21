import Push from "@/modules/device/PushSettings";
import { enabled } from "@/modules/device/push";
import { viewer } from "@/lib/supabase/viewer";
import { cookies } from "next/headers";
import { path } from "@/i18n/routes";
import { getTranslations } from "next-intl/server";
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
    redirect(
      "/preferences?state=invalid&lang=" + (isLocale(locale) ? locale : "en"),
    );
  const { error } = await db
    .from("profiles")
    .upsert(
      { user_id: user.id, display_name: name, locale, stages },
      { onConflict: "user_id" },
    );
  if (error) redirect("/preferences?state=error&lang=" + locale);
  (await cookies()).set("maaya_saved", "1", {
    path: "/",
    sameSite: "lax",
    maxAge: 45,
  });
  redirect(path(locale, 0));
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ state?: string; lang?: string }>;
}) {
  const { state, lang } = await searchParams;
  const member = await viewer();
  const profile = member?.profile;
  const user = member?.user;
  const locale = isLocale(lang)
    ? lang
    : isLocale(profile?.locale)
      ? profile.locale
      : "en";
  const t = await getTranslations({ locale });
  if (member?.failed)
    return (
      <main>
        <p role="alert">{t("loadError")}</p>
        <Link href={path(locale, 0)}>{t("back")}</Link>
      </main>
    );
  return (
    <main>
      <h1>{t(profile ? "edit" : user ? "profile" : "profileTitle")}</h1>
      <p>{t(user ? "select" : "preview")}</p>
      {state === "error" && <p role="alert">{t("saveError")}</p>}
      {state === "invalid" && <p role="alert">{t("invalid")}</p>}

      <form action={save}>
        <fieldset disabled={!user} className="grid gap-4">
          <label>
            {t("name")}
            <input
              required
              name="name"
              maxLength={80}
              defaultValue={profile?.display_name ?? ""}
            />
          </label>
          <label>
            {t("language")}
            <select name="lang" defaultValue={locale}>
              <option value="en">{t("names.en")}</option>
              <option value="hi">{t("names.hi")}</option>
              <option value="mr">{t("names.mr")}</option>
            </select>
          </label>
          <fieldset>
            <legend>{t("stages")}</legend>
            {["planning", "pregnant", "parent"].map((s) => (
              <label key={s}>
                <input
                  type="checkbox"
                  name="stage"
                  value={s}
                  defaultChecked={profile?.stages?.includes(s)}
                />
                {t(s)}
              </label>
            ))}
          </fieldset>
        </fieldset>
        {user ? (
          <>
            <button>{t(profile ? "changes" : "continue")}</button>
            {profile && (
              <Link className="text-center underline" href={path(locale, 0)}>
                {t("cancel")}
              </Link>
            )}
          </>
        ) : (
          <Link className="primary" href={"/sign-in?lang=" + locale}>
            {t("signSave")}
          </Link>
        )}
      </form>
      {user && (
        <Push
          lang={locale}
          publicKey={enabled() ? process.env.VAPID_PUBLIC_KEY! : null}
        />
      )}
    </main>
  );
}
