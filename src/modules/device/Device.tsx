"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import { copy } from "./copy";
import { messages, type Locale } from "@/i18n/locales";
import { changed, pending, sync, remove, type Pending } from "./queue";
import StitchStatus from "@/components/StitchStatus";
import "./device.css";
type Prompt = Event & { prompt: () => Promise<void> };
export default function Device({
  owner,
  lang,
  today,
}: {
  owner: string;
  lang: Locale;
  today: boolean;
}) {
  const t = copy[lang];
  const [prompt, offer] = useState<Prompt>(),
    [ios, showIOS] = useState(false);
  const [rows, set] = useState<Pending[]>([]),
    [error, fail] = useState("");
  const syncing = useRef(false);
  const refresh = useCallback(async () => {
    if (syncing.current || !("indexedDB" in window)) return;
    syncing.current = true;
    try {
      const items = await pending(owner);
      set(items);
      fail("");
      if (!items.length || !navigator.onLine) return;
      const result = await sync(owner);
      if (result !== "ok")
        fail(result === "invalid" ? t.expired : messages[lang].failed);
      set(await pending(owner));
      window.dispatchEvent(new Event("maaya-synced"));
    } catch {
      fail(messages[lang].failed);
    } finally {
      syncing.current = false;
    }
  }, [owner, t.expired, lang]);
  useEffect(() => {
    const run = () => void refresh();
    run();
    window.addEventListener(changed, run);
    window.addEventListener("online", run);
    return () => {
      window.removeEventListener(changed, run);
      window.removeEventListener("online", run);
    };
  }, [refresh]);
  useEffect(() => {
    if (!today || matchMedia("(display-mode: standalone)").matches) return;
    try {
      const visits = Number(localStorage.getItem("maaya-today") || 0) + 1;
      localStorage.setItem("maaya-today", String(visits));
      if (visits < 2 || localStorage.getItem("maaya-no-install")) return;
      showIOS(/iPhone|iPad|iPod/.test(navigator.userAgent));
      function capture(e: Event) {
        e.preventDefault();
        offer(e as Prompt);
      }
      window.addEventListener("beforeinstallprompt", capture);
      return () => window.removeEventListener("beforeinstallprompt", capture);
    } catch {
      return;
    }
  }, [today]);
  return (
    <>
      {(rows.length > 0 || error) && (
        <div className="deviceBanner" role="status">
          <div className="stitched">
            <StitchStatus state="waiting" label={error || t.pending} />
          </div>
          {error && rows.length > 0 && (
            <>
              <button onClick={refresh}>{t.sync}</button>
              {error === t.expired && (
                <button
                  onClick={async () => {
                    await remove(rows[0].number!);
                    await refresh();
                  }}
                >
                  {messages[lang].remove} ·{" "}
                  {new Date(rows[0].entry.at).toLocaleString(lang + "-IN")}
                </button>
              )}
            </>
          )}
        </div>
      )}
      {today && (prompt || ios) && (
        <div className="deviceBanner">
          {prompt ? (
            <button
              className="primary"
              onClick={() => {
                void prompt.prompt();
                offer(undefined);
              }}
            >
              {t.install}
            </button>
          ) : (
            <small>{t.ios}</small>
          )}
          <button
            onClick={() => {
              offer(undefined);
              showIOS(false);
              try {
                localStorage.setItem("maaya-no-install", "1");
              } catch {
                /* device storage blocked */
              }
            }}
          >
            {messages[lang].me.close}
          </button>
        </div>
      )}
    </>
  );
}
