"use client";
import Vaccines from "@/modules/vaccines/Vaccines";
import { Log } from "@/modules/village/Owner";
import { motion } from "motion/react";
import { useMovement, spring } from "@/components/movement";
import { Sheet, Notice } from "@/components/Sheet";
import { Baby, Flag } from "lucide-react";
import RecordStatus from "@/components/RecordStatus";
import { useState, useEffect, useRef } from "react";
import { type Locale, messages } from "@/i18n/locales";
import { age } from "@/validation/children";
import { india } from "@/validation/reminders";
import { children, type Request, type Kid } from "./actions";
export default function Children({ lang }: { lang: Locale }) {
  const t = messages[lang],
    enabled = useMovement();
  const [notice, show] = useState("");
  const [rows, set] = useState<Kid[]>();
  const [draft, edit] = useState<Kid>();
  const [confirm, ask] = useState<Kid>();
  const [busy, wait] = useState(true);
  const [error, report] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const focus = (key?: string) =>
    requestAnimationFrame(() => {
      (key ? document.getElementById(key) : heading.current)?.focus();
    });
  function close() {
    edit(undefined);
    ask(undefined);
    report("");
    focus();
  }
  async function run(cmd: Request) {
    wait(true);
    show("");
    const previous = rows;
    if (cmd.op === "delete") set(rows?.filter((r) => r.id !== cmd.id));
    report("");
    try {
      const { rows: items, error: problem } = await children(cmd);
      if (!items) {
        set(previous);
        report(problem || "failed");
        if (problem && problem !== "failed") focus(problem);
        return;
      }
      if (cmd.op === "list") set(items);
      else {
        set((old) =>
          cmd.op === "delete"
            ? (old || []).filter((k) => k.id !== cmd.id)
            : cmd.id
              ? (old || []).map((k) => (k.id === cmd.id ? items[0] : k))
              : [...(old || []), items[0]],
        );
        show(cmd.op === "delete" ? t.removedKid : t.savedKid);
        close();
      }
    } catch {
      set(previous);
      report("failed");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    const id = setTimeout(() => void run({ op: "list" }), 0);
    return () => clearTimeout(id);
  }, []);
  function open(k: Kid) {
    report("");
    edit(k);
    focus("display_name");
  }
  return (
    <div className="records" aria-busy={busy}>
      <h2 className="sr-only" ref={heading} tabIndex={-1}>
        {t.kids}
      </h2>
      {notice && <Notice text={notice} reset={() => show("")} />}
      <RecordStatus
        kind="child"
        lang={lang}
        busy={busy}
        error={draft || confirm ? "" : error}
        loaded={!!rows}
        retry={() => run({ op: "list" })}
      />
      {draft ? (
        <Sheet
          origin={draft.id ? "child-" + draft.id : undefined}
          lang={lang}
          title={draft.id ? t.editKid : t.addKid}
          busy={busy}
          error={error}
          close={close}
        >
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              void run({
                op: "save",
                id: draft.id || undefined,
                display_name: String(data.get("display_name")),
                born_on: String(data.get("born_on")),
              });
            }}
          >
            {(["display_name", "born_on"] as const).map((key) => (
              <label key={key}>
                {key === "display_name" ? t.kidName : t.born}
                <input
                  id={key}
                  name={key}
                  defaultValue={draft[key] || ""}
                  type={key === "display_name" ? "text" : "date"}
                  max={key === "born_on" ? india().slice(0, 10) : undefined}
                  maxLength={120}
                  required={key === "display_name"}
                  aria-invalid={error === key}
                  aria-describedby={error === key ? "kid-error" : undefined}
                  onChange={() => report("")}
                />
                {error === key && (
                  <span id="kid-error" role="alert">
                    {key === "display_name" ? t.badKid : t.badBirth}
                  </span>
                )}
              </label>
            ))}
            <div>
              <button className="primary" disabled={busy}>
                {draft.id ? t.changes : t.addKid}
              </button>
              <button type="button" disabled={busy} onClick={close}>
                {t.cancel}
              </button>
            </div>
          </form>
        </Sheet>
      ) : confirm ? (
        <Sheet
          lang={lang}
          title={t.remove}
          busy={busy}
          error={error}
          close={close}
        >
          <div role="group" aria-labelledby="question" className="entry">
            <p id="question">
              <strong>{confirm.display_name}</strong> · {t.confirmKid}
            </p>
            <button id="cancel-child" disabled={busy} onClick={close}>
              {t.cancel}
            </button>
            <button
              disabled={busy}
              onClick={() =>
                run({ op: "delete", id: confirm.id, confirmed: true })
              }
            >
              {t.deleteKid}
            </button>
          </div>
        </Sheet>
      ) : (
        rows && (
          <>
            {!rows.length && (
              <div className="empty">
                <div className="hoop">
                  <Baby size={68} strokeWidth={1.3} />
                </div>
                <p>{t.emptyKids}</p>
              </div>
            )}
            {rows.map((k) => (
              <motion.div
                layoutId={enabled ? "child-" + k.id : undefined}
                transition={spring}
                role="group"
                aria-label={k.display_name}
                className="entry childCard"
                key={k.id}
              >
                <div className="kid">
                  <span aria-hidden>
                    {k.display_name
                      .split(/\s+/)
                      .slice(0, 1)
                      .map(
                        (w) =>
                          Array.from(new Intl.Segmenter(lang).segment(w))[0]
                            ?.segment,
                      )
                      .join("")}
                  </span>
                  <div>
                    <h3>{k.display_name}</h3>
                    <p>{age(k.born_on, lang)}</p>
                  </div>
                </div>
                {k.born_on && <Birthday birth={k.born_on} lang={lang} />}
                <button disabled={busy} onClick={() => open(k)}>
                  {t.modify}
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    ask(k);
                    focus("cancel-child");
                  }}
                >
                  {t.remove}
                </button>
                <Vaccines
                  name={k.display_name}
                  key={k.born_on}
                  child={k.id}
                  birth={k.born_on}
                  lang={lang}
                />
                <Log name={k.display_name} lang={lang} child={k.id} />
              </motion.div>
            ))}{" "}
            <button
              className="primary"
              disabled={busy}
              onClick={() => open({ id: "", display_name: "", born_on: null })}
            >
              {rows.length ? t.addKid : t.addYours}
            </button>
            {!!rows.length && (
              <section className="milestone">
                <Flag aria-hidden size={24} />
                <h2>{t.milestones}</h2>
                <small>{t.soon}</small>
              </section>
            )}
          </>
        )
      )}
    </div>
  );
}

function Birthday({ birth, lang }: { birth: string; lang: Locale }) {
  const [y, m, d] = india().slice(0, 10).split("-").map(Number);
  const [by, bm, bd] = birth.split("-").map(Number);
  const completed =
    (y - by) * 12 +
    m -
    bm -
    Number(d < Math.min(bd, new Date(Date.UTC(y, m, 0)).getUTCDate()));
  const n = 12 - (completed % 12),
    year = 1 + Math.floor(completed / 12);
  const t = messages[lang],
    nf = new Intl.NumberFormat(lang + "-IN");
  const suffix =
    lang === "mr"
      ? "व्या"
      : lang === "hi"
        ? "वें"
        : {
            one: "st",
            two: "nd",
            few: "rd",
            other: "th",
            zero: "th",
            many: "th",
          }[new Intl.PluralRules("en", { type: "ordinal" }).select(year)];
  return (
    <p className="birthday">
      <svg
        width="42"
        height="42"
        viewBox="0 0 42 42"
        fill="none"
        strokeWidth="3"
        aria-hidden
      >
        <circle cx={21} cy={21} r={18} stroke="var(--soft)" />
        <circle
          cx={21}
          cy={21}
          r={18}
          stroke="var(--color-neem)"
          pathLength="12"
          strokeDasharray={12 - n + " 12"}
          transform="rotate(-90 21 21)"
          strokeLinecap="round"
        />
      </svg>
      {t.birthday
        .replace("{n}", nf.format(n) + " " + (n === 1 ? t.month : t.months))
        .replace("{age}", nf.format(year) + suffix)}
    </p>
  );
}
