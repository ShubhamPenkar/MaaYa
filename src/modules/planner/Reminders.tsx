"use client";
import RecordStatus from "@/components/RecordStatus";
import { useEffect, useRef, useState } from "react";
import { messages, type Locale } from "@/i18n/locales";
import { group, india } from "@/validation/reminders";
import { reminders, type Command, type Reminder } from "./actions";
type Draft = { title: string; date: string; time: string; id?: string };
export default function Reminders({
  lang,
  suggestions,
}: {
  lang: Locale;
  suggestions: string[];
}) {
  const t = messages[lang];
  const [rows, set] = useState<Reminder[]>();
  const [busy, wait] = useState(true);
  const [error, report] = useState("");
  const [draft, edit] = useState<Draft>();
  const [deletedId, offer] = useState("");
  const [now, tick] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null),
    form = useRef<HTMLFormElement>(null);
  const focus = (field?: string) =>
    requestAnimationFrame(() => {
      const el = field
        ? form.current?.querySelector<HTMLInputElement>(
            '[name="' + field + '"]',
          )
        : heading.current;
      el?.focus();
    });
  async function run(cmd: Command) {
    wait(true);
    report("");
    try {
      const result = await reminders(cmd);
      if (!result.rows) {
        report(result.error || "failed");
        if (result.error && result.error !== "failed") focus(result.error);
        return;
      }
      const items = result.rows;
      if (cmd.op === "list") set(items);
      else {
        set((old) => [
          ...(old || []).filter((r) =>
            cmd.op === "delete" ? r.id !== cmd.id : r.id !== items[0]?.id,
          ),
          ...items,
        ]);
        if (cmd.op === "save") edit(undefined);
        if (cmd.op === "delete" || cmd.op === "undelete")
          offer(cmd.op === "delete" ? cmd.id : "");
        if (cmd.op === "delete")
          requestAnimationFrame(() =>
            document.querySelector<HTMLButtonElement>(".undo button")?.focus(),
          );
        else focus();
      }
      tick(Date.now());
    } catch {
      report("failed");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    const start = setTimeout(() => void run({ op: "list" }), 0);
    const clock = setInterval(() => tick(Date.now()), 15000);
    return () => {
      clearTimeout(start);
      clearInterval(clock);
    };
  }, []);
  useEffect(() => {
    if (!deletedId) return;
    const timer = setTimeout(() => {
      if (document.activeElement?.closest(".undo")) heading.current?.focus();
      offer("");
    }, 5000);
    return () => clearTimeout(timer);
  }, [deletedId]);
  function open(title = "", r?: Reminder) {
    const [date, time] = india(
      r ? Date.parse(r.due_at) : Date.now() + 3600000,
    ).split("T");
    edit({ title, date, time, id: r?.id });
    report("");
    focus("title");
  }
  const fmt = new Intl.DateTimeFormat(lang + "-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
  return (
    <div className="records" aria-busy={busy}>
      <h2 ref={heading} tabIndex={-1}>
        {t.reminders}
      </h2>
      <RecordStatus
        lang={lang}
        busy={busy}
        error={error}
        loaded={!!rows}
        retry={() => run({ op: "list" })}
      />
      {rows && !draft && (
        <>
          {!rows.length && <p>{t.noReminder}</p>}
          <button disabled={busy} className="primary" onClick={() => open()}>
            {rows.length ? t.newReminder : t.firstReminder}
          </button>
        </>
      )}
      {draft && (
        <form
          ref={form}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void run({ op: "save", ...draft });
          }}
        >
          {(["title", "date", "time"] as const).map((k) => (
            <label key={k}>
              {k === "title" ? t.subject : k === "date" ? t.date : t.timeIST}
              <input
                name={k}
                type={k === "title" ? "text" : k}
                required
                maxLength={k === "title" ? 120 : undefined}
                min={
                  k === "date" && !draft.id
                    ? india(now).slice(0, 10)
                    : undefined
                }
                value={draft[k]}
                onChange={(e) => {
                  report("");
                  edit({ ...draft, [k]: e.target.value });
                }}
                aria-invalid={error === k}
                aria-describedby={error === k ? "rem-error" : undefined}
              />
              {error === k && (
                <span id="rem-error" role="alert">
                  {k === "title"
                    ? t.badTitle
                    : k === "date"
                      ? t.badDate
                      : t.badTime}
                </span>
              )}
            </label>
          ))}
          {draft.date === india(now).slice(0, 10) &&
            draft.time &&
            draft.time <= india(now).slice(11) && (
              <p role="status">{t.pastWarning}</p>
            )}
          <div>
            <button disabled={busy}>{t.saveItem}</button>
            <button
              disabled={busy}
              type="button"
              onClick={() => {
                report("");
                edit(undefined);
                focus();
              }}
            >
              {t.cancel}
            </button>
          </div>
        </form>
      )}
      {deletedId && (
        <div className="undo" role="status">
          {t.deleted}
          <button
            disabled={busy}
            onClick={() => run({ op: "undelete", id: deletedId })}
          >
            {t.undo}
          </button>
        </div>
      )}
      {(["overdue", "today", "upcoming", "done"] as const).map((k) => {
        const list = rows
          ?.filter((r) => group(r, now) === k)
          .sort((a, b) => Date.parse(a.due_at) - Date.parse(b.due_at));
        if (!list?.length) return null;
        const content = list.map((r) => (
          <div role="group" aria-label={r.title} className="entry" key={r.id}>
            <strong>{r.title}</strong>
            <p>
              <time dateTime={r.due_at}>{fmt.format(new Date(r.due_at))}</time>
            </p>
            <button
              disabled={busy}
              onClick={() =>
                run({ op: r.completed_at ? "undo" : "done", id: r.id })
              }
            >
              {r.completed_at ? t.undo : t.complete}
            </button>
            <button disabled={busy} onClick={() => open(r.title, r)}>
              {t.modify}
            </button>
            <button
              disabled={busy || !!deletedId}
              onClick={() => run({ op: "delete", id: r.id })}
            >
              {t.remove}
            </button>
          </div>
        ));
        return k === "done" ? (
          <details key={k}>
            <summary>
              {t.done} ({list.length})
            </summary>
            {content}
          </details>
        ) : (
          <div key={k}>
            <h3>{t[k]}</h3>
            {content}
          </div>
        );
      })}
      <div className="sample">
        <h3>{t.suggestions}</h3>
        {suggestions.map((title) => (
          <div className="entry" key={title}>
            {title}
            <div>
              <button
                disabled={busy || !rows || !!draft}
                onClick={() => open(title)}
              >
                {t.suggest}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
