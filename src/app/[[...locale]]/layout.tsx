import Help from "@/components/Help";
import "../globals.css";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/locales";
import { setRequestLocale } from "next-intl/server";
export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale?: string[] }>;
}) {
  const { locale: parts = [] } = await params;
  const locale = parts[0] ?? "en";
  if (parts.length > 1 || !isLocale(locale)) notFound();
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
