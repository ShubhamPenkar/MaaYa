import { Root as Separator } from "@radix-ui/react-separator";
import { getTranslations } from "next-intl/server";
import { isLocale } from "@/i18n/locales";
import { notFound } from "next/navigation";
export default async function Page({
  params,
}: {
  params: Promise<{ locale?: string[] }>;
}) {
  const { locale: parts = [] } = await params;
  const locale = parts[0] ?? "en";
  if (parts.length > 1 || !isLocale(locale)) notFound();
  const t = await getTranslations({ locale });
  return (
    <main className="mx-auto max-w-md p-8">
      <h1 className="text-2xl font-semibold">MaaYa</h1>
      <Separator className="my-4 h-px bg-neutral-300" />
      <p>{t("status")}</p>
    </main>
  );
}
