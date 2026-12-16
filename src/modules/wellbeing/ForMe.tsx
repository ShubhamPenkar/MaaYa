"use client";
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
const faces = ["😢", "🙁", "😐", "🙂", "😊"];
function focus(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

export default function ForMe({ lang }: { lang: Locale }) {
  const t = messages[lang],
    m = t.me;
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
  const [choice, pick] = useState(0),
    [note, setNote] = useState("");
  const [busy, setBusy] = useState(true),
    [error, fail] = useState(""),
    [notice, announce] = useState("");
  const [selected, select] = useState<Journal>(),
    [draft, edit] = useState<string>(),
    [confirm, ask] = useState(false);
  const days = fortnight(moods ?? [], now),
    today = days[13];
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
    try {
      const result = await wellbeing(cmd);
      if (!result) {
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
        announce(m.checked);
        focus("checked");
      } else {
        if (cmd.op === "delete") {
          setEntries(entries.filter((x) => x.id !== cmd.id));
          announce(m.removed);
        } else {
          const row = result.entries![0];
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
      <RecordStatus
        lang={lang}
        busy={busy}
        error={error}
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
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              void run({ op: "mood", date: today.date, mood: choice, note });
            }}
          >
            <fieldset disabled={busy}>
              <legend id="checked" tabIndex={-1}>
                {m.how}
              </legend>
              <div className="choices">
                {m.labels.map((label, i) => (
                  <label key={label}>
                    <input
                      type="radio"
                      name="feeling"
                      required
                      checked={choice === i + 1}
                      onChange={() => {
                        clear();
                        pick(i + 1);
                      }}
                    />
                    <span aria-hidden>{faces[i]}</span>
                    {label}
                  </label>
                ))}
              </div>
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
                <button className="primary" disabled={!choice}>
                  {today.entry ? m.update : m.check}
                </button>
              </div>
            </fieldset>
            {notice === m.checked && <p role="status">{notice}</p>}
          </form>
          <div className="entry">
            <h3>{m.history}</h3>
            <ol className="strip" aria-label={m.history}>
              {days.map(({ date: d, entry }) => {
                const label =
                  date.format(new Date(d)) +
                  " · " +
                  (entry ? m.labels[entry.mood - 1] : m.gap);
                return (
                  <li key={d} title={label}>
                    <span className="sr-only">{label}</span>
                    <span aria-hidden>
                      {entry ? faces[entry.mood - 1] : "–"}
                      <br />
                      {Number(d.slice(-2))}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
          <div>
            <h2 id="journal" tabIndex={-1}>
              {m.journal}
            </h2>
            <p>{m.private}</p>
            {notice && notice !== m.checked && <p role="status">{notice}</p>}
            {draft !== undefined ? (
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
                    : Array.from(draft).length + " / 10000"}
                </small>
                <div>
                  <button className="primary" disabled={busy}>
                    {t.saveItem}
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
            ) : selected ? (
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
            ) : (
              <>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => {
                    clear();
                    edit("");
                    focus("body");
                  }}
                >
                  {m.write}
                </button>
                {entries.map((row) => (
                  <button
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
                    <small>{date.format(new Date(row.created_at))}</small>
                    <span className="block truncate">
                      {row.body.trim().split(/\r?\n/, 1)[0]}
                    </span>
                  </button>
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
