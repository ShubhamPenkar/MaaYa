import { redirect, notFound } from "next/navigation";
import { path, route } from "@/i18n/routes";
import Shell from "@/components/Shell";
export default async function Page({
  params,
}: {
  params: Promise<{ locale?: string[] }>;
}) {
  const parts = (await params).locale;
  const { lang, i, rest } = route(parts);
  if (!rest.length) return <Shell lang={lang} i={-1} />;
  if (i < 0 || rest.length > 1) notFound();
  if (parts?.[0] === "en") redirect(path(lang, i));
  return <Shell lang={lang} i={i} />;
}
