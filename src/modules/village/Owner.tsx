"use client";
import "./village.css";
import {
  useState,
  useCallback,
  useEffect,
  createContext,
  useContext,
  type ReactNode,
} from "react";
import { Users, Share2 } from "lucide-react";
import { Sheet } from "@/components/Sheet";
import { locales, messages, type Locale } from "@/i18n/locales";
import { india } from "@/validation/reminders";
import {
  copy,
  relations,
  describe,
  stamp,
  type Grant,
  type Person,
} from "./shared";
import { household, change } from "./actions";

type Mode = Parameters<typeof household>[0];
type Data = NonNullable<Awaited<ReturnType<typeof household>>>;
function state(g: Grant) {
  if (g.revoked_at) return "revoked";
  if (Date.parse(g.expires_at || g.deadline) <= Date.now()) return "expired";
  return g.expires_at ? "active" : "pending";
}
function contact(data: Data, id: string) {
  const grant = data.links.find((l) => l.id === id);
  return data.people.find((p) => p.id === grant?.caregiver_id);
}
function useHome(mode: Mode) {
  const [data, set] = useState<Data | null>();
  const reload = useCallback(async () => {
    try {
      set(await household(mode));
    } catch {
      set(null);
    }
  }, [mode]);
  useEffect(() => {
    const timer = setTimeout(reload, 0);
    window.addEventListener("focus", reload);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", reload);
    };
  }, [reload]);
  return { data, reload };
}
const Home = createContext<ReturnType<typeof useHome> | null>(null);
type Props = { lang: Locale };
export function Sharing({
  children,
  lang,
  mode,
}: Props & { children: ReactNode; mode: Mode }) {
  const home = useHome(mode);
  return (
    <Home.Provider value={home}>
      {children}
      {home.data === null && (
        <p role="alert">
          {messages[lang].listError}{" "}
          <button onClick={home.reload}>{messages[lang].retry}</button>
        </p>
      )}
    </Home.Provider>
  );
}
function Share({
  lang,
  locale,
  token,
}: Props & { locale: Locale; token?: string }) {
  const t = copy[lang],
    [feedback, say] = useState("");
  const link = location.origin + "/c" + (token ? "#" + token : "");
  return (
    <div className="village">
      <p>{token ? t.once : t.taskMsg}</p>
      <input
        aria-label={t.copy}
        readOnly
        value={link}
        onFocus={(e) => e.target.select()}
      />
      <a
        className="primary"
        target="_blank"
        rel="noreferrer"
        href={
          "https://wa.me/?text=" +
          encodeURIComponent(
            copy[locale][token ? "join" : "taskMsg"] + " " + link,
          )
        }
      >
        {t.wa}
      </a>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            say(t.copied);
          } catch {
            say(messages[lang].failed);
          }
        }}
      >
        {t.copy}
      </button>
      <span role="status">{feedback}</span>
    </div>
  );
}
function useSave() {
  const [busy, set] = useState(false),
    [error, fail] = useState("");
  async function save(cmd: Parameters<typeof change>[0]) {
    set(true);
    fail("");
    try {
      const result = await change(cmd);
      if (result) return result;
    } catch {
      /* Show only generic feedback below. */
    } finally {
      set(false);
    }
    fail("failed");
    return null;
  }
  return { busy, error, save };
}
export default function Village({ lang }: Props) {
  const t = copy[lang],
    m = messages[lang];
  const { data, reload } = useHome("village");
  const [dialog, show] = useState<{
    p?: Person;
    g?: Grant;
    revoke?: boolean;
  }>();
  const [token, give] = useState(""),
    [locale, setLang] = useState(lang),
    [child, pick] = useState("");
  const { busy, error, save } = useSave();
  function open(p?: Person, g?: Grant, revoke = false) {
    give("");
    setLang(p?.locale || lang);
    pick(g?.child_id || data?.kids[0]?.id || "");
    show({ p, g, revoke });
  }
  const close = () => {
    show(undefined);
    give("");
  };
  return (
    <div className="records village">
      <section>
        <h2>{t.title}</h2>
        <p>{t.intro}</p>
      </section>
      {!data ? (
        data === null ? (
          <p role="alert">
            {m.listError} <button onClick={reload}>{m.retry}</button>
          </p>
        ) : (
          <p role="status">{m.working}</p>
        )
      ) : (
        <>
          {data.kids.length ? (
            <button className="primary" onClick={() => open()}>
              <Users size={20} />
              {t.invite}
            </button>
          ) : (
            <p>{t.needChild}</p>
          )}
          {data.people.map((p) => {
            const g = data.links.find((l) => l.caregiver_id === p.id);
            if (!g) return null;
            return (
              <article className="entry" key={p.id}>
                <small>
                  {t[state(g)]} · {m.names[p.locale]}
                </small>
                <h3>
                  {p.alias} · {t[p.relationship]}
                </h3>
                <p>
                  {t.child} · {g.child_alias}
                </p>
                {g.last_activity && (
                  <p>
                    {t.last} · {stamp(g.last_activity, lang, true)}
                  </p>
                )}
                <div className="flex gap-3 mt-3">
                  <button onClick={() => open(p, g)}>{t.renew}</button>
                  {!g.revoked_at && (
                    <button onClick={() => open(p, g, true)}>{t.revoke}</button>
                  )}
                </div>
              </article>
            );
          })}
          <button onClick={reload}>{t.refresh}</button>
          {dialog && (
            <Sheet
              lang={lang}
              close={close}
              title={dialog.revoke ? t.revoke : dialog.p ? t.renew : t.invite}
              busy={busy}
              error={error}
            >
              {token ? (
                <Share lang={lang} token={token} locale={locale} />
              ) : dialog.revoke && dialog.g ? (
                <div className="village">
                  <p>
                    {dialog.p?.alias} · {t.confirm}
                  </p>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        dialog.g &&
                        (await save({ op: "revoke", link: dialog.g.id }))
                      ) {
                        close();
                        await reload();
                      }
                    }}
                  >
                    {t.revoke}
                  </button>
                </div>
              ) : (
                <form
                  className="village"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    const result = await save({
                      op: "create",
                      alias: dialog.p?.alias || String(f.get("alias")),
                      relation:
                        dialog.p?.relationship ||
                        (f.get("relation") as Person["relationship"]),
                      lang: locale,
                      child,
                      contact: dialog.p?.id ?? null,
                    });
                    if (result) {
                      give(result);
                      await reload();
                    }
                  }}
                >
                  {dialog.p ? (
                    <p>
                      {dialog.p.alias} · {t.renewHint}
                    </p>
                  ) : (
                    <>
                      <label>
                        {t.alias}
                        <input required maxLength={60} name="alias" />
                      </label>
                      <label>
                        {t.relation}
                        <select name="relation">
                          {relations.map((r) => (
                            <option key={r} value={r}>
                              {t[r]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {t.language}
                        <select
                          value={locale}
                          onChange={(e) => setLang(e.target.value as Locale)}
                        >
                          {locales.map((l) => (
                            <option key={l} value={l}>
                              {m.names[l]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {t.child}
                        <select
                          required
                          value={child}
                          onChange={(e) => pick(e.target.value)}
                        >
                          {data.kids.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.display_name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </>
                  )}
                  <aside>
                    <strong>
                      {t.preview} ·{" "}
                      {data.kids.find((k) => k.id === child)?.display_name}
                    </strong>
                    <p>{t.scope}</p>
                    <p>{t.limit}</p>
                  </aside>
                  <button className="primary" disabled={busy}>
                    {busy ? m.working : t.make}
                  </button>
                </form>
              )}
            </Sheet>
          )}
        </>
      )}
    </div>
  );
}
export function Log({ lang, child }: Props & { child: string }) {
  const home = useContext(Home),
    data = home?.data,
    t = copy[lang];
  if (!data) return null;
  const events = data.events.filter((e) => e.child_id === child);
  return (
    <section className="village col-span-full">
      <h3>{t.log}</h3>
      {!events.length && <small>{t.empty}</small>}
      {events.map((e) => (
        <p key={e.id}>
          {describe(e, lang)}{" "}
          {e.invite_id && (
            <small>
              {t.via.replace("{name}", contact(data, e.invite_id)?.alias || "")}
            </small>
          )}
        </p>
      ))}
      <button onClick={home.reload}>{t.refresh}</button>
    </section>
  );
}
export function Hand({ lang, id, due }: Props & { id: string; due: string }) {
  const home = useContext(Home),
    data = home?.data,
    t = copy[lang];
  const [open, show] = useState(false),
    [shared, share] = useState<Locale>();
  const { busy, error, save } = useSave();
  if (!data) return null;
  const task = data.tasks.find((a) => a.reminder_id === id);
  const active = data.links.filter((g) => state(g) === "active");
  const label = task ? t.reassign : t.hand;
  return (
    <span className="handoff">
      {task && (
        <small>
          {t.to.replace("{name}", contact(data, task.invite_id)?.alias || "")} ·{" "}
          {t[task.status]}
        </small>
      )}
      <button
        onClick={() => {
          share(undefined);
          show(true);
        }}
      >
        <Share2 size={15} />
        {label}
      </button>
      {open && (
        <Sheet
          title={label}
          busy={busy}
          lang={lang}
          error={error}
          close={() => show(false)}
        >
          {shared ? (
            <Share lang={lang} locale={shared} />
          ) : (
            <div className="village">
              {active.length ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget),
                      link = String(f.get("link"));
                    if (
                      await save({
                        op: "assign",
                        link,
                        reminder: id,
                        title: String(f.get("title")),
                        due: new Date(f.get("due") + "+05:30").toISOString(),
                      })
                    ) {
                      share(contact(data, link)?.locale || lang);
                      await home.reload();
                    }
                  }}
                >
                  <label>
                    {t.choose}
                    <select name="link">
                      {active.map((g) => (
                        <option key={g.id} value={g.id}>
                          {contact(data, g.id)?.alias} · {g.child_alias}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t.publicTitle}
                    <input
                      name="title"
                      autoComplete="off"
                      required
                      maxLength={120}
                    />
                  </label>
                  <label>
                    {t.due}
                    <input
                      name="due"
                      type="datetime-local"
                      defaultValue={india(Date.parse(due)).slice(0, 16)}
                      required
                    />
                  </label>
                  <button className="primary" disabled={busy}>
                    {label}
                  </button>
                </form>
              ) : (
                <p>{t.none}</p>
              )}
              {task && (
                <button
                  disabled={busy}
                  onClick={async () => {
                    if (await save({ op: "cancel", reminder: id })) {
                      show(false);
                      await home.reload();
                    }
                  }}
                >
                  {t.cancelTask}
                </button>
              )}
            </div>
          )}
        </Sheet>
      )}
    </span>
  );
}
