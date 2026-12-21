"use client";
import Skeleton from "@/components/Skeleton";
import { doneFeedback } from "@/components/StitchStatus";
import { relativeTime } from "@/modules/village/shared";
import { Hand, ReminderMark, OnIt, TodayLogs } from "@/modules/village/Owner";
import Daybreak from "@/components/Daybreak";
import { motion } from "motion/react";
import { useMovement, spring } from "@/components/movement";
import { Sheet, Notice } from "@/components/Sheet";
import { Check, Plus, Undo2, Pencil, Trash2 } from "lucide-react";

import RecordStatus from "@/components/RecordStatus";
import { useEffect, useRef, useState } from "react";
import { messages, type Locale } from "@/i18n/locales";
import { group, india } from "@/validation/reminders";
import { reminders, type Command, type Reminder } from "./actions";
type Draft = { title: string; date: string; time: string; id?: string };
export default function Reminders({
  lang,
  suggestions,
  first,
  hour,
  initialTime,
}: {
  lang: Locale;
  suggestions: string[];
  first: string;
  hour: number;
  initialTime: number;
}) {
  const t = messages[lang],
    enabled = useMovement();
  const [knot, tie] = useState("");
  const [notice, show] = useState("");
  const [rows, set] = useState<Reminder[]>();
  const [busy, wait] = useState(true);
  const [error, report] = useState("");
  const [draft, edit] = useState<Draft>();
  const [deletedId, offer] = useState("");
  const [now, tick] = useState(initialTime);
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
    show("");
    const previous = rows;
    if (cmd.op === "delete") set(rows?.filter((x) => x.id !== cmd.id));
    if (cmd.op === "done") doneFeedback();
    if (cmd.op === "done" && enabled) {
      tie(cmd.id);
    }
    if ((!enabled && cmd.op === "done") || cmd.op === "undo")
      set(
        rows?.map((x) =>
          x.id !== cmd.id
            ? x
            : {
                ...x,
                completed_at:
                  cmd.op === "done" ? new Date().toISOString() : null,
              },
        ),
      );
    report("");
    try {
      const [result] = await Promise.all([
        reminders(cmd),
        cmd.op === "done" && enabled
          ? new Promise((resolve) => setTimeout(resolve, 300))
          : undefined,
      ]);
      if (!result.rows) {
        set(previous);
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
        if (cmd.op === "save") {
          edit(undefined);
          show(t.savedReminder);
        }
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
      set(previous);
      report("failed");
    } finally {
      tie("");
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
  function open(title = "", r?: Reminder, when?: number) {
    const [date, time] = india(
      r ? Date.parse(r.due_at) : (when ?? Date.now() + 3600000),
    ).split("T");
    edit({ title, date, time, id: r?.id });
    report("");
    focus("title");
  }
  const clock = new Intl.DateTimeFormat(lang + "-IN", {
      timeZone: "Asia/Kolkata",
      timeStyle: "short",
    }),
    day = new Intl.DateTimeFormat(lang + "-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
    });
  const fmt = new Intl.DateTimeFormat(lang + "-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
  const localDay = india(now).slice(0, 10);
  const sorted = [...(rows ?? [])].sort(
    (a, b) => Date.parse(a.due_at) - Date.parse(b.due_at),
  );
  const next = sorted.find(
    (r) => !r.completed_at && Date.parse(r.due_at) >= now,
  );
  const relative = next ? relativeTime(next.due_at, lang, now) : "";
  function card(r: Reminder) {
    const k = group(r, now);
    return (
      <div
        role="group"
        aria-label={r.title}
        className={"stitch " + k}
        key={r.id}
      >
        <time dateTime={r.due_at} title={fmt.format(new Date(r.due_at))}>
          {!india(Date.parse(r.due_at)).startsWith(localDay) && (
            <small>
              {day.format(new Date(r.due_at))}
              <br />
            </small>
          )}
          {clock.format(new Date(r.due_at))}
        </time>
        <span className={knot === r.id ? "pin tying" : "pin"}>
          {knot === r.id && enabled && (
            <svg viewBox="0 0 24 24" aria-hidden>
              <motion.path
                strokeWidth={2.5}
                stroke="currentColor"
                fill="none"
                strokeLinecap="round"
                initial={{
                  d: "M2 12 C6 12 9 12 12 12 C15 12 18 12 22 12",
                }}
                animate={{
                  d: "M2 15 C26 -3 22 24 12 15 C2 3 3 24 22 7",
                }}
                transition={{ ...spring, duration: 0.3 }}
              />
            </svg>
          )}
          {r.completed_at && <Check size={15} />}
        </span>
        <motion.div
          className="threadCard stitched"
          layoutId={enabled ? "rem-" + r.id : undefined}
          transition={spring}
        >
          <ReminderMark
            lang={lang}
            id={r.id}
            due={r.due_at}
            done={!!r.completed_at || knot === r.id}
            now={now}
          />
          <strong>
            <span>{r.title}</span>
            {k === "overdue" && <small>{t.overdue}</small>}
          </strong>
          <div>
            <button
              disabled={busy}
              onClick={() =>
                run({ op: r.completed_at ? "undo" : "done", id: r.id })
              }
            >
              {r.completed_at ? <Undo2 /> : <Check />}
              <span className="sr-only">
                {r.completed_at ? t.undo : t.complete}
              </span>
            </button>
            <button disabled={busy} onClick={() => open(r.title, r)}>
              <Pencil />
              <span className="sr-only">{t.modify}</span>
            </button>
            <button
              disabled={busy || !!deletedId}
              onClick={() => run({ op: "delete", id: r.id })}
            >
              <Trash2 />
              <span className="sr-only">{t.remove}</span>
            </button>
          </div>
          {!r.completed_at && r.source !== "vaccination" && (
            <Hand lang={lang} id={r.id} due={r.due_at} />
          )}
        </motion.div>
      </div>
    );
  }
  const done = sorted.filter((r) => r.completed_at);
  const todayDone = done.filter((r) =>
    india(Date.parse(r.completed_at!)).startsWith(localDay),
  );
  const pastDone = done.filter((r) => !todayDone.includes(r));
  const events = sorted
    .filter((r) => !r.completed_at)
    .map((r) => ({ at: Date.parse(r.due_at), node: card(r) }));
  if (now) {
    events.push({
      at: now,
      node: (
        <div className="stitch now" key="now">
          <time>{clock.format(now)}</time>
          <span className="pin" />
          <b>{t.now}</b>
        </div>
      ),
    });
    suggestions.forEach((title, i) => {
      const hour =
        title === t.water
          ? 15
          : title === t.time
            ? 19
            : title === t.visit
              ? 11
              : [10, 16, 19][i];
      const at = Date.parse(localDay + "T" + hour + ":00:00+05:30");
      if (
        sorted.some(
          (r) =>
            r.title === title &&
            india(Date.parse(r.due_at)).startsWith(localDay),
        )
      )
        return;
      events.push({
        at,
        node: (
          <div className="stitch ghost" key={title}>
            <time>{clock.format(at)}</time>
            <span className="pin" />
            <button
              disabled={busy || !rows}
              aria-label={title}
              title={t.suggest}
              onClick={() => open(title, undefined, at)}
            >
              {title}
              <Plus aria-hidden size={18} />
            </button>
          </div>
        ),
      });
    });
  }
  return (
    <>
      <Daybreak
        initial={hour}
        first={first}
        lang={lang}
        date={
          now
            ? new Intl.DateTimeFormat(lang + "-IN", {
                weekday: "long",
                day: "numeric",
                month: "long",
                timeZone: "Asia/Kolkata",
              }).format(now)
            : ""
        }
        next={
          !rows ? (
            busy ? (
              <Skeleton lang={lang} kind="inline" />
            ) : (
              ""
            )
          ) : next ? (
            t.nextUp +
            " · " +
            next.title +
            " · " +
            clock.format(Date.parse(next.due_at)) +
            " · " +
            relative
          ) : (
            t.calm
          )
        }
      />
      <OnIt lang={lang} />
      <TodayLogs lang={lang} />
      <div className="records planner" aria-busy={busy}>
        <h2 className="sr-only" ref={heading} tabIndex={-1}>
          {t.reminders}
        </h2>
        {notice && !deletedId && (
          <Notice text={notice} reset={() => show("")} />
        )}
        <RecordStatus
          lang={lang}
          kind="today"
          busy={busy}
          error={draft ? "" : error}
          loaded={!!rows}
          retry={() => run({ op: "list" })}
        />
        {draft && (
          <Sheet
            origin={draft.id ? "rem-" + draft.id : undefined}
            lang={lang}
            title={draft.id ? t.modify + " · " + t.reminders : t.newReminder}
            busy={busy}
            error={error}
            close={() => {
              edit(undefined);
              report("");
              focus();
            }}
          >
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
                  {k === "title"
                    ? t.subject
                    : k === "date"
                      ? t.date
                      : t.timeIST}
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
                <button className="primary" disabled={busy}>
                  {t.saveReminder}
                </button>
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
          </Sheet>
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
        {rows && (
          <div className="timeline">
            <svg className="thread" aria-hidden>
              <line
                x1="2"
                x2="2"
                y1="0"
                y2="100%"
                stroke="currentColor"
                strokeWidth="2"
                strokeDasharray="5 5"
              />
            </svg>
            {events.sort((a, b) => a.at - b.at).map((e) => e.node)}
          </div>
        )}
        {rows && (
          <details>
            <summary>
              {t.doneToday} ({todayDone.length})
            </summary>
            {todayDone.map(card)}
          </details>
        )}
        {!!pastDone.length && (
          <details>
            <summary>
              {t.done} ({pastDone.length})
            </summary>
            {pastDone.map(card)}
          </details>
        )}
        {rows && !draft && (
          <button
            className="primary fab"
            aria-label={t.newReminder}
            onClick={() => open()}
            disabled={busy}
          >
            <Plus size={28} />
          </button>
        )}
      </div>
    </>
  );
}
