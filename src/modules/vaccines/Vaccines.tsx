"use client";
import { useState, Fragment } from "react";
import {
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  Bell,
  Plus,
} from "lucide-react";
import { useSampleMedia } from "../assist/MediaGate";
import { Scan } from "../assist/CardScan";
import { Sheet } from "@/components/Sheet";
import StitchStatus from "@/components/StitchStatus";
import { messages, type Locale } from "@/i18n/locales";
import { age } from "@/validation/children";
import { copy } from "./copy";
import { vaccines, type Command } from "./actions";
import { at, canMarkAll, defaultGiven, type Dose, type Visit } from "./tracker";
import "./vaccines.css";

type Form =
  | { op: "custom" }
  | { op: "catchup" }
  | { op: "all"; visit: Visit }
  | { op: "dose"; dose: Dose };
type Data = NonNullable<Awaited<ReturnType<typeof vaccines>>>;
export default function Vaccines({
  child,
  birth,
  lang,
  name,
}: {
  child: string;
  birth: string | null;
  lang: Locale;
  name: string;
}) {
  const samples = useSampleMedia();
  const t = copy[lang],
    common = messages[lang];
  const [data, set] = useState<Data>();
  const [form, edit] = useState<Form>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState(false);
  const [expanded, expand] = useState<string>();
  async function run(cmd: Command) {
    wait(true);
    fail(false);
    try {
      const result = await vaccines(child, lang, cmd);
      if (!result) throw Error();
      set(result);
      edit(result.offer ? { op: "catchup" } : undefined);
      if (cmd.op === "all") expand(cmd.visit);
    } catch {
      fail(true);
      edit(undefined);
    } finally {
      wait(false);
    }
  }
  const date = (d: string) =>
    new Intl.DateTimeFormat(lang + "-IN", {
      dateStyle: "medium",
      timeZone: "UTC",
    }).format(new Date(d));
  const num = (n: number) => new Intl.NumberFormat(lang + "-IN").format(n);
  function content(data: Data, birth: string) {
    const { today, next, visits, custom } = data;
    const main = visits.find((v) => next && v.date === next.visit);
    const done = visits.filter((v) => v.status === "done");
    const later = visits.filter(
      (v) => v !== main && v.status !== "done" && v.when > today && !!v.target,
    );
    const attention = visits.filter(
      (v) => v !== main && !done.includes(v) && !later.includes(v),
    );
    const past = visits.filter((v) => v.date < today && v.status !== "done");
    const marker = visits.filter((v) => v.date <= today).length - 1;
    const customDone = custom.filter((d) => d.state === "done");
    const pending = custom.filter((d) => d.state !== "done");
    const total = done.length + customDone.length;
    const ageText =
      today < at(birth, { months: 1 })
        ? t.weeks.replace(
            "{n}",
            num(
              Math.floor((Date.parse(today) - Date.parse(birth)) / 604800000),
            ),
          )
        : age(birth, lang, today);
    const label = (v: Visit) => t.labels[v.index];
    const count = (n: number) =>
      n === 1 ? t.one : t.count.replace("{n}", num(n));
    const shortDate = new Intl.DateTimeFormat(lang + "-IN", {
      day: "numeric",
      month: "numeric",
      year: "2-digit",
      timeZone: "UTC",
    });
    function customCard(d: Dose) {
      return (
        <button
          key={d.code}
          className="customDose"
          disabled={busy}
          onClick={() => edit({ op: "dose", dose: d })}
        >
          <strong>{d.title}</strong>
          <small>
            {d.state === "done" || d.override ? date(d.date) : t.unmarked}
          </small>
          <ChevronRight size={16} aria-hidden />
        </button>
      );
    }
    function card(v: Visit) {
      const open = expanded === v.date;
      const finished = v.status === "done";
      const state = finished
        ? "done"
        : v.status === "partial"
          ? "accepted"
          : v.status === "ask"
            ? "waiting"
            : "assigned";
      const overdue =
        v.target?.state === "unmarked" || v.target?.state === "overdue";
      return (
        <article
          key={v.date}
          aria-label={label(v)}
          className="visitCard stitched"
        >
          <StitchStatus state={state} label={t[v.status]} />
          {v === main && (
            <small className="countdown">
              {overdue
                ? t.attention
                : new Intl.RelativeTimeFormat(lang + "-IN", {
                    numeric: "auto",
                  }).format(
                    (Date.parse(v.when) - Date.parse(today)) / 86400000,
                    "day",
                  )}
            </small>
          )}
          <h4>{label(v)}</h4>
          <div className="visitMeta">
            <time dateTime={v.when}>{date(v.when)}</time> ·{" "}
            {count(v.items.length)}
          </div>
          {v === main &&
            (data.reminding ? (
              <small role="status">{t.on}</small>
            ) : (
              <button
                className="primary visitBell"
                disabled={busy}
                onClick={() => run({ op: "remind" })}
              >
                <Bell size={16} aria-hidden />
                {t.remind}
              </button>
            ))}
          <div className="visitActions">
            {!finished && canMarkAll(v, today) && (
              <button
                disabled={busy}
                onClick={() => edit({ op: "all", visit: v })}
              >
                {t.all}
              </button>
            )}
            <button
              aria-expanded={open}
              onClick={() => expand(open ? undefined : v.date)}
            >
              {open ? t.less : t.more}
              <ChevronDown aria-hidden size={15} />
            </button>
          </div>
          {open &&
            v.items.map((d) => (
              <div className="visitDose" key={d.code}>
                <label>
                  <input
                    type="checkbox"
                    disabled={busy}
                    aria-label={t.tick + " · " + d.title}
                    checked={d.state === "done"}
                    onChange={(e) =>
                      run(
                        e.target.checked
                          ? {
                              op: "given",
                              code: d.code,
                              date: defaultGiven(d.planned, today),
                            }
                          : { op: "untick", code: d.code },
                      )
                    }
                  />
                </label>
                <button
                  disabled={busy}
                  onClick={() => edit({ op: "dose", dose: d })}
                >
                  {d.title}
                  <small>
                    {t[d.state]} · {date(d.date)}
                  </small>
                  {d.je && <small>{t.je}</small>}
                </button>
                <ChevronRight aria-hidden size={16} />
              </div>
            ))}
        </article>
      );
    }
    return (
      <>
        {samples && (
          <Scan
            lang={lang}
            visits={visits}
            today={today}
            birth={birth}
            child={child}
            reload={() => void run({ op: "list" })}
          />
        )}
        <div className="visitTop">
          {main && <strong>{t.next}</strong>}
          {past.length > 0 && (
            <button disabled={busy} onClick={() => edit({ op: "catchup" })}>
              {t.catchup}
            </button>
          )}
        </div>
        {main && card(main)}
        {attention.length + pending.length > 0 && (
          <section>
            <h4>{t.attention}</h4>
            {attention.map(card)}
            {pending.map(customCard)}
          </section>
        )}
        {!!later.length && (
          <details className="visitGroup">
            <summary>
              {t.later} ({num(later.length)})
            </summary>
            <div className="visitThread">
              {visits.map((v) => (
                <Fragment key={v.date}>
                  {v !== main && (
                    <div className="visitKnot">
                      {later.includes(v) ? (
                        <details className="visitRow">
                          <summary>
                            <span>
                              <strong>{label(v)}</strong> ·{" "}
                              <time dateTime={v.when} title={date(v.when)}>
                                {shortDate.format(new Date(v.when))}
                              </time>{" "}
                              · {count(v.items.length)} · {t[v.status]}
                            </span>
                            <ChevronDown size={14} aria-hidden />
                          </summary>
                          {card(v)}
                        </details>
                      ) : (
                        <small>
                          {label(v)} · {t[v.status]}
                        </small>
                      )}
                    </div>
                  )}
                  {v.index === marker && (
                    <strong className="visitHere">
                      {t.here.replace("{name}", name)}
                    </strong>
                  )}
                </Fragment>
              ))}
            </div>
          </details>
        )}
        {total > 0 && (
          <details className="visitGroup">
            <summary>
              {t.done} ({num(total)})
            </summary>
            {done.map(card)}
            {customDone.map(customCard)}
          </details>
        )}
        <button
          className="visitCustom"
          disabled={busy}
          onClick={() => edit({ op: "custom" })}
        >
          <Plus size={16} aria-hidden />
          {t.custom}
        </button>
        <small>{t.footer}</small>
        {form && (
          <Sheet
            lang={lang}
            title={
              form.op === "catchup"
                ? t.question.replace("{name}", name).replace("{age}", ageText)
                : form.op === "dose"
                  ? form.dose.title
                  : form.op === "all"
                    ? label(form.visit) + " · " + t.all
                    : t.custom
            }
            busy={busy}
            error=""
            close={() => edit(undefined)}
          >
            {form.op === "catchup" ? (
              <form
                className="visitSheet"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run({
                    op: "catchup",
                    visits: new FormData(e.currentTarget)
                      .getAll("visit")
                      .map(String),
                  });
                }}
              >
                <small>{t.hint}</small>
                {past.map((v) => (
                  <label className="visitChoice" key={v.date}>
                    <input name="visit" value={v.date} type="checkbox" />
                    <span>
                      {label(v)}
                      <small>
                        {date(v.date)} · {count(v.items.length)}
                      </small>
                      {v.items.some((d) => d.je) && <small>{t.included}</small>}
                    </span>
                  </label>
                ))}
                <div>
                  <button className="primary" disabled={busy}>
                    {t.save}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => edit(undefined)}
                  >
                    {t.skip}
                  </button>
                </div>
              </form>
            ) : form.op === "dose" ? (
              <div className="visitSheet">
                {form.dose.je && <small>{t.je}</small>}
                {(["given", "override"] as const).map((op) => (
                  <form
                    key={op}
                    onSubmit={(e) => {
                      e.preventDefault();
                      void run({
                        op,
                        code: form.dose.code,
                        date: String(new FormData(e.currentTarget).get("date")),
                      });
                    }}
                  >
                    <label>
                      {op === "given" ? t.given : t.doctor}
                      <input
                        name="date"
                        type="date"
                        min={birth}
                        required
                        max={op === "given" ? today : undefined}
                        defaultValue={
                          op === "given"
                            ? defaultGiven(form.dose.date, today)
                            : form.dose.planned
                        }
                      />
                    </label>
                    <button disabled={busy}>{t.save}</button>
                  </form>
                ))}
                <button
                  disabled={busy}
                  onClick={() => run({ op: "clear", code: form.dose.code })}
                >
                  {t.clear}
                </button>
              </div>
            ) : (
              <form
                className="visitSheet"
                onSubmit={(e) => {
                  e.preventDefault();
                  const fields = new FormData(e.currentTarget);
                  const date = String(fields.get("date"));
                  void run(
                    form.op === "custom"
                      ? {
                          op: "custom",
                          label: String(fields.get("name")),
                          date,
                        }
                      : { op: "all", date, visit: form.visit.date },
                  );
                }}
              >
                {form.op === "custom" ? (
                  <label>
                    {t.name}
                    <input
                      name="name"
                      required
                      maxLength={120}
                      pattern=".*\S.*"
                    />
                  </label>
                ) : (
                  <div>
                    {form.visit.items
                      .filter((d) => d.state !== "done")
                      .map((d) => (
                        <p key={d.code}>
                          {d.title}
                          {d.je && <small>{t.included}</small>}
                        </p>
                      ))}
                  </div>
                )}
                <label>
                  {t.given}
                  <input
                    name="date"
                    required
                    type="date"
                    min={birth}
                    max={today}
                    defaultValue={
                      form.op === "all"
                        ? defaultGiven(form.visit.date, today)
                        : today
                    }
                  />
                </label>
                <div>
                  <button className="primary" disabled={busy}>
                    {t.save}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => edit(undefined)}
                  >
                    {common.cancel}
                  </button>
                </div>
              </form>
            )}
          </Sheet>
        )}
      </>
    );
  }
  return (
    <details
      className="vaccines"
      aria-busy={busy}
      onToggle={(e) => {
        if (
          e.target === e.currentTarget &&
          e.currentTarget.open &&
          birth &&
          !busy
        )
          void run({ op: "list" });
      }}
    >
      <summary>
        <ShieldCheck aria-hidden size={20} />
        {t.title}
      </summary>
      {!birth && <p>{t.birth}</p>}
      {busy && !data && <div className="vaxLoading" />}
      {error ? (
        <div role="alert">
          {t.load}{" "}
          <button disabled={busy} onClick={() => run({ op: "list" })}>
            {common.retry}
          </button>
        </div>
      ) : (
        data && birth && content(data, birth)
      )}
    </details>
  );
}
