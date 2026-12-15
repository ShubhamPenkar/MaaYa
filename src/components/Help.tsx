"use client";
import { useEffect } from "react";
export default function Help({ lang = "en" }: { lang?: string }) {
  useEffect(() => {
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return (
    <a className="help" href="/help.html">
      {lang === "hi"
        ? "आपातकालीन मदद"
        : lang === "mr"
          ? "तातडीची मदत"
          : "Emergency help"}{" "}
      ↗
    </a>
  );
}
