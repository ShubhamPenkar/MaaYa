"use client";
import { useEffect, useState } from "react";
import { enqueue, pending, changed } from "../device/queue";
import { copy as deviceCopy } from "../device/copy";
import { Moon, Sun } from "lucide-react";
import { copy as village, type Care } from "../village/shared";
import { copy } from "./copy";
import { messages, type Locale } from "@/i18n/locales";
import type { Speech } from "./voice";
import { useSampleMedia } from "../assist/MediaGate";
import { MicButton } from "./MicButton";
import { record, type Entry } from "./actions";
import StitchStatus from "@/components/StitchStatus";
import "./baby.css";
export type OwnerEvent = Care & {
  recorded_by: string;
  logged_at: string | null;
};
type Props = {
  owner: string;
  child: string;
  name: string;
  events: OwnerEvent[];
  lang: Locale;
  reload: () => Promise<void>;
};
export function BabyLog({ owner, child, events, lang, name, reload }: Props) {
  const samples = useSampleMedia();
  const v = village[lang],
    t = copy[lang];
  const [night, toggle] = useState(false),
    [offer, suggest] = useState(false),
    [now, tick] = useState(0);
  const [earlier, offset] = useState("0"),
    [custom, setCustom] = useState(false),
    [speech, receive] = useState<Speech | null>(null);
  const [busy, wait] = useState(false),
    [message, say] = useState("");
  useEffect(() => {
    function refresh() {
      const clock = new Date();
      tick(clock.getTime());
      suggest(clock.getHours() >= 22 || clock.getHours() < 6);
    }
    refresh();
    const timer = setInterval(refresh, 30000);
    try {
      toggle(localStorage.getItem("maaya-night") === "1");
    } catch {
      /* Storage unavailable. Keep the in-memory preference. */
    }
    return () => clearInterval(timer);
  }, []);
  const [offlineSleep, track] = useState<string>();
  useEffect(() => {
    let active = true;
    async function read() {
      try {
        let key: string | undefined;
        for (const { entry } of await pending(owner)) {
          if (entry.child !== child) continue;
          if (entry.op === "log" && entry.kind === "sleep") key = entry.key;
          if (entry.op === "stop") key = undefined;
        }
        if (active) track(key);
      } catch {
        /* online controls remain available */
      }
    }
    void read();
    window.addEventListener(changed, read);
    window.addEventListener("maaya-synced", read);
    return () => {
      active = false;
      window.removeEventListener(changed, read);
      window.removeEventListener("maaya-synced", read);
    };
  }, [child, owner]);
  const sleep = offlineSleep
    ? { id: offlineSleep }
    : events.find((e) => e.kind === "sleep" && !e.ended_at);
  const feed = events.find((e) => e.kind === "feed");
  function elapsed(minutes: number) {
    const n = new Intl.NumberFormat(lang + "-IN");
    if (!minutes) return v.now;
    return t.ago.replace(
      "{n}",
      [
        minutes >= 60 && n.format(Math.floor(minutes / 60)) + " " + v.hours,
        minutes % 60 > 0 && n.format(minutes % 60) + " " + v.minutes,
      ]
        .filter(Boolean)
        .join(" "),
    );
  }
  async function submit(entry: Entry) {
    wait(true);
    say("");
    try {
      if (!navigator.onLine) {
        await enqueue(owner, entry);
        offset("0");
        setCustom(false);
        receive(null);
        say(deviceCopy[lang].offline);
        return;
      }
      const result = await record(owner, entry);
      if (result !== "ok") throw Error();
      receive(null);
      offset("0");
      setCustom(false);
      say(t.saved);
      tick(Date.now());
      await reload();
    } catch {
      if (!navigator.onLine) {
        try {
          await enqueue(owner, entry);
          offset("0");
          setCustom(false);
          receive(null);
          say(deviceCopy[lang].offline);
        } catch {
          say(t.error);
        }
      } else say(t.error);
    } finally {
      wait(false);
    }
  }
  function log(
    kind: Speech["kind"],
    side: Speech["side"],
    minutes = earlier.trim() ? Number(earlier) : NaN,
  ) {
    if (
      kind === "unknown" ||
      !Number.isInteger(minutes) ||
      minutes < 0 ||
      minutes > 2880
    ) {
      say(t.error);
      return;
    }
    const at = new Date(Date.now() - minutes * 60000).toISOString();
    if (kind === "stop") {
      if (sleep)
        void submit({
          op: "stop",
          byKey: !!offlineSleep,
          id: sleep.id,
          child,
          at,
        });
      return;
    }
    void submit({ op: "log", kind, side, key: crypto.randomUUID(), child, at });
  }
  const canSave =
    speech &&
    speech.confidence >= 0.8 &&
    speech.kind !== "unknown" &&
    (speech.kind !== "feed" || speech.side) &&
    (speech.kind !== "stop" || sleep) &&
    (speech.kind !== "sleep" || !sleep);
  const undo = events.filter(
    (e) =>
      e.recorded_by === owner &&
      now - Date.parse(e.logged_at ?? e.started_at) < 900000,
  );
  return (
    <section
      aria-label={name + " · " + t.log}
      className="babyLog"
      data-night={night}
    >
      <div className="logHead">
        <strong>{t.log}</strong>
        <button
          aria-pressed={night}
          onClick={() => {
            toggle(!night);
            try {
              localStorage.setItem("maaya-night", night ? "0" : "1");
            } catch {
              /* Storage unavailable. Keep the in-memory preference. */
            }
          }}
        >
          {night ? <Sun size={18} /> : <Moon size={18} />}
          {night ? t.day : offer ? t.ask : t.night}
        </button>
      </div>
      <strong className="lastFeed">
        {feed?.side
          ? v.recent +
            " · " +
            v[feed.side] +
            " · " +
            elapsed(
              Math.max(
                0,
                Math.floor((now - Date.parse(feed.started_at)) / 60000),
              ),
            )
          : t.empty}
      </strong>
      {samples && <MicButton lang={lang} receive={receive} disabled={busy} />}
      {speech &&
        (canSave ? (
          <button
            className="confirmVoice"
            disabled={busy}
            onClick={() =>
              log(
                speech.kind,
                speech.kind === "feed" ? speech.side : null,
                speech.minutes_ago,
              )
            }
          >
            {[
              v[speech.kind as "feed" | "stop" | "sleep" | "nappy"],
              speech.side && v[speech.side],
              elapsed(speech.minutes_ago),
            ]
              .filter(Boolean)
              .join(" · ")}{" "}
            — {t.save}
          </button>
        ) : (
          <p role="status">
            {speech.transcript} · {t.unclear}
          </p>
        ))}
      {speech && (
        <button onClick={() => receive(null)}>{messages[lang].cancel}</button>
      )}
      <fieldset className="timeChips" disabled={busy}>
        <legend>{t.earlier}</legend>
        {["0", "10", "20", "30"].map((value) => (
          <button
            type="button"
            key={value}
            aria-label={value === "0" ? t.now : elapsed(Number(value))}
            aria-pressed={!custom && earlier === value}
            onClick={() => {
              setCustom(false);
              offset(value);
              say("");
            }}
          >
            {value === "0"
              ? t.now
              : new Intl.NumberFormat(lang + "-IN").format(Number(value))}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={custom}
          onClick={() => {
            if (!custom) offset("");
            setCustom(true);
            say("");
          }}
        >
          {t.other}
        </button>
        {custom && (
          <label>
            {t.earlier}
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={2880}
              required
              value={earlier}
              onChange={(e) => offset(e.target.value)}
            />
          </label>
        )}
      </fieldset>
      <fieldset disabled={busy}>
        <legend>{v.feed}</legend>
        {(["left", "right", "bottle"] as const).map((s) => (
          <button key={s} onClick={() => log("feed", s)}>
            {v[s]}
          </button>
        ))}
      </fieldset>
      <div className="logActions">
        <button
          disabled={busy}
          onClick={() => log(sleep ? "stop" : "sleep", null)}
        >
          {sleep ? v.stop : v.start}
        </button>
        <button disabled={busy} onClick={() => log("nappy", null)}>
          {v.nappy}
        </button>
      </div>
      {message && (
        <div role="status" className="stitched">
          <StitchStatus
            state={message === t.saved ? "done" : "waiting"}
            label={message}
          />
        </div>
      )}
      {undo.map((e) => (
        <button
          disabled={busy}
          key={e.id}
          onClick={() =>
            submit({
              op: "undo",
              child,
              id: e.id,
              at: new Date().toISOString(),
            })
          }
        >
          {v.undo} · {v[e.side ?? e.kind]} ·{" "}
          {elapsed(
            Math.max(0, Math.floor((now - Date.parse(e.started_at)) / 60000)),
          )}
        </button>
      ))}
    </section>
  );
}
