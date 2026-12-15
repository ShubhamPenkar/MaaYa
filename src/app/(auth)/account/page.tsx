import { getTranslations } from "next-intl/server";
import { language } from "@/i18n/locales";
import { client } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { logout } from "../sign-in/actions";
export default async function Account({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const locale = language((await searchParams).lang);
  const t = await getTranslations({ locale });
  const supabase = await client();
  if (!supabase) redirect("/sign-in");
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/sign-in");
  return (
    <main>
      <h1>{t("signed")}</h1>
      <a href={"/preferences?lang=" + locale}>{t("profile")} →</a>
      <form action={logout}>
        <input type="hidden" name="lang" value={locale} />
        <button>{t("logout")}</button>
      </form>
    </main>
  );
}
