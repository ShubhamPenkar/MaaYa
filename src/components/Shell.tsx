import ForMe from "@/modules/wellbeing/ForMe";
import Children from "@/modules/child-care/Children";
import Reminders from "@/modules/planner/Reminders";
import { cards, greeting } from "@/modules/personalisation/today";
import { viewer } from "@/lib/supabase/viewer";
import Toast from "./Toast";
import Header from "./Header";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { path } from "@/i18n/routes";
import type { locales } from "@/i18n/locales";
const paths = [
  "M3 10 12 3l9 7v11h-6v-7H9v7H3Z",
  "M12 21 3 12C-2 4 7 0 12 7 17 0 26 4 21 12Z",
  "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M9 11h.2m5.6 0h.2M9 15q3 3 6 0M12 3q4 5-1 4",
  "M3 7h18v13H3ZM8 3l4 4 4-4M10 11l4 2.5-4 2.5Z",
  "M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M5 21v-2a7 6 0 0 1 14 0v2M4 8q-5 2 0 6m16-6q5 2 0 6",
];
export default async function Shell({
  lang,
  i,
}: {
  i: number;
  lang: (typeof locales)[number];
}) {
  const member = await viewer();
  const t = await getTranslations({ locale: lang });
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
        {i === 0 && !member && (
          <div className="land">
            <div>
              <small>{t("hello")}</small>
              <h2>{t("title")}</h2>
            </div>
          </div>
        )}
        <section aria-live="polite">
          {(!member || i > 2) && (
            <small>{i === 0 ? t("progress") : t("planned")}</small>
          )}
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
          <article className="sample">
            <strong className="badge">{t("sample")}</strong>
            {i === 0 &&
              [t("visit"), t("water"), t("time")].map((title, k) => (
                <div className="card" key={title}>
                  <i aria-hidden>{["✚", "◒", "✳"][k]}</i>
                  {title}
                </div>
              ))}
            {i === 1 && (
              <>
                <div className="card stack">
                  {t("mood")}
                  <div className="faces" aria-hidden>
                    {[0, 1, 2, 3, 4].map((k) => (
                      <svg key={k} viewBox="0 0 40 40">
                        <circle
                          cx="20"
                          cy="20"
                          r="20"
                          fill={
                            [
                              "#ebbdaf",
                              "#f2d6b2",
                              "#ebe1ba",
                              "#c4dec9",
                              "#b7d9d7",
                            ][k]
                          }
                        />
                        <path
                          d={
                            "M14 16v2M26 16v2M13 26Q20 " +
                            (18 + k * 4) +
                            " 27 26"
                          }
                          stroke="#51373b"
                          fill="none"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                    ))}
                  </div>
                </div>
                <div className="card stack">
                  <small>{t("prompt")}</small>
                  {t("question")}
                </div>
              </>
            )}
            {i === 2 && (
              <>
                <div className="card">
                  <i aria-hidden>☼</i>
                  <div>
                    {t("child")}
                    <br />
                    <small>{t("fictional")}</small>
                  </div>
                </div>
                <div className="card stack">
                  <small>{t("next")}</small>
                  {t("milestone")}
                </div>
              </>
            )}
            {i === 3 && (
              <div className="tiles">
                {[t("sun"), t("pebble"), t("moon"), t("arc")].map(
                  (title, k) => (
                    <figure key={title}>
                      <svg viewBox="0 0 160 72" aria-hidden>
                        <rect
                          width="160"
                          height="72"
                          fill={["#f6c68f", "#c7dadb", "#69648a", "#ecd3ce"][k]}
                        />
                        <circle
                          cx={42 + k * 22}
                          cy="32"
                          r="21"
                          fill="#fff2c5"
                        />
                        <path
                          d={
                            [
                              "M0 38Q60 28 90 50T180 30V80H0",
                              "M15 75Q10 5 62 48T140 15L170 80",
                              "M0 65Q58 20 92 55T162 37V80H0",
                              "M35 80a48 48 0 0 1 96 0h-15a33 33 0 0 0-66 0",
                            ][k]
                          }
                          fill={["#ca6950", "#56807f", "#a8bdbc", "#b25856"][k]}
                        />
                      </svg>
                      <figcaption>{title}</figcaption>
                    </figure>
                  ),
                )}
              </div>
            )}
            {i === 4 && (
              <>
                <div className="card">
                  <div className="people" aria-hidden>
                    {[0, 1, 2].map((n) => (
                      <i key={n} />
                    ))}
                  </div>
                  {t("circle")}
                </div>
                <div className="card">{t("task")}</div>
              </>
            )}
          </article>
        )}
        {!member && (
          <div className="actions">
            <Link className="primary" href={"/sign-up?lang=" + lang}>
              {t("signup")} →
            </Link>
            <Link href={"/sign-in?lang=" + lang}>{t("login")}</Link>
          </div>
        )}
      </main>
      <nav>
        {paths.map((_, j) => (
          <Link
            key={j}
            href={path(lang, j)}
            aria-current={i === j ? "page" : undefined}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d={paths[j]} />
            </svg>
            {t("nav." + j)}
          </Link>
        ))}
      </nav>
    </div>
  );
}
