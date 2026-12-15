"use client";
import RecordStatus from "@/components/RecordStatus";
import { useState, useEffect, useRef } from "react";
import { type Locale, messages } from "@/i18n/locales";
import { age } from "@/validation/children";
import { india } from "@/validation/reminders";
import { children, type Request, type Kid } from "./actions";
export default function Children({ lang }: { lang: Locale }) {
  const t = messages[lang];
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
    report("");
    try {
      const { rows: items, error: problem } = await children(cmd);
      if (!items) {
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
        close();
      }
    } catch {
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
      <h2 ref={heading} tabIndex={-1}>
        {t.kids}
      </h2>
      <RecordStatus
        lang={lang}
        busy={busy}
        error={error}
        loaded={!!rows}
        retry={() => run({ op: "list" })}
      />
      {draft ? (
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
            <button disabled={busy}>{t.saveItem}</button>
            <button type="button" disabled={busy} onClick={close}>
              {t.cancel}
            </button>
          </div>
        </form>
      ) : confirm ? (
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
      ) : (
        rows && (
          <>
            {!rows.length && <p>{t.emptyKids}</p>}
            <button
              className="primary"
              disabled={busy}
              onClick={() => open({ id: "", display_name: "", born_on: null })}
            >
              {t.addChild}
            </button>
            {rows.map((k) => (
              <div
                role="group"
                aria-label={k.display_name}
                className="entry"
                key={k.id}
              >
                <strong>{k.display_name}</strong>
                <p>{age(k.born_on, lang)}</p>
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
              </div>
            ))}
          </>
        )
      )}
    </div>
  );
}
