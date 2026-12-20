import type { ReactNode } from "react";
import { Moon, Milk, ArrowLeft, ArrowRight, Layers } from "lucide-react";
import { describe, type Care } from "./shared";
import type { Locale } from "@/i18n/locales";

export default function CareRow({
  event,
  lang,
  children,
}: {
  event: Care;
  lang: Locale;
  children?: ReactNode;
}) {
  const Icon =
    event.kind === "sleep"
      ? Moon
      : event.kind === "nappy"
        ? Layers
        : event.side === "left"
          ? ArrowLeft
          : event.side === "right"
            ? ArrowRight
            : Milk;
  return (
    <li>
      <span className="timeKnot">
        <Icon size={17} aria-hidden />
      </span>
      <div>
        <time dateTime={event.started_at}>{describe(event, lang)}</time>
        {children}
      </div>
    </li>
  );
}
