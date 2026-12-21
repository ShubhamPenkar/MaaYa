"use client";
import { useState } from "react";
import { copy as deviceCopy } from "@/modules/device/copy";
import { Sheet } from "./Sheet";
import Help from "./Help";
import { Flower2, Globe2 } from "lucide-react";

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
  const [choosing, setChoosing] = useState(false);
  const pathname = usePathname();
  return (
    <header>
      <Link href={path(lang, 0)}>
        <b>
          <Flower2 aria-hidden />
          {m.brand}
        </b>
      </Link>
      {first === undefined ? (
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
              {m.names[l]}
            </a>
          ))}
        </div>
      ) : (
        <>
          <button
            className="globe"
            aria-label={m.language}
            aria-haspopup="dialog"
            onClick={() => setChoosing(true)}
          >
            <Globe2 aria-hidden size={21} />
          </button>
          {choosing && (
            <Sheet
              title={m.language}
              lang={lang}
              close={() => setChoosing(false)}
              busy={false}
              error=""
            >
              <div className="languageList">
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
                    {m.names[l]}
                  </a>
                ))}
              </div>
            </Sheet>
          )}
        </>
      )}
      {first !== undefined ? (
        <details key={pathname} className="member">
          <summary aria-label={first || m.account} className="avatar">
            {
              Array.from(
                new Intl.Segmenter(lang).segment(first || m.account),
              )[0]?.segment
            }
          </summary>
          <div>
            <a href={"/preferences?lang=" + lang}>
              {hasProfile ? m.edit : m.profile}
            </a>
            <a href={"/preferences?lang=" + lang + "#notifications"}>
              {deviceCopy[lang].settings}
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
