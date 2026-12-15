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
    hello: "Welcome to MaaYa",
    title: "Motherhood, made a little lighter.",
    profile: "Set up your profile",
    login: "Sign in",
    sample: "Sample preview",
    progress: "In progress",
    planned: "Planned",
    visit: "Doctor visit · 11:00",
    water: "Drink water",
    time: "15 minutes for you",
    mood: "How are you feeling?",
    prompt: "Journal prompt",
    question: "What made you feel supported today?",
    child: "Aarav · 18 months",
    fictional: "Fictional child",
    next: "Next milestone",
    milestone: "Putting two words together",
    sun: "Sunbeam Bay",
    pebble: "Pebble Parade",
    moon: "Meadow Moon",
    arc: "The Little Arc",
    circle: "Your circle",
    task: "Dad picks up groceries today",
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
    hello: "MaaYa में आपका स्वागत है",
    title: "माँ का सफ़र, थोड़ा और आसान।",
    profile: "प्रोफ़ाइल बनाएँ",
    login: "साइन इन करें",
    sample: "नमूना झलक",
    progress: "काम जारी है",
    planned: "प्रस्तावित",
    visit: "डॉक्टर से मुलाकात · 11:00",
    water: "पानी पिएँ",
    time: "अपने लिए 15 मिनट",
    mood: "आज आप कैसा महसूस कर रही हैं?",
    prompt: "डायरी का सवाल",
    question: "आज आपको किस बात से सहारा मिला?",
    child: "आरव · 18 महीने",
    fictional: "काल्पनिक बच्चा",
    next: "अगला पड़ाव",
    milestone: "दो शब्द जोड़कर बोलना",
    sun: "धूप की खाड़ी",
    pebble: "कंकड़ों की सैर",
    moon: "मैदान का चाँद",
    arc: "नन्हा इंद्रधनुष",
    circle: "आपके अपने",
    task: "आज पापा किराना लाएँगे",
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
    hello: "MaaYa मध्ये स्वागत आहे",
    title: "आईपणाचा प्रवास, थोडा सोपा.",
    profile: "प्रोफाइल तयार करा",
    login: "साइन इन करा",
    sample: "नमुना झलक",
    progress: "काम सुरू आहे",
    planned: "नियोजित",
    visit: "डॉक्टरांची भेट · 11:00",
    water: "पाणी प्या",
    time: "स्वतःसाठी 15 मिनिटे",
    mood: "आज तुम्हाला कसं वाटतंय?",
    prompt: "रोजनिशीसाठी प्रश्न",
    question: "आज तुम्हाला कशामुळे आधार वाटला?",
    child: "आरव · 18 महिने",
    fictional: "काल्पनिक मूल",
    next: "पुढचा टप्पा",
    milestone: "दोन शब्द जोडून बोलणे",
    sun: "उन्हाची खाडी",
    pebble: "खड्यांची सफर",
    moon: "माळावरचा चंद्र",
    arc: "छोटं इंद्रधनुष्य",
    circle: "तुमची माणसं",
    task: "आज बाबा किराणा आणतील",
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
        {i === 0 && (
          <div className="land">
            <div>
              <small>{t.hello}</small>
              <h2>{t.title}</h2>
            </div>
          </div>
        )}
        <section aria-live="polite">
          <small>{i === 0 ? t.progress : t.planned}</small>
          <h1>{t.nav[i]}</h1>
          <p>{t.desc[i]}</p>
        </section>
        <article className="sample">
          <strong className="badge">{t.sample}</strong>
          {i === 0 &&
            [t.visit, t.water, t.time].map((title, k) => (
              <div className="card" key={title}>
                <i aria-hidden>{["✚", "◒", "✳"][k]}</i>
                {title}
              </div>
            ))}
          {i === 1 && (
            <>
              <div className="card stack">
                {t.mood}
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
                          "M14 16v2M26 16v2M13 26Q20 " + (18 + k * 4) + " 27 26"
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
                <small>{t.prompt}</small>
                {t.question}
              </div>
            </>
          )}
          {i === 2 && (
            <>
              <div className="card">
                <i aria-hidden>☼</i>
                <div>
                  {t.child}
                  <br />
                  <small>{t.fictional}</small>
                </div>
              </div>
              <div className="card stack">
                <small>{t.next}</small>
                {t.milestone}
              </div>
            </>
          )}
          {i === 3 && (
            <div className="tiles">
              {[t.sun, t.pebble, t.moon, t.arc].map((title, k) => (
                <figure key={title}>
                  <svg viewBox="0 0 160 72" aria-hidden>
                    <rect
                      width="160"
                      height="72"
                      fill={["#f6c68f", "#c7dadb", "#69648a", "#ecd3ce"][k]}
                    />
                    <circle cx={42 + k * 22} cy="32" r="21" fill="#fff2c5" />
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
              ))}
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
                {t.circle}
              </div>
              <div className="card">{t.task}</div>
            </>
          )}
        </article>
        <div className="actions">
          <a className="primary" href={"/preferences?lang=" + lang}>
            {t.profile} →
          </a>
          <Link href="/sign-in">{t.login}</Link>
        </div>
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
