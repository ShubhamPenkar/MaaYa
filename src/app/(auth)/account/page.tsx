import { viewer } from "@/lib/supabase/viewer";
import { getTranslations } from "next-intl/server";
import { language } from "@/i18n/locales";
import { redirect } from "next/navigation";
import { logout } from "../sign-in/actions";
export default async function Account({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const member = await viewer();
  if (!member) redirect("/sign-in");
  const locale = language((await searchParams).lang);
  const t = await getTranslations({ locale });
  const { profile, user } = member;
  return (
    <main>
      <h1>{t("account")}</h1>
      <section>
        <h2>{profile?.display_name}</h2>
        <p>{user.email}</p>
        <p>{profile?.stages.map((s) => t(s)).join(" · ")}</p>
      </section>
      {member.failed ? (
        <p role="alert">{t("loadError")}</p>
      ) : (
        <a className="primary" href={"/preferences?lang=" + locale}>
          {t(profile ? "edit" : "profile")}
        </a>
      )}
      <form action={logout}>
        <input type="hidden" name="lang" value={locale} />
        <button>{t("logout")}</button>
      </form>
    </main>
  );
}
