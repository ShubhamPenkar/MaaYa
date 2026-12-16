import { fonts } from "@/design-system/fonts";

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
      <body className={fonts}>{children}</body>
    </html>
  );
}

export const metadata = {
  title: "MaaYa",
  manifest: "/manifest.json",
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
};
export const viewport = { themeColor: "#24305E" };
