"use client";
import { useState, useEffect } from "react";
import { messages, type Locale } from "@/i18n/locales";
import StitchStatus from "@/components/StitchStatus";
import { copy } from "./copy";
import { manage, type Preferences } from "./manage";
import "./device.css";
export default function Push({
  lang,
  publicKey,
}: {
  lang: Locale;
  publicKey: string | null;
}) {
  const t = copy[lang];
  const [opts, set] = useState<Preferences>({
    reminders: true,
    vaccines: true,
    tasks: true,
  });
  const [active, toggle] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [supported, support] = useState(false),
    [tested, mark] = useState(false);
  function payload(sub: PushSubscription) {
    const { keys, endpoint } = sub.toJSON();
    return {
      endpoint,
      p256dh: keys?.p256dh,
      auth_key: keys?.auth,
      locale: lang,
    };
  }
  useEffect(() => {
    if (
      !publicKey ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    )
      return;
    support(true);
    wait(true);
    void navigator.serviceWorker
      .register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => reg.pushManager.getSubscription())
      .then(async (sub) => {
        if (sub) {
          const current = await manage("load", payload(sub));
          if (!current) throw Error();
          if (current.opts) {
            set(current.opts);
            toggle(true);
          }
        }
      })
      .catch(() => fail(messages[lang].failed))
      .finally(() => wait(false));
  }, [lang, publicKey]);
  async function change(op: "save" | "delete" | "test") {
    wait(true);
    fail("");
    mark(false);
    try {
      if (!publicKey) throw Error();
      if (
        op === "save" &&
        !active &&
        (await Notification.requestPermission()) !== "granted"
      )
        throw Error();
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (op === "save"
          ? await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: publicKey,
            })
          : null);
      if (!sub) throw Error();
      const result = await manage(op, payload(sub), opts);
      if (!result) throw Error();
      if (op === "delete") {
        await sub.unsubscribe();
        toggle(false);
      } else {
        if (!result.active) throw Error();
        toggle(true);
        if (op === "test" || !active) {
          const test =
            op === "test" ? result : await manage("test", payload(sub));
          if (!test?.active) throw Error();
          mark(true);
        }
      }
    } catch {
      fail(messages[lang].failed);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="deviceSettings" id="notifications">
      <h2>
        {t.settings} · {t.title}
      </h2>
      <div className="stitched">
        <StitchStatus
          state={active ? "done" : "assigned"}
          label={
            active
              ? t.on
              : !publicKey
                ? t.off
                : supported
                  ? t.title
                  : t.unsupported
          }
        />
      </div>
      <small>{t.private}</small>
      <fieldset disabled={busy || !publicKey || !supported}>
        {(["reminders", "vaccines", "tasks"] as const).map((k) => (
          <label key={k}>
            <input
              type="checkbox"
              checked={!!publicKey && opts[k]}
              onChange={(e) => set({ ...opts, [k]: e.target.checked })}
            />
            {t[k]}
          </label>
        ))}
        <button className="primary" onClick={() => change("save")}>
          {active ? messages[lang].changes : t.enable}
        </button>
        {active && (
          <>
            <button onClick={() => change("test")}>{t.test}</button>
            <button onClick={() => change("delete")}>{t.disable}</button>
          </>
        )}
      </fieldset>
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        tested && <p role="status">{t.test} ✓</p>
      )}
      <small>{t.ios}</small>
    </section>
  );
}
