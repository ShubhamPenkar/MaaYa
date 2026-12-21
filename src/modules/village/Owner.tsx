"use client";
import "./village.css";
import StitchStatus, {
  helperTone,
  Initial,
  type StitchState,
} from "@/components/StitchStatus";
import Skeleton from "@/components/Skeleton";
import { BabyLog } from "../baby/BabyLog";
import { copy as babyCopy } from "../baby/copy";
import CareRow from "./CareRow";
import Link from "next/link";
import { path } from "@/i18n/routes";
import { reminders } from "@/modules/planner/actions";
import {
  useState,
  useRef,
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
  relativeTime,
  recentDone,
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
function taskState(data: Data, task: Data["tasks"][number]): StitchState {
  if (task.status === "done") return "done";
  const invite = data.links.find((l) => l.id === task.invite_id);
  if (!invite) return "ended";
  if (state(invite) === "active") return task.status;
  const latest = data.links.find((l) => l.caregiver_id === invite.caregiver_id);
  return latest && state(latest) === "pending" ? "waiting" : "ended";
}
function TaskMark({
  data,
  task,
  lang,
  showName = false,
}: Props & { data: Data; task: Data["tasks"][number]; showName?: boolean }) {
  const t = copy[lang],
    person = contact(data, task.invite_id),
    status = taskState(data, task);
  const label =
    status === "waiting"
      ? t.waiting.replace("{name}", person?.alias ?? "")
      : showName && person && (status === "assigned" || status === "accepted")
        ? t.to.replace("{name}", () => person.alias) +
          (status === "accepted" ? " · " + t[status] : "")
        : t[status];
  return (
    <StitchStatus
      state={status}
      tone={person && helperTone(person.id)}
      name={person?.alias}
      label={label}
    />
  );
}

function useHome(mode: Mode, lang: Locale) {
  const [data, set] = useState<Data | null>();
  const last = useRef<Data | null>(null);
  const request = useRef(0);
  const [toast, notify] = useState("");
  const reload = useCallback(async () => {
    if (!navigator.onLine) return;
    const sequence = ++request.current;
    const next = await household(mode).catch(() => null);
    if (sequence !== request.current) return;
    const previous = last.current;
    if (next && previous) {
      const before = new Map(previous.tasks.map((a) => [a.id, a.status]));
      const changes = next.tasks.flatMap((a) => {
        const old = before.get(a.id),
          person = contact(next, a.invite_id);
        if (!old || old === a.status || !person || a.status === "assigned")
          return [];
        const message =
          a.status === "accepted"
            ? copy[lang].toastAccept
            : copy[lang].toastDone;
        return [
          message
            .replace("{name}", () => person.alias)
            .replace("{title}", () => a.public_title),
        ];
      });
      if (changes.length) notify(changes.join(" · "));
    }
    if (!next && !navigator.onLine) return;
    last.current = next;
    set(next);
  }, [lang, mode]);
  useEffect(() => {
    let interval: number | undefined;
    function visible() {
      window.clearInterval(interval);
      if (document.hidden) return;
      void reload();
      interval = window.setInterval(() => {
        if (!document.hidden) void reload();
      }, 20000);
    }
    visible();
    window.addEventListener("maaya-synced", reload);
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.removeEventListener("maaya-synced", reload);
      request.current++;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [reload]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => notify(""), 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  return { data, reload, toast };
}
const Home = createContext<ReturnType<typeof useHome> | null>(null);
type Props = { lang: Locale };
export function TaskUpdates({ lang }: Props) {
  const { toast } = useHome("today", lang);
  return toast ? (
    <p role="status" className="notice taskToast">
      {toast}
    </p>
  ) : null;
}
export function Sharing({
  children,
  lang,
  mode,
}: Props & { children: ReactNode; mode: Mode }) {
  const home = useHome(mode, lang);
  return (
    <Home.Provider value={home}>
      {children}
      {home.toast && (
        <p role="status" className="notice taskToast">
          {home.toast}
        </p>
      )}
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
  return { busy, error, save, reset: () => fail("") };
}
export default function Village({ lang }: Props) {
  const t = copy[lang],
    m = messages[lang];
  const { data, reload, toast } = useHome("village", lang);
  const loaded = !!data;
  useEffect(() => {
    if (!loaded) return;
    function jump() {
      const el = document.getElementById(location.hash.slice(1));
      if (el?.classList.contains("helperCard")) {
        el.focus({ preventScroll: true });
        el.scrollIntoView({ block: "center" });
      }
    }
    jump();
    window.addEventListener("hashchange", jump);
    return () => window.removeEventListener("hashchange", jump);
  }, [loaded]);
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
      {toast && (
        <p className="notice taskToast" role="status">
          {toast}
        </p>
      )}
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
          <Skeleton lang={lang} kind="helpers" />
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
              <article
                className="entry helperCard"
                key={p.id}
                id={"helper-" + p.id}
                tabIndex={-1}
              >
                <span className="linkChip" data-link={state(g)}>
                  {t[state(g)]}
                </span>
                <small className="helperLanguage">{m.names[p.locale]}</small>
                <h3>
                  <Initial name={p.alias} tone={helperTone(p.id)} />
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
                <HelperTasks
                  lang={lang}
                  data={data}
                  grant={g}
                  reload={reload}
                />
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
                    {busy ? <Skeleton lang={lang} kind="inline" /> : t.make}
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
export function OnIt({ lang }: Props) {
  const data = useContext(Home)?.data,
    t = copy[lang];
  if (!data?.people.length) return null;
  return (
    <section className="onIt">
      <h3>{t.who}</h3>
      <div>
        {data.people.map((p) => {
          const count = data.tasks.filter(
            (a) =>
              a.status !== "done" && contact(data, a.invite_id)?.id === p.id,
          ).length;
          return (
            <Link
              key={p.id}
              href={path(lang, 4) + "#helper-" + p.id}
              aria-label={
                p.alias +
                " · " +
                count +
                " " +
                (count === 1 ? t.oneTask : t.count)
              }
            >
              <Initial name={p.alias} tone={helperTone(p.id)} />
              {p.alias}
              <b>{count}</b>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
export function TodayLogs({ lang }: Props) {
  const home = useContext(Home);
  return (
    <>
      {home?.data?.kids.map((k) => (
        <details key={k.id} className="todayLogs">
          <summary>
            {babyCopy[lang].log} · {k.display_name}
          </summary>
          <Log lang={lang} child={k.id} name={k.display_name} />
        </details>
      ))}
    </>
  );
}
export function Log({
  lang,
  child,
  name,
}: Props & { child: string; name: string }) {
  const home = useContext(Home),
    data = home?.data,
    t = copy[lang];
  if (!data)
    return home?.data === undefined ? (
      <Skeleton lang={lang} kind="log" />
    ) : null;
  const events = data.events
    .filter((e) => e.child_id === child)
    .sort((a, b) => b.started_at.localeCompare(a.started_at));
  const recent = events.filter(
    (e) => Date.parse(e.started_at) >= Date.now() - 86400000,
  );
  const earlier = events.filter((e) => !recent.includes(e));
  return (
    <section className="village col-span-full">
      <BabyLog
        owner={data.owner}
        name={name}
        lang={lang}
        events={events}
        child={child}
        reload={home.reload}
      />
      <h3>{t.log}</h3>
      {!recent.length && <small>{t.empty}</small>}
      <ol className="careThread">
        {recent.map((e) => {
          const person = e.invite_id && contact(data, e.invite_id);
          return (
            <CareRow event={e} key={e.id} lang={lang}>
              {person && (
                <small className="via">
                  <Initial tone={helperTone(person.id)} name={person.alias} />
                  {t.via.replace("{name}", person.alias)}
                </small>
              )}
            </CareRow>
          );
        })}
      </ol>
      {!!earlier.length && (
        <details>
          <summary>{babyCopy[lang].earlierLog}</summary>
          <ol className="careThread">
            {earlier.map((e) => (
              <CareRow key={e.id} event={e} lang={lang} />
            ))}
          </ol>
        </details>
      )}
      <button onClick={home.reload}>{t.refresh}</button>
    </section>
  );
}
export function ReminderMark({
  lang,
  id,
  due,
  done,
  now,
}: Props & { id: string; due: string; done: boolean; now: number }) {
  const data = useContext(Home)?.data;
  const task = data?.tasks.find((a) => a.reminder_id === id);
  const t = copy[lang];
  if (done) return <StitchStatus label={t.done} state="done" tone="#306446" />;
  return (
    <>
      {data && task ? (
        <TaskMark data={data} task={task} lang={lang} showName />
      ) : (
        <StitchStatus state="assigned" label={t.open} />
      )}
      {task?.status !== "done" && (
        <span className="taskTime">
          {relativeTime(due, lang, now)}
          {task?.status === "accepted" &&
            task.accepted_at &&
            " · " + relativeTime(task.accepted_at, lang, now, true)}
        </span>
      )}
    </>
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
  if (task?.status === "done") return null;
  const active = data.links.filter((g) => state(g) === "active");
  const label = task ? t.reassign : t.hand;
  return (
    <span className="handoff">
      <button
        onClick={() => {
          share(undefined);
          show(true);
        }}
      >
        <Share2 size={15} />
        {t.hand}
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
                  <TaskFields lang={lang} due={due} />
                  <button className="primary" disabled={busy}>
                    {label}
                  </button>
                </form>
              ) : (
                <p>
                  {t.none}{" "}
                  <Link className="primary" href={path(lang, 4)}>
                    {messages[lang].nav[4]}
                  </Link>
                </p>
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

function TaskFields({
  lang,
  title = "",
  due,
}: Props & { title?: string; due?: string }) {
  const t = copy[lang];
  return (
    <>
      <label>
        {t.publicTitle}
        <input
          name="title"
          required
          maxLength={120}
          pattern={String.raw`.*\S.*`}
          autoComplete="off"
          defaultValue={title}
          aria-describedby="task-hint"
        />
      </label>
      <small id="task-hint">{t.hint}</small>
      <label>
        {t.due}
        <input
          name="due"
          type="datetime-local"
          required
          min={due ? undefined : india().slice(0, 10) + "T00:00"}
          defaultValue={india(due ? Date.parse(due) : Date.now() + 3600000)}
        />
      </label>
    </>
  );
}

function HelperTasks({
  lang,
  data,
  grant,
  reload,
}: Props & { data: Data; grant: Grant; reload: () => Promise<void> }) {
  const t = copy[lang],
    m = messages[lang];
  const [open, show] = useState(false),
    [selected, select] = useState("");
  const [creating, setCreating] = useState(false),
    [createError, setError] = useState(false);
  const { busy: assigning, error, save, reset } = useSave();
  const busy = creating || assigning;
  const active = state(grant) === "active";
  const tasks = data.tasks.filter(
    (a) => contact(data, a.invite_id)?.id === grant.caregiver_id,
  );
  const completed = recentDone(tasks);
  const finishedIds = new Set(
    data.tasks.filter((t) => t.status === "done").map((t) => t.reminder_id),
  );
  const available = data.open.filter((r) => !finishedIds.has(r.id));
  const reminder = available.find((r) => r.id === selected);
  const [created, setCreated] = useState<Data["open"][number]>();
  const source = created ?? reminder;
  return (
    <>
      {tasks
        .filter((a) => a.status !== "done")
        .map((a) => (
          <div className="helperTask stitched" key={a.id}>
            <div>
              <TaskMark data={data} task={a} lang={lang} />
              <strong>{a.public_title}</strong>
              <small>
                {stamp(a.due_at, lang, true)}
                {" · " + relativeTime(a.due_at, lang)}
              </small>
              {a.status === "accepted" && a.accepted_at && (
                <small>
                  {relativeTime(a.accepted_at, lang, Date.now(), true)}
                </small>
              )}
            </div>
            <button
              disabled={busy}
              onClick={async () => {
                if (await save({ op: "cancel", reminder: a.reminder_id }))
                  await reload();
              }}
            >
              {m.cancel}
            </button>
          </div>
        ))}
      {completed.length > 0 && (
        <details className="helperDone">
          <summary>
            {t.done} ({completed.length})
          </summary>
          {completed.map((a) => (
            <div className="helperTask stitched" key={a.id}>
              <div>
                <TaskMark data={data} task={a} lang={lang} />
                <strong>{a.public_title}</strong>
                <small>
                  <time dateTime={a.completed_at}>
                    {stamp(a.completed_at, lang, true)}
                  </time>
                </small>
              </div>
            </div>
          ))}
        </details>
      )}
      {!open && error && <p role="alert">{m.failed}</p>}
      {active && (
        <button
          className="giveTask primary"
          disabled={busy}
          onClick={() => {
            select("");
            setCreated(undefined);
            setError(false);
            reset();
            show(true);
          }}
        >
          {t.give}
        </button>
      )}
      {open && (
        <Sheet
          title={t.give}
          lang={lang}
          busy={busy}
          error={createError ? "failed" : error}
          close={() => {
            reset();
            show(false);
          }}
        >
          <form
            className="village"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy || !active || (selected && !source)) return;
              const form = new FormData(e.currentTarget);
              const title = String(form.get("title")).trim(),
                due = String(form.get("due"));
              const [date, time] = due.split("T");
              let id = source?.id;
              if (!id) {
                setCreating(true);
                setError(false);
                try {
                  const result = await reminders({
                    op: "save",
                    title,
                    date,
                    time,
                  });
                  const row = result.rows?.[0];
                  if (!row) throw Error();
                  id = row.id;
                  setCreated(row);
                } catch {
                  setError(true);
                  return;
                } finally {
                  setCreating(false);
                }
              }
              const assigned = await save({
                op: "assign",
                link: grant.id,
                reminder: id,
                title,
                due: new Date(due + "+05:30").toISOString(),
              });
              if (assigned) show(false);
              await reload();
            }}
          >
            <fieldset disabled={busy}>
              <legend>
                {contact(data, grant.id)?.alias} · {grant.child_alias}
              </legend>
              {!created && (
                <label>
                  {t.reminder}
                  <select
                    value={selected}
                    onChange={(e) => {
                      select(e.target.value);
                      setError(false);
                    }}
                  >
                    <option value="">{t.newTask}</option>
                    {available.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {created && !busy ? (
                <p role="status">{t.retryTask}</p>
              ) : !selected ? (
                <small>{t.also}</small>
              ) : (
                data.tasks.some((a) => a.reminder_id === selected) && (
                  <p>{t.replace}</p>
                )
              )}
              <TaskFields
                key={selected}
                lang={lang}
                title={source?.title}
                due={source?.due_at}
              />
              <button
                className="primary"
                disabled={!active || (!!selected && !source)}
              >
                {busy ? <Skeleton lang={lang} kind="inline" /> : t.give}
              </button>
            </fieldset>
          </form>
        </Sheet>
      )}
    </>
  );
}
