"use client";
import Help from "./Help";
import { Flower2, ChevronDown } from "lucide-react";

import { logout } from "@/app/(auth)/sign-in/actions";
import { usePathname } from "next/navigation";
import { locales, messages, type Locale } from "@/i18n/locales";
import { path } from "@/i18n/routes";
import Link from "next/link";
export default function Header({
  landing = false,
  lang,
  i = 0,
  screen,
  first,
  hasProfile,
}: {
  landing?: boolean;
  lang: Locale;
  i?: number;
  screen?: string;
  first?: string;
  hasProfile?: boolean;
}) {
  const m = messages[lang];
  const pathname = usePathname();
  return (
    <header>
      <Link href={path(lang, 0)}>
        <b>
          <Flower2 aria-hidden />
          {m.brand}
        </b>
      </Link>
      <div className="langs">
        {locales.map((l) => (
          <a
            key={l}
            lang={l}
            aria-label={m.names[l]}
            aria-current={lang === l ? "page" : undefined}
            href={
              landing
                ? l === "en"
                  ? "/"
                  : "/" + l
                : screen
                  ? pathname + "?lang=" + l
                  : path(l, i)
            }
          >
            {m.labels[l]}
          </a>
        ))}
      </div>
      {first !== undefined ? (
        <details key={pathname} className="member">
          <summary>
            <span>{first || m.account}</span>
            <ChevronDown size={15} />
          </summary>
          <div>
            <a href={"/account?lang=" + lang}>{m.account}</a>
            <a href={"/preferences?lang=" + lang}>
              {hasProfile ? m.edit : m.profile}
            </a>
            <form action={logout}>
              <input type="hidden" name="lang" value={lang} />
              <button>{m.logout}</button>
            </form>
          </div>
        </details>
      ) : landing ? null : (
        <a className="login" href={"/sign-in?lang=" + lang}>
          {m.login}
        </a>
      )}
      <Help lang={lang} />
    </header>
  );
}
