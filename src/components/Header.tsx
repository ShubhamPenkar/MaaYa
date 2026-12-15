"use client";
import { usePathname } from "next/navigation";
import { locales, messages, type Locale } from "@/i18n/locales";
import { path } from "@/i18n/routes";
import Link from "next/link";
export default function Header({
  lang,
  i = 0,
  screen,
}: {
  lang: Locale;
  i?: number;
  screen?: string;
}) {
  const m = messages[lang];
  const pathname = usePathname();
  return (
    <header>
      <Link href={path(lang, 0)}>
        <b>
          {m.brand}
          <span>.</span>
        </b>
      </Link>
      <div className="langs">
        {locales.map((l) => (
          <a
            key={l}
            lang={l}
            aria-label={m.names[l]}
            aria-current={lang === l ? "page" : undefined}
            href={screen ? pathname + "?lang=" + l : path(l, i)}
          >
            {m.labels[l]}
          </a>
        ))}
      </div>
    </header>
  );
}
