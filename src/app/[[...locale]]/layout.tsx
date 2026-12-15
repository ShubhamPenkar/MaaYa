import Help from "@/components/Help";
import "../globals.css";
import { notFound } from "next/navigation";
import { route } from "@/i18n/routes";
import { setRequestLocale } from "next-intl/server";
export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale?: string[] }>;
}) {
  const { locale: parts = [] } = await params;
  const { lang: locale, rest } = route(parts);
  if (rest.length > 1) notFound();
  setRequestLocale(locale);
  return (
    <html lang={locale}>
      <body>
        {children}
        <Help lang={locale} />
      </body>
    </html>
  );
}
