"use client";
import Link from "next/link";
import { path } from "@/i18n/routes";
import type { locales } from "@/i18n/locales";
const copy = {
  en: {
    nav: ["Today", "For Me", "My Little One", "Little Rewind", "My Village"],
    desc: [
      "A daily plan for your appointments, reminders and time for yourself.",
      "A space for your wellbeing, from planning through parenthood.",
      "Keep track of your child’s milestones and everyday observations.",
      "Share the shows you grew up with, one story at a time.",
      "Invite people you trust to share everyday responsibilities.",
    ],
    phase: "Coming in Phase",
    hello: "Welcome to MaaYa",
    title: "Motherhood, made a little lighter.",
    profile: "Set up your profile",
    login: "Sign in",
    note: "Explore the preview",
    explain: "Use the five tabs below to see what’s planned.",
  },
  hi: {
    nav: ["आज", "मेरे लिए", "मेरा बच्चा", "बचपन की यादें", "मेरे अपने"],
    desc: [
      "अपनी मुलाकातों, ज़रूरी कामों और खुद के लिए समय की योजना बनाएँ।",
      "माँ बनने की तैयारी से लेकर परवरिश तक, अपनी सेहत का ध्यान रखें।",
      "अपने बच्चे के विकास और रोज़ के बदलावों को दर्ज करें।",
      "अपने बचपन के पसंदीदा कार्यक्रम बच्चों के साथ देखें।",
      "भरोसेमंद लोगों के साथ रोज़ की ज़िम्मेदारियाँ बाँटें।",
    ],
    phase: "जल्द आएगा · चरण",
    hello: "MaaYa में आपका स्वागत है",
    title: "माँ का सफ़र, थोड़ा और आसान।",
    profile: "प्रोफ़ाइल बनाएँ",
    login: "साइन इन करें",
    note: "एक झलक देखें",
    explain: "नीचे दिए गए पाँच विकल्पों से जानें कि आगे क्या आने वाला है।",
  },
  mr: {
    nav: ["आज", "माझ्यासाठी", "माझं बाळ", "बालपणाच्या आठवणी", "माझी माणसं"],
    desc: [
      "भेटी, आठवणी आणि स्वतःसाठी वेळ यांचं नियोजन करा.",
      "आई होण्याच्या तयारीपासून पालकत्वापर्यंत स्वतःच्या आरोग्याची काळजी घ्या.",
      "बाळाच्या वाढीचे टप्पे आणि रोजचे बदल नोंदवा.",
      "तुमच्या लहानपणीचे आवडते कार्यक्रम बाळासोबत पाहा.",
      "विश्वासू माणसांसोबत रोजच्या जबाबदाऱ्या वाटून घ्या.",
    ],
    phase: "लवकरच · टप्पा",
    hello: "MaaYa मध्ये स्वागत आहे",
    title: "आईपणाचा प्रवास, थोडा सोपा.",
    profile: "प्रोफाइल तयार करा",
    login: "साइन इन करा",
    note: "एक झलक पाहा",
    explain: "खालील पाच पर्यायांमधून पुढे काय येणार आहे ते पाहा.",
  },
};
const paths = [
  "M3 10 12 3l9 7v11h-6v-7H9v7H3Z",
  "M12 21 3 12C-2 4 7 0 12 7 17 0 26 4 21 12Z",
  "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M9 11h.2m5.6 0h.2M9 15q3 3 6 0M12 3q4 5-1 4",
  "M3 7h18v13H3ZM8 3l4 4 4-4M10 11l4 2.5-4 2.5Z",
  "M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M5 21v-2a7 6 0 0 1 14 0v2M4 8q-5 2 0 6m16-6q5 2 0 6",
];
export default function Shell({
  lang,
  i,
}: {
  i: number;
  lang: (typeof locales)[number];
}) {
  const t = copy[lang];
  return (
    <div className="wrap">
      <header>
        <b>
          MaaYa<span>.</span>
        </b>
        <div className="langs">
          {(["en", "hi", "mr"] as const).map((l) => (
            <a
              key={l}
              aria-current={lang === l ? "page" : undefined}
              href={path(l, i)}
            >
              {l.toUpperCase()}
            </a>
          ))}
        </div>
      </header>
      <main>
        <div className="land">
          <div>
            <small>{t.hello}</small>
            <h2>{t.title}</h2>
          </div>
        </div>
        <section aria-live="polite">
          <small>
            {t.phase} {i === 0 ? 1 : 2}
          </small>
          <h1>{t.nav[i]}</h1>
          <p>{t.desc[i]}</p>
        </section>
        <div className="actions">
          <a className="primary" href={"/preferences?lang=" + lang}>
            {t.profile} →
          </a>
          <Link href="/sign-in">{t.login}</Link>
        </div>
        <aside>
          <strong>{t.note}</strong>
          <p>{t.explain}</p>
        </aside>
      </main>
      <nav>
        {t.nav.map((label, j) => (
          <Link
            key={label}
            href={path(lang, j)}
            aria-current={i === j ? "page" : undefined}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d={paths[j]} />
            </svg>
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
