"use client";

import { usePathname } from "next/navigation";
import { route } from "@/i18n/routes";
import { messages } from "@/i18n/locales";
import Skeleton from "@/components/Skeleton";
import Tabs from "@/components/Tabs";
import Touch from "@/components/Touch";

function Bar({ className = "" }: { className?: string }) {
  return <div className={"h-4 rounded-full bg-indigo-soft " + className} />;
}

export default function Loading() {
  const { lang, i } = route(usePathname().split("/").filter(Boolean));
  if (i < 0) return null;
  return (
    <div className="wrap">
      <Touch index={i} />
      <header aria-hidden>
        <Bar className="w-28" />
        <Bar className="ml-auto w-20" />
      </header>
      <main role="status">
        <span className="sr-only">{messages[lang].working}</span>
        <div aria-hidden className="records">
          {i === 0 ? (
            <>
              <div className="h-36 rounded-card bg-indigo-soft" />
              <Bar className="w-1/3" />
              {[0, 1, 2].map((n) => (
                <div key={n} className="entry ml-6">
                  <Bar className="w-2/3" />
                </div>
              ))}
            </>
          ) : i === 1 ? (
            <>
              <div className="entry grid gap-6">
                <Bar className="w-1/2" />
                <div className="flex justify-between">
                  {[0, 1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="size-10 rounded-full bg-indigo-soft"
                    />
                  ))}
                </div>
                <Bar />
              </div>
              <div className="entry grid gap-4">
                <Bar className="w-1/3" />
                <Bar />
                <Bar />
              </div>
            </>
          ) : i === 2 || i === 4 ? (
            <Skeleton kind={i === 2 ? "child" : "helpers"} lang={lang} />
          ) : (
            <div className="empty waiting grid justify-items-center gap-5">
              <div className="hoop">
                <div className="size-16 rounded-full bg-indigo-soft" />
              </div>
              <Bar className="w-1/3" />
              <Bar className="w-2/3" />
            </div>
          )}
        </div>
      </main>
      <Tabs lang={lang} i={i} />
    </div>
  );
}
