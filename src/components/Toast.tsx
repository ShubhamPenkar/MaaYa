"use client";
import { useEffect, useRef } from "react";
export default function Toast({ text }: { text: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (document.cookie.split("; ").includes("maaya_saved=1")) {
      document.cookie = "maaya_saved=; Path=/; Max-Age=0; SameSite=Lax";
      el.hidden = false;
    }
    const id = setTimeout(() => {
      el.hidden = true;
    }, 4000);
    return () => clearTimeout(id);
  }, []);
  return (
    <div
      hidden
      ref={ref}
      role="status"
      className="fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-emerald-900 px-5 py-3 text-white"
    >
      {text}
    </div>
  );
}
