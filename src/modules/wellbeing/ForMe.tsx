"use client";
import { useMovement, spring } from "@/components/movement";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import RecordStatus from "@/components/RecordStatus";
import { messages, type Locale } from "@/i18n/locales";
import { india } from "@/validation/reminders";
import {
  fortnight,
  journalSchema,
  moodSchema,
  type Mood,
} from "@/validation/wellbeing";
import { wellbeing, type Journal, type Request } from "./actions";
import { Sheet, Notice } from "@/components/Sheet";
import {
  Frown,
  Angry,
  Meh,
  Smile,
  Laugh,
  LockKeyhole,
  NotebookPen,
} from "lucide-react";
const faces = [Angry, Frown, Meh, Smile, Laugh];
function focus(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

export default function ForMe({ lang }: { lang: Locale }) {
  const t = messages[lang],
    m = t.me;
  const enabled = useMovement();
  const [shownDay, describe] = useState("");
  const [arrived, mark] = useState("");
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener("offline", sync);
    window.addEventListener("online", sync);
    return () => {
      window.removeEventListener("offline", sync);
      window.removeEventListener("online", sync);
    };
  }, []);
  const [moods, setMoods] = useState<Mood[]>(),
    [now, setNow] = useState(0);
  const [entries, setEntries] = useState<Journal[]>([]),
    [more, setMore] = useState(false);
  const [modal, open] = useState(false);
  const [choice, pick] = useState(0),
    [note, setNote] = useState("");
  const [busy, setBusy] = useState(true),
    [error, fail] = useState(""),
    [notice, announce] = useState("");
  const [selected, select] = useState<Journal>(),
    [draft, edit] = useState<string>(),
    [confirm, ask] = useState(false);
  useEffect(() => {
    if (!enabled || !choice) return;
    const body = document.body;
    body.dataset.mood = String(choice);
    return () => {
      delete body.dataset.mood;
    };
  }, [choice, enabled]);
  const days = fortnight(moods ?? [], now),
    today = days[13];
  const dayNumber = Math.floor(Date.parse(today.date) / 86400000);
  const weekLength = ((new Date(today.date).getUTCDay() + 6) % 7) + 1;
  const count = days.slice(-weekLength).filter((d) => d.entry).length;
  const nf = new Intl.NumberFormat(lang + "-IN");
  const prompt = [t.question, t.tomorrow, t.moment][dayNumber % 3];
  const date = new Intl.DateTimeFormat(lang + "-IN", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  });
  function clear() {
    fail("");
    announce("");
  }
  function close() {
    select(undefined);
    edit(undefined);
    ask(false);
    focus("journal");
  }
  async function run(cmd: Request) {
    clear();
    if (cmd.op === "mood" && !moodSchema.safeParse(cmd).success) {
      fail("note");
      focus("note");
      return;
    }
    if (cmd.op === "write" && !journalSchema.safeParse(cmd).success) {
      fail("body");
      focus("body");
      return;
    }
    setBusy(true);
    if (cmd.op === "mood")
      setMoods([
        ...(moods || []).filter((x) => x.entry_date !== cmd.date),
        { entry_date: cmd.date, mood: cmd.mood, note: cmd.note },
      ]);
    if (cmd.op === "delete") setEntries(entries.filter((x) => x.id !== cmd.id));
    if (cmd.op === "write") {
      const row = {
        id: cmd.id || "pending",
        body: cmd.body,
        created_at: new Date().toISOString(),
      };
      setEntries(
        cmd.id
          ? entries.map((x) => (x.id === cmd.id ? { ...x, body: cmd.body } : x))
          : [row, ...entries],
      );
    }
    function rollback() {
      setMoods(moods);
      setEntries(entries);
    }
    try {
      const result = await wellbeing(cmd);
      if (!result) {
        rollback();
        fail(
          cmd.op === "mood" && cmd.date !== india().slice(0, 10)
            ? "midnight"
            : "failed",
        );
        return;
      }
      if (cmd.op === "load") {
        setMore(!!result.more);
        if (cmd.offset) {
          setEntries([...entries, ...result.entries!]);
          focus(result.entries?.[0]?.id ?? "journal");
          return;
        }
        setNow(result.now);
        setEntries(result.entries!);
        setMoods(result.moods);
        const current = fortnight(result.moods!, result.now)[13].entry;
        pick(current?.mood ?? 0);
        setNote(current?.note ?? "");
      } else if (cmd.op === "mood") {
        setMoods([
          ...(moods || []).filter((x) => x.entry_date !== cmd.date),
          ...result.moods!,
        ]);
        open(false);
        announce(m.checked);
        focus("checked");
      } else {
        if (cmd.op === "delete") {
          setEntries(entries.filter((x) => x.id !== cmd.id));
          announce(m.removed);
        } else {
          const row = result.entries![0];
          if (!cmd.id) mark(row.id);
          setEntries(
            cmd.id
              ? entries.map((x) => (x.id === cmd.id ? row : x))
              : [row, ...entries],
          );
          announce(m.saved);
        }
        close();
      }
    } catch {
      rollback();
      fail("failed");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const start = setTimeout(() => void run({ op: "load" }), 0);
    return () => clearTimeout(start);
    // Only load on mount. Re-running on form edits would discard drafts.
  }, []);
  if (offline)
    return (
      <div className="records">
        <p role="alert">{m.offline}</p>
      </div>
    );
  return (
    <div className="records wellbeing" aria-busy={busy}>
      <fieldset className="entry" disabled={busy || !moods}>
        <legend id="checked" tabIndex={-1}>
          {m.how}
        </legend>
        <div className="choices">
          {m.labels.map((label, i) => {
            const Face = faces[i];
            return (
              <label key={label} data-level={i + 1}>
                {moods && (
                  <input
                    type="radio"
                    name="feeling"
                    onClick={() => {
                      if (choice === i + 1) {
                        clear();
                        open(true);
                      }
                    }}
                    required
                    checked={choice === i + 1}
                    onChange={() => {
                      clear();
                      pick(i + 1);
                      open(true);
                    }}
                  />
                )}
                <span className="bead">
                  <Face aria-hidden size={27} strokeWidth={1.6} />
                </span>
                {label}
              </label>
            );
          })}
        </div>
      </fieldset>
      <RecordStatus
        lang={lang}
        busy={busy}
        error={modal || draft !== undefined || selected ? "" : error}
        loaded={!!moods}
        retry={() => run({ op: "load" })}
      />
      {error === "midnight" && (
        <p role="alert">
          {m.midnight}{" "}
          <button onClick={() => location.reload()}>{t.retry}</button>
        </p>
      )}
      {moods && (
        <>
          {modal && (
            <Sheet
              title={m.labels[choice - 1]}
              lang={lang}
              busy={busy}
              close={() => {
                open(false);
                clear();
                pick(today.entry?.mood ?? 0);
                setNote(today.entry?.note ?? "");
                focus("checked");
              }}
              error={error}
            >
              <form
                autoComplete="off"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run({
                    op: "mood",
                    date: today.date,
                    mood: choice,
                    note,
                  });
                }}
              >
                {error === "midnight" && (
                  <p role="alert">
                    {m.midnight}
                    <button type="button" onClick={() => location.reload()}>
                      {t.retry}
                    </button>
                  </p>
                )}
                {choice === 1 && (
                  <aside role="status">
                    <p>{m.support}</p>
                    <a className="primary" href="tel:14416">
                      14416
                    </a>
                    <p>{m.trust}</p>
                  </aside>
                )}
                <label htmlFor="note">{m.note}</label>
                <textarea
                  id="note"
                  spellCheck={false}
                  rows={2}
                  value={note}
                  onChange={(e) => {
                    clear();
                    setNote(e.target.value);
                  }}
                  aria-invalid={error === "note"}
                  aria-describedby="note-limit"
                />
                <small
                  id="note-limit"
                  role={error === "note" ? "alert" : undefined}
                >
                  {error === "note"
                    ? m.noteError
                    : Array.from(note).length + " / 280"}
                </small>
                <div>
                  <button className="primary" disabled={!choice || busy}>
                    {today.entry ? m.update : m.check}
                  </button>
                </div>
              </form>
            </Sheet>
          )}
          {notice && <Notice text={notice} reset={() => announce("")} />}
          <div className="entry">
            <h2>{m.history}</h2>
            <ol className="strip" aria-label={m.history}>
              {days.map(({ date: d, entry }) => {
                const label =
                  date.format(new Date(d)) +
                  " · " +
                  (entry ? m.labels[entry.mood - 1] : m.gap);
                return (
                  <li key={d}>
                    <button
                      aria-label={label}
                      type="button"
                      onClick={() => describe(label)}
                    >
                      <span
                        aria-hidden
                        className={"dot d" + (entry?.mood || 0)}
                        data-level={entry?.mood}
                      />
                      <small aria-hidden>
                        {nf.format(Number(d.slice(-2)))}
                      </small>
                    </button>
                  </li>
                );
              })}
            </ol>
            <p className="historyDetail" role="status">
              {shownDay}
            </p>
            <strong>
              {t.thisWeek}: {nf.format(count)}
            </strong>
          </div>
          <div>
            <h2 id="journal" tabIndex={-1}>
              {m.journal}
            </h2>
            <p className="private">
              <LockKeyhole size={16} />
              {m.private}
            </p>

            {draft !== undefined ? (
              <Sheet
                title={m.journal}
                lang={lang}
                busy={busy}
                error={error}
                close={() => {
                  clear();
                  close();
                }}
              >
                <form
                  autoComplete="off"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run({ op: "write", id: selected?.id, body: draft });
                  }}
                >
                  <label htmlFor="body">{m.body}</label>
                  <textarea
                    id="body"
                    spellCheck={false}
                    rows={7}
                    disabled={busy}
                    value={draft}
                    onChange={(e) => {
                      clear();
                      edit(e.target.value);
                    }}
                    aria-invalid={error === "body"}
                    aria-describedby="body-limit"
                  />
                  <small
                    id="body-limit"
                    role={error === "body" ? "alert" : undefined}
                  >
                    {error === "body"
                      ? m.bodyError
                      : (draft.trim() ? draft.trim().split(/\s+/).length : 0) +
                        " " +
                        t.words +
                        " · " +
                        Array.from(draft).length +
                        " / 10000"}
                  </small>
                  <div>
                    <button className="primary" disabled={busy}>
                      {t.saveEntry}
                    </button>
                    <button
                      disabled={busy}
                      type="button"
                      onClick={() => {
                        clear();
                        edit(undefined);
                        focus(selected ? "opened" : "journal");
                      }}
                    >
                      {t.cancel}
                    </button>
                  </div>
                </form>
              </Sheet>
            ) : selected ? (
              <Sheet
                title={m.journal}
                lang={lang}
                busy={busy}
                error={error}
                close={() => {
                  clear();
                  close();
                }}
              >
                <div className="entry">
                  <h3 id="opened" tabIndex={-1}>
                    {date.format(new Date(selected.created_at))}
                  </h3>
                  <p className="whitespace-pre-wrap">{selected.body}</p>
                  {confirm ? (
                    <div role="group" aria-labelledby="confirm">
                      <p id="confirm" tabIndex={-1}>
                        {m.confirm}
                      </p>
                      <button
                        disabled={busy}
                        onClick={() => {
                          clear();
                          ask(false);
                          focus("opened");
                        }}
                      >
                        {t.cancel}
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => run({ op: "delete", id: selected.id })}
                      >
                        {t.deleteKid}
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        disabled={busy}
                        onClick={() => {
                          clear();
                          edit(selected.body);
                          focus("body");
                        }}
                      >
                        {t.modify}
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => {
                          clear();
                          ask(true);
                          focus("confirm");
                        }}
                      >
                        {t.remove}
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => {
                          clear();
                          close();
                        }}
                      >
                        {m.close}
                      </button>
                    </>
                  )}
                </div>
              </Sheet>
            ) : (
              <>
                <div className="daily">
                  <div>
                    <small>
                      <NotebookPen size={17} />
                      {t.dailyPrompt}
                    </small>
                    <p>{prompt}</p>
                  </div>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => {
                      clear();
                      edit("");
                      focus("body");
                    }}
                  >
                    {t.writeShort}
                  </button>
                </div>
                {entries.map((row) => (
                  <motion.button
                    initial={
                      enabled && arrived === row.id
                        ? { opacity: 0, y: -16 }
                        : false
                    }
                    animate={{ opacity: 1, y: 0 }}
                    transition={enabled ? spring : { duration: 0 }}
                    onAnimationComplete={() => {
                      if (arrived === row.id) mark("");
                    }}
                    className="journalRow"
                    disabled={busy}
                    key={row.id}
                    id={row.id}
                    onClick={() => {
                      clear();
                      select(row);
                      focus("opened");
                    }}
                  >
                    <time dateTime={row.created_at}>
                      {date.format(new Date(row.created_at))}
                    </time>
                    <span className="block truncate">
                      {row.body.trim().split(/\r?\n/, 1)[0]}
                    </span>
                    <small>
                      {nf.format(row.body.trim().split(/\s+/).length)}{" "}
                      {row.body.trim().split(/\s+/).length === 1
                        ? t.word
                        : t.words}
                    </small>
                  </motion.button>
                ))}
                {more && (
                  <button
                    disabled={busy}
                    onClick={() => run({ op: "load", offset: entries.length })}
                  >
                    {m.more}
                  </button>
                )}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
