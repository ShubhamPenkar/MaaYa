import Stitches from "./Stitches";
import Cloth from "./Cloth";
import { CalendarDays, Heart, Baby, Clapperboard, Users } from "lucide-react";
import ForMe from "@/modules/wellbeing/ForMe";
import Children from "@/modules/child-care/Children";
import Reminders from "@/modules/planner/Reminders";
import { cards, greeting } from "@/modules/personalisation/today";
import { viewer } from "@/lib/supabase/viewer";
import Toast from "./Toast";
import Header from "./Header";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { locales, messages } from "@/i18n/locales";
import {
  CalendarHeart,
  HeartHandshake,
  LifeBuoy,
  LockKeyhole,
} from "lucide-react";
import Link from "next/link";

import { path } from "@/i18n/routes";

const icons = [CalendarDays, Heart, Baby, Clapperboard, Users];
export default async function Shell({
  lang,
  i,
}: {
  i: number;
  lang: (typeof locales)[number];
}) {
  const member = await viewer();
  const t = await getTranslations({ locale: lang });
  if (!member) {
    if (i >= 0) redirect(lang === "en" ? "/" : "/" + lang);
    const m = messages[lang];
    return (
      <>
        <Header lang={lang} landing />
        <main className="landing">
          <section className="hero">
            <Cloth lang={lang} />
            <div className="copy">
              <h1>{m.title}</h1>
              {locales
                .filter((l) => l !== lang)
                .map((l) => (
                  <p key={l} lang={l} className="translation">
                    {messages[l].title}
                  </p>
                ))}
              <p className="promise">{m.intro}</p>
              <div className="actions">
                <Link
                  prefetch={false}
                  className="primary"
                  href={"/sign-up?lang=" + lang}
                >
                  {m.signup}
                </Link>
                <Link prefetch={false} href={"/sign-in?lang=" + lang}>
                  {m.login}
                </Link>
              </div>
            </div>
          </section>
          <div className="journey">
            <h2>{m.helps}</h2>
            <div className="features">
              <Stitches />
              {[CalendarHeart, HeartHandshake, Baby, LifeBuoy].map(
                (Icon, n) => (
                  <article key={n}>
                    <div className="vignette" aria-hidden>
                      <svg viewBox="0 0 120 100" fill="none">
                        <path
                          d="M8 62 Q0 13 51 8 Q106 0 111 45 Q121 94 65 92 Q14 97 8 62"
                          fill="var(--soft)"
                        />
                        <path
                          d="M8 64Q18 85 39 84M82 12Q104 18 108 39"
                          stroke="currentColor"
                          strokeDasharray="4 5"
                          strokeLinecap="round"
                          strokeWidth="2"
                        />
                        <path
                          d="M14 28q10 0 10-11q0 11 10 11q-10 0-10 11q0-11-10-11M86 73q9 0 9-10q0 10 9 10q-9 0-9 10q0-10-9-10"
                          fill="var(--gold)"
                        />
                      </svg>
                      <Icon size={41} strokeWidth={1.4} />
                    </div>
                    <h3>{m.topics[n]}</h3>
                    <p>{m.info[n]}</p>
                  </article>
                ),
              )}
            </div>
          </div>
          <section className="privacy">
            <LockKeyhole aria-hidden />
            <div>
              <h2>{m.privacyTitle}</h2>
              <p>{m.privacy}</p>
            </div>
          </section>
          <footer>
            <a href={"/sign-in?lang=" + lang}>{m.login}</a>
            <a href={lang === "en" ? "/help.html" : "/help-" + lang + ".html"}>
              {m.help}
            </a>
            <a href="tel:112">{m.danger} · 112</a>
            <a href="tel:14416">{m.service} · 14416</a>
          </footer>
        </main>
      </>
    );
  }
  if (i < 0) redirect(path(lang, 0));
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: "Asia/Kolkata",
    }).format(new Date()),
  );
  return (
    <div className="wrap">
      <Header
        first={member?.first}
        hasProfile={!!member?.profile}
        lang={lang}
        i={i}
      />
      <main>
        {i === 0 && <Toast text={t("saved")} />}
        {i === 0 && member && (
          <h2 className="mt-4">
            {t(greeting(hour))}
            {member.first ? ", " + member.first : ""}
          </h2>
        )}
        <section>
          <h1>{t("nav." + i)}</h1>
          <p>{t("desc." + i)}</p>
        </section>
        {member && i === 1 ? (
          <ForMe lang={lang} key={lang} />
        ) : member && i === 2 ? (
          <Children lang={lang} />
        ) : member && i === 0 ? (
          <Reminders
            lang={lang}
            suggestions={cards(member.profile?.stages).map((k) => t(k))}
          />
        ) : (
          <article className="empty">
            <h2>{t("soon")}</h2>
          </article>
        )}
      </main>
      <nav>
        {icons.map((Icon, j) => (
          <Link
            key={j}
            aria-label={
              t("nav." + j).includes(t("short." + j))
                ? t("nav." + j)
                : t("short." + j) + " · " + t("nav." + j)
            }
            href={path(lang, j)}
            aria-current={i === j ? "page" : undefined}
          >
            <Icon aria-hidden size={22} />
            {t("short." + j)}
          </Link>
        ))}
      </nav>
    </div>
  );
}
