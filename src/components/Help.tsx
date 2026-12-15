"use client";
import { messages, language } from "@/i18n/locales";
import { useEffect } from "react";
export default function Help({ lang = "en" }: { lang?: string }) {
  useEffect(() => {
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return (
    <a
      className="help"
      href={
        lang === "hi"
          ? "/help-hi.html"
          : lang === "mr"
            ? "/help-mr.html"
            : "/help.html"
      }
    >
      {messages[language(lang)].help} ↗
    </a>
  );
}
