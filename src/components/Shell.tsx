import Village, { Sharing, TaskUpdates } from "@/modules/village/Owner";
import { MediaGate } from "@/modules/assist/MediaGate";
import { samplesEnabled } from "@/modules/assist/server";
import Device from "@/modules/device/Device";
import Touch from "./Touch";

import { Clapperboard } from "lucide-react";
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
import Tabs from "./Tabs";
import { path } from "@/i18n/routes";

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
  const initialTime = Date.now();
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: "Asia/Kolkata",
    }).format(initialTime),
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
        <Device
          key={member.user.id}
          owner={member.user.id}
          lang={lang}
          today={i === 0}
        />
        {(i === 1 || i === 3) && <TaskUpdates lang={lang} />}
        {i === 0 && <Toast text={t("saved")} />}
        <h1 className="sr-only">{t("nav." + i)}</h1>
        <MediaGate enabled={samplesEnabled()}>
          {member && i === 1 ? (
            <ForMe lang={lang} key={lang} />
          ) : member && i === 2 ? (
            <Sharing lang={lang} mode="log">
              <Children lang={lang} />
            </Sharing>
          ) : member && i === 0 ? (
            <Sharing lang={lang} mode="today">
              <Reminders
                first={member.first}
                hour={hour}
                initialTime={initialTime}
                lang={lang}
                suggestions={cards(member.profile?.stages).map((k) => t(k))}
              />
            </Sharing>
          ) : i === 4 ? (
            <Village lang={lang} />
          ) : (
            <article className="empty waiting">
              <div className="hoop">
                <Clapperboard size={68} strokeWidth={1.3} />
              </div>
              <h2>{t("soon")}</h2>
              <p>{t("desc." + i)}</p>
            </article>
          )}
        </MediaGate>
      </main>
      <Tabs lang={lang} i={i} />
    </div>
  );
}
