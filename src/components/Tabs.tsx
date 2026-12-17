import { CalendarDays, Heart, Baby, Clapperboard, Users } from "lucide-react";
import Link from "next/link";
import { messages, type Locale } from "@/i18n/locales";
import { path } from "@/i18n/routes";
const icons = [CalendarDays, Heart, Baby, Clapperboard, Users];

export default function Tabs({ lang, i }: { lang: Locale; i: number }) {
  const { nav, short } = messages[lang];
  return (
    <nav>
      {icons.map((Icon, j) => {
        const k = String(j) as keyof typeof nav;
        return (
          <Link
            key={j}
            href={path(lang, j)}
            prefetch={i !== j}
            aria-label={
              nav[k].includes(short[k]) ? nav[k] : short[k] + " · " + nav[k]
            }
            aria-current={i === j ? "page" : undefined}
          >
            <Icon aria-hidden size={22} />
            {short[k]}
          </Link>
        );
      })}
    </nav>
  );
}
