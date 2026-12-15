import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/locales";
import Shell from "@/components/Shell";
export default async function Page({
  params,
}: {
  params: Promise<{ locale?: string[] }>;
}) {
  const locale = (await params).locale?.[0] ?? "en";
  if (!isLocale(locale)) notFound();
  return <Shell lang={locale} />;
}
