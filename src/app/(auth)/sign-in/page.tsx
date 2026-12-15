import { getTranslations } from "next-intl/server";
import { language } from "@/i18n/locales";
import { submit } from "./actions";
import { config } from "@/lib/supabase/config";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; state?: string }>;
}) {
  const { lang, state } = await searchParams;
  const locale = language(lang);
  const t = await getTranslations({ locale });
  const ready = !!config();
  return (
    <main>
      <h1>{t("login")}</h1>
      <p role="status">
        {t(
          !ready || state === "offline"
            ? "offline"
            : state === "error"
              ? "error"
              : state === "sent"
                ? "sent"
                : "hint",
        )}
      </p>
      <form action={submit}>
        <input type="hidden" name="lang" value={locale} />
        <label>
          {t("email")}
          <input required name="email" type="email" autoComplete="email" />
        </label>
        <button name="action" value="send" disabled={!ready}>
          {t("send")}
        </button>
        <label>
          {t("code")}
          <input
            name="token"
            autoComplete="one-time-code"
            inputMode="numeric"
          />
        </label>
        <button name="action" value="verify" disabled={!ready}>
          {t("verify")}
        </button>
      </form>
    </main>
  );
}
