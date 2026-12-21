"use client";
import StitchStatus, { doneFeedback } from "@/components/StitchStatus";
import Skeleton from "@/components/Skeleton";
import CareRow from "@/modules/village/CareRow";
import "@/modules/village/village.css";
import Turnstile from "@/components/Turnstile";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";
import {
  copy,
  stamp,
  relativeTime,
  type Board,
} from "@/modules/village/shared";
import { language, messages, type Locale } from "@/i18n/locales";

type Command = {
  action: string;
  target?: string;
  side_value?: string;
  event_key?: string;
};
export default function Guest({
  url,
  publishable,
  site,
}: {
  url: string;
  publishable: string;
  site: string;
}) {
  const active = useRef(false);
  const db = useRef<SupabaseClient | null>(null),
    secret = useRef("");
  const [lang, setLang] = useState<Locale>("en"),
    [challenge, setChallenge] = useState("");
  const [board, show] = useState<Board>(),
    [phase, go] = useState<
      "loading" | "consent" | "invalid" | "ready" | "error"
    >("loading");
  const [busy, wait] = useState(false),
    lock = useRef(false),
    pending = useRef<Command | null>(null);
  const t = copy[lang],
    m = messages[lang];
  async function perform(cmd: Command = { action: "read" }) {
    const client = db.current;
    if (!client || lock.current) return;
    lock.current = true;
    if (cmd.action === "done") doneFeedback();
    wait(true);
    try {
      const { data, error } = await client.rpc("caregiver_space", cmd);
      if (error) throw Error();
      if (!data) {
        active.current = false;
        show(undefined);
        go("invalid");
        return;
      }
      active.current = true;
      pending.current = null;
      show(data);
      setLang(data.locale);
      go("ready");
    } catch {
      pending.current = cmd;
      show(undefined);
      go("error");
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  useEffect(() => {
    const timer = setTimeout(async () => {
      // Only the consent phase mounts Turnstile. Strip the fragment before entering it.
      const token = location.hash.slice(1);
      history.replaceState(history.state, "", "/c");
      if (token) setLang(language(token.slice(0, 2)));
      if (!url || !publishable) {
        go("error");
        return;
      }
      const client = createClient(url, publishable, {
        auth: { storageKey: "maaya-caregiver", detectSessionInUrl: false },
        global: {
          fetch: (input, init) =>
            fetch(input, {
              ...init,
              cache: "no-store",
              referrerPolicy: "no-referrer",
            }),
        },
      });
      db.current = client;
      if (token) {
        if (!/^(en|hi|mr)\.[\w-]{43}$/.test(token)) {
          go("invalid");
          return;
        }
        secret.current = token;
        go("consent");
        return;
      }
      try {
        const { data } = await client.auth.getSession();
        if (!data.session?.user.is_anonymous) {
          go("invalid");
          return;
        }
        await perform();
      } catch {
        go("error");
      }
    }, 0);
    function hide() {
      if (document.visibilityState === "hidden") document.body.hidden = true;
      else {
        document.body.hidden = false;
        if (active.current && !pending.current) void perform();
      }
    }
    function restore(e: PageTransitionEvent) {
      if (e.persisted) location.reload();
    }
    function offline() {
      if (active.current) {
        show(undefined);
        go("error");
      }
    }
    window.addEventListener("offline", offline);
    window.addEventListener("pageshow", restore);
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pageshow", restore);
      document.body.hidden = false;
      db.current?.auth.stopAutoRefresh();
    };
  }, [url, publishable]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    if (phase !== "ready") return;
    const timer = setInterval(() => {
      if (!document.hidden) void perform();
    }, 60000);
    return () => clearInterval(timer);
  }, [phase]);
  async function join() {
    const client = db.current;
    if (!client || lock.current) return;
    wait(true);
    lock.current = true;
    try {
      const login = await client.auth.signInAnonymously({
        options: { captchaToken: challenge || undefined },
      });
      if (login.error || !login.data.user?.is_anonymous) throw Error();
      const result = await client.rpc("claim_invite", {
        token: secret.current,
        consent_version: "v1",
      });
      if (result.error) throw Error();
      secret.current = "";
      if (result.data !== true) {
        go("invalid");
        return;
      }
      lock.current = false;
      await perform();
    } catch {
      setChallenge("");
      go("error");
    } finally {
      wait(false);
      lock.current = false;
    }
  }
  const feed = board?.events.find((e) => e.kind === "feed");
  const sleep = board?.events.find(
    (e) => e.kind === "sleep" && !e.ended_at && e.mine,
  );
  const add = (action: string, side_value?: string) =>
    perform({ action, side_value, event_key: crypto.randomUUID() });
  return (
    <main className="village guest" lang={lang}>
      <b className="brand">{m.brand}</b>
      {phase === "loading" ? (
        <Skeleton kind="guest" lang={lang} />
      ) : (
        busy && <Skeleton kind="inline" lang={lang} />
      )}
      {phase === "consent" && (
        <section className="entry village">
          <h1>{t.consent}</h1>
          <p>{t.agree}</p>
          {site && <Turnstile site={site} lang={lang} onToken={setChallenge} />}
          <button
            className="primary"
            disabled={busy || (!!site && !challenge)}
            onClick={join}
          >
            {t.continue}
          </button>
        </section>
      )}
      {phase === "invalid" && (
        <p className="entry" role="alert">
          {t.invalid}
        </p>
      )}
      {phase === "error" && (
        <div role="alert">
          {m.failed}
          <button
            onClick={() =>
              secret.current
                ? go("consent")
                : db.current
                  ? perform(pending.current || { action: "read" })
                  : location.reload()
            }
          >
            {m.retry}
          </button>
        </div>
      )}
      {phase === "ready" && board && (
        <>
          <h1>{board.alias}</h1>
          {feed && (
            <p className="entry" role="status">
              {t.recent} · {stamp(feed.started_at, lang)} ·{" "}
              {feed.side && t[feed.side]}
            </p>
          )}
          <fieldset disabled={busy} className="entry village">
            <legend>{t.feed}</legend>
            <div className="grid grid-cols-3 gap-2">
              {(["left", "right", "bottle"] as const).map((s) => (
                <button key={s} onClick={() => add("feed", s)}>
                  {t[s]}
                </button>
              ))}
            </div>
            <button
              className="primary"
              onClick={() =>
                sleep
                  ? perform({ action: "stop", target: sleep.id })
                  : add("sleep")
              }
            >
              {sleep ? t.stop : t.start}
            </button>
            <button onClick={() => add("nappy")}>{t.nappy}</button>
          </fieldset>
          <section className="entry village">
            <h2>{t.tasks}</h2>
            {!board.tasks.length && <p>{t.empty}</p>}
            {board.tasks.map((a) => (
              <div key={a.id} className="guestTask stitched">
                <StitchStatus
                  state={a.status}
                  label={t.self + " · " + t[a.status]}
                  name={t.self}
                />
                <strong>{a.public_title}</strong>
                <small>
                  {stamp(a.due_at, lang, true)}
                  {a.status !== "done" && " · " + relativeTime(a.due_at, lang)}
                </small>
                {a.status !== "done" && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      perform({
                        action: a.status === "assigned" ? "accept" : "done",
                        target: a.id,
                      })
                    }
                  >
                    {a.status === "assigned" ? t.accept : t.done}
                  </button>
                )}
              </div>
            ))}
          </section>
          <section className="entry village">
            <h2>{t.log}</h2>
            {!board.events.length && <p>{t.empty}</p>}
            <ol className="careThread">
              {board.events.map((e) => (
                <CareRow key={e.id} event={e} lang={lang}>
                  {e.by_owner && <small> · {t.mother}</small>}
                  {e.mine && Date.now() - Date.parse(e.started_at) < 900000 && (
                    <button
                      disabled={busy}
                      onClick={() => perform({ action: "undo", target: e.id })}
                    >
                      {t.undo}
                    </button>
                  )}
                </CareRow>
              ))}
            </ol>
          </section>
          <button disabled={busy} onClick={() => perform()}>
            {t.refresh}
          </button>
          <button
            disabled={busy}
            onClick={async () => {
              active.current = false;
              show(undefined);
              go("invalid");
              const result = await db.current?.auth.signOut({ scope: "local" });
              if (result?.error) {
                localStorage.removeItem("maaya-caregiver");
                location.replace("/c");
              }
            }}
          >
            {t.exit}
          </button>
        </>
      )}
    </main>
  );
}
