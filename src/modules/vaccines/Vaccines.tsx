"use client";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Sheet } from "@/components/Sheet";
import { messages, type Locale } from "@/i18n/locales";
import { copy } from "./copy";
import { vaccines, type Command } from "./actions";
import type { Dose } from "./tracker";
import "./vaccines.css";

type Form = { op: "custom" } | { op: "given" | "override"; dose: Dose };
export default function Vaccines({
  child,
  birth,
  lang,
}: {
  child: string;
  birth: string | null;
  lang: Locale;
}) {
  const t = copy[lang],
    common = messages[lang];
  const [data, set] = useState<Awaited<ReturnType<typeof vaccines>>>();
  const [form, edit] = useState<Form>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState(false);
  async function run(cmd: Command) {
    wait(true);
    fail(false);
    try {
      const result = await vaccines(child, lang, cmd);
      if (!result) throw Error();
      set(result);
    } catch {
      fail(true);
    } finally {
      edit(undefined);
      wait(false);
    }
  }
  const date = (d: string) =>
    new Intl.DateTimeFormat(lang + "-IN", {
      dateStyle: "medium",
      timeZone: "UTC",
    }).format(new Date(d));
  const next = data?.next;
  return (
    <details
      className="vaccines"
      aria-busy={busy}
      onToggle={(e) => {
        if (e.currentTarget.open && birth && !busy) void run({ op: "list" });
      }}
    >
      <summary>
        <ShieldCheck aria-hidden size={20} />
        {t.title}
      </summary>
      {!birth && <p>{t.birth}</p>}
      {busy && <div className="vaxLoading" />}
      {error ? (
        <div role="alert">
          {t.load}{" "}
          <button disabled={busy} onClick={() => run({ op: "list" })}>
            {common.retry}
          </button>
        </div>
      ) : (
        data && (
          <>
            {next && (
              <div className="vaxNext">
                <small>
                  {t.next} ·{" "}
                  {new Intl.RelativeTimeFormat(lang + "-IN", {
                    numeric: "auto",
                  }).format(
                    (Date.parse(next.date) - Date.parse(data.today)) / 86400000,
                    "day",
                  )}
                </small>
                <strong>{next.title}</strong>
                <time dateTime={next.date}>{date(next.date)}</time>
                {next.je && <small>{t.je}</small>}
                {data.reminding ? (
                  <span role="status">{t.on}</span>
                ) : (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => run({ op: "remind" })}
                  >
                    {t.remind}
                  </button>
                )}
              </div>
            )}
            {(["due", "overdue", "upcoming", "ask", "done"] as const).map(
              (state) => {
                const rows = data.doses.filter((d) => d.state === state);
                return (
                  <details key={state} open={state === "due"}>
                    <summary>
                      {t[state]} ({rows.length})
                    </summary>
                    {rows.map((d) => (
                      <article key={d.code} aria-label={d.title}>
                        <strong>{d.title}</strong>
                        <time dateTime={d.date}>
                          {date(d.date)}{" "}
                          {d.override && state !== "done" && " · " + t.doctor}
                        </time>
                        {d.je && <small>{t.je}</small>}
                        {state !== "done" && (
                          <div>
                            <button
                              disabled={busy}
                              onClick={() => edit({ op: "given", dose: d })}
                            >
                              {t.given}
                            </button>
                            <button
                              disabled={busy}
                              onClick={() => edit({ op: "override", dose: d })}
                            >
                              {t.override}
                            </button>
                          </div>
                        )}
                      </article>
                    ))}
                  </details>
                );
              },
            )}
            <button disabled={busy} onClick={() => edit({ op: "custom" })}>
              {t.custom}
            </button>
            <small>{t.footer}</small>
            {form && (
              <Sheet
                lang={lang}
                title={t[form.op]}
                busy={busy}
                error=""
                close={() => edit(undefined)}
              >
                <form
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
                        : { op: form.op, date, code: form.dose.code },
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
                    <strong>{form.dose.title}</strong>
                  )}
                  <label>
                    {form.op === "override" ? t.doctor : t.date}
                    <input
                      name="date"
                      required
                      type="date"
                      min={birth ?? undefined}
                      max={form.op === "override" ? undefined : data.today}
                      defaultValue={
                        form.op === "override" ? form.dose.date : data.today
                      }
                    />
                  </label>
                  <div>
                    <button className="primary" disabled={busy}>
                      {common.changes}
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
              </Sheet>
            )}
          </>
        )
      )}
    </details>
  );
}
