"use client";
import { useState } from "react";
import { ScanLine } from "lucide-react";
import StitchStatus from "@/components/StitchStatus";
import { Sheet } from "@/components/Sheet";
import type { Locale } from "@/i18n/locales";
import type { Visit } from "../vaccines/tracker";
import { copy as labels } from "../vaccines/copy";
import { copy } from "./scanCopy";
import { prepare } from "./photo";
import { scan, saveCard } from "./scan";
import "./assist.css";
type Item = {
  id: number;
  code: string | null;
  title: string;
  raw: string;
  group: string;
  checked: boolean;
  low: boolean;
  given: string;
  previous: string | null;
};
export function Scan({
  lang,
  visits,
  birth,
  today,
  child,
  reload,
}: {
  lang: Locale;
  visits: Visit[];
  birth: string;
  today: string;
  child: string;
  reload: () => void;
}) {
  const t = copy[lang],
    v = labels[lang];
  const [open, set] = useState(false),
    [demo, confirm] = useState(false),
    [rows, update] = useState<Item[]>([]),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  function close() {
    set(false);
    confirm(false);
    update([]);
    fail("");
  }
  async function read(file: File) {
    wait(true);
    fail("");
    try {
      const result = await scan(await prepare(file), demo);
      if (result === "limit") return fail(t.limit);
      if (!result?.length) return fail(t.bad);
      const items = result.map((r, id) => {
        const visit = visits.find((x) =>
          x.items.some((d) => d.code === r.code),
        );
        const dose = visit?.items.find((d) => d.code === r.code);
        const previous = dose?.state === "done" ? dose.date : null;
        const given = r.date_given ?? "";
        const low =
          r.confidence < 0.8 ||
          !dose ||
          given < birth ||
          given > today ||
          !/^\d{4}-\d\d-\d\d$/.test(given);
        return {
          id,
          code: r.code,
          raw: r.raw_text,
          title: dose?.title || r.vaccine_guess || r.raw_text.slice(0, 120),
          group: visit ? v.labels[visit.index] : t.custom,
          checked: !low && !previous,
          low,
          given,
          previous,
        };
      });
      update(items);
    } catch {
      fail(t.bad);
    } finally {
      wait(false);
    }
  }
  function change(id: number, patch: Partial<Item>) {
    update(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }
  const selected = rows.filter((r) => r.checked);
  const codes = selected.filter((r) => r.code).map((r) => r.code);
  const conflict = new Set(codes).size !== codes.length;
  return (
    <>
      <button className="sampleScan" onClick={() => set(true)}>
        <ScanLine size={18} />
        {t.scan}
      </button>
      {open && (
        <Sheet
          lang={lang}
          busy={busy}
          error=""
          title={rows.length ? t.review : t.scan}
          close={close}
        >
          {!rows.length ? (
            <div className="sampleIntake">
              <b>{t.demo}</b>
              <p>{t.notice}</p>
              <small>JPEG · PNG · HEIC ≤ 8 MB</small>
              <label>
                <input
                  type="checkbox"
                  checked={demo}
                  disabled={busy}
                  onChange={(e) => confirm(e.target.checked)}
                />
                {t.agree}
              </label>
              {[true, false].map((camera) => (
                <label key={String(camera)}>
                  {camera ? t.camera : t.pick}
                  <input
                    type="file"
                    disabled={!demo || busy}
                    capture={camera ? "environment" : undefined}
                    accept="image/jpeg,image/png,image/heic,image/heif,.heic"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) void read(f);
                    }}
                  />
                </label>
              ))}
              {busy && <span role="status">{t.reading}</span>}
            </div>
          ) : (
            <form
              className="sampleReview"
              onSubmit={async (e) => {
                e.preventDefault();
                wait(true);
                fail("");
                try {
                  if (
                    !(await saveCard(
                      child,
                      selected.map((r) => ({
                        code: r.code,
                        previous: r.previous,
                        given: r.given,
                        label: r.code ? null : r.title,
                      })),
                    ))
                  )
                    throw Error();
                  close();
                  reload();
                } catch {
                  fail(t.stale);
                } finally {
                  wait(false);
                }
              }}
            >
              {[...v.labels, t.custom].map((group) => {
                const subset = rows.filter((r) => r.group === group);
                return subset.length ? (
                  <fieldset key={group}>
                    <legend>{group}</legend>
                    {subset.map((r) => (
                      <div key={r.id} className="stitched sampleRow">
                        <StitchStatus
                          state={r.low || r.previous ? "waiting" : "assigned"}
                          label={r.low ? t.low : r.previous ? t.old : v.given}
                        />
                        <label>
                          <input
                            type="checkbox"
                            checked={r.checked}
                            onChange={() =>
                              change(r.id, { checked: !r.checked })
                            }
                          />
                          {r.title}
                        </label>
                        <small>{r.raw}</small>
                        {!r.code && (
                          <input
                            aria-label={v.name}
                            required={r.checked}
                            maxLength={120}
                            value={r.title}
                            onChange={(e) =>
                              change(r.id, { title: e.target.value })
                            }
                          />
                        )}
                        {r.previous && (
                          <strong>
                            {t.old} · {r.previous} → {r.given}
                          </strong>
                        )}
                        <input
                          aria-label={v.given}
                          type="date"
                          value={r.given}
                          min={r.checked ? birth : undefined}
                          max={r.checked ? today : undefined}
                          required={r.checked}
                          onChange={(e) =>
                            change(r.id, { given: e.target.value })
                          }
                        />
                        {(r.given < birth || r.given > today) && (
                          <small>{t.interval}</small>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            update(rows.filter((x) => x.id !== r.id))
                          }
                        >
                          {t.skip}
                        </button>
                      </div>
                    ))}
                  </fieldset>
                ) : null;
              })}
              {conflict && <small role="alert">{t.duplicate}</small>}
              <button
                disabled={busy || !selected.length || conflict}
                className="primary"
              >
                {t.save} ({selected.length})
              </button>
            </form>
          )}
          {error && <p role="alert">{error}</p>}
        </Sheet>
      )}
    </>
  );
}
