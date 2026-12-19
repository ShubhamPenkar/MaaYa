import { language } from "@/i18n/locales";
import { config } from "@/lib/supabase/config";
import EmailForm from "../sign-in/EmailForm";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const lang = language((await searchParams).lang);
  return (
    <EmailForm
      signup
      key={lang}
      lang={lang}
      ready={!!config()}
      captcha={process.env.TURNSTILE_SITE_KEY || ""}
    />
  );
}
