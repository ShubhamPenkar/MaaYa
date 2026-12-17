import {
  Flower2,
  Baby,
  CalendarHeart,
  HeartHandshake,
  LifeBuoy,
  LockKeyhole,
} from "lucide-react";
import { messages, locales, type Locale } from "@/i18n/locales";
import Cloth from "./Cloth";
import Stitches from "./Stitches";
import Help from "./Help";
export default function Landing({ lang }: { lang: Locale }) {
  const m = messages[lang];
  return (
    <>
      <header>
        <a href={lang === "en" ? "/" : "/" + lang}>
          <b>
            <Flower2 aria-hidden />
            {m.brand}
          </b>
        </a>
        <div className="langs">
          {locales.map((l) => (
            <a
              key={l}
              lang={l}
              href={l === "en" ? "/" : "/" + l}
              aria-current={lang === l ? "page" : undefined}
            >
              {m.names[l]}
            </a>
          ))}
        </div>
        <Help lang={lang} />
      </header>
      <main className="landing">
        <section className="hero">
          <div id="fabric">
            <Cloth lang={lang} />
          </div>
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
              <a className="primary" href={"/sign-up?lang=" + lang}>
                {m.signup}
              </a>
              <a href={"/sign-in?lang=" + lang}>{m.login}</a>
            </div>
          </div>
        </section>
        <div className="journey">
          <h2>{m.helps}</h2>
          <div className="features">
            <div id="needle">
              <Stitches />
            </div>
            {[CalendarHeart, HeartHandshake, Baby, LifeBuoy].map((Icon, n) => (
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
            ))}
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
