import Touch from "./Touch";
import Daybreak from "./Daybreak";
import { CalendarDays, Heart, Baby, Clapperboard, Users } from "lucide-react";
import ForMe from "@/modules/wellbeing/ForMe";
import Children from "@/modules/child-care/Children";
import Reminders from "@/modules/planner/Reminders";
import { cards } from "@/modules/personalisation/today";
import { viewer } from "@/lib/supabase/viewer";
import Toast from "./Toast";
import Header from "./Header";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { locales } from "@/i18n/locales";
import Landing from "./Landing";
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
    return <Landing lang={lang} />;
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
      <Touch index={i} />
      <Header
        first={member?.first}
        hasProfile={!!member?.profile}
        lang={lang}
        i={i}
      />
      <main>
        {i === 0 && <Toast text={t("saved")} />}
        {i === 0 && member && (
          <Daybreak initial={hour} first={member.first} lang={lang} />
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
