import { PGlite } from "@electric-sql/pglite";
import { beforeAll, afterAll, beforeEach, afterEach, it, expect } from "vitest";
import { migrate } from "./migrations";
import { randomUUID, createHash } from "node:crypto";
const db = new PGlite();
const [owner, guest, other, child, baby, rem, session, foreignChild, old] =
  Array.from({ length: 9 }, () => randomUUID());
const token = "mr." + "x".repeat(43),
  digest = createHash("sha256").update(token).digest("hex");
let link: string;
async function value<T = string>(sql: string) {
  return (await db.query<{ v: T }>("select " + sql + " as v")).rows[0].v;
}
async function login(sub = guest, anonymous = true, sid = session) {
  await db.exec(
    `reset role;set local role authenticated;set local request.jwt.claims='${JSON.stringify({ sub, is_anonymous: anonymous, session_id: sid })}'`,
  );
}
const mother = () => login(owner, false);
const claim = () => value<boolean>(`claim_invite('${token}','v1')`);
type Space = {
  alias: string;
  events: {
    id: string;
    kind: string;
    mine: boolean;
    by_owner: boolean;
    side: string;
  }[];
  tasks: { id: string; status: string }[];
};
const call = (
  action = "read",
  id?: string,
  side?: string,
  key = randomUUID(),
) =>
  value<Space>(
    `caregiver_space('${action}',${id ? "'" + id + "'" : "null"},${side ? "'" + side + "'" : "null"},'${key}')`,
  );
async function bound() {
  await login();
  expect(await claim()).toBe(true);
}
async function assign() {
  await mother();
  expect(await value(`village_assign('${rem}','${link}','Shared',now())`)).toBe(
    true,
  );
  await login();
}
async function denied(sql: string) {
  await db.exec("savepoint attempt");
  try {
    const r = await db.query(sql);
    expect(r.affectedRows || r.rows.length).toBe(0);
  } catch (e) {
    expect(["42501", "23503", "23505"]).toContain((e as { code: string }).code);
  } finally {
    await db.exec("rollback to attempt");
  }
}
beforeAll(async () => {
  await db.exec(`create role anon;create role authenticated;create schema auth;
 create table auth.users(id uuid primary key,is_anonymous boolean,created_at timestamptz default now());
 create function auth.jwt() returns jsonb language sql stable as $$select current_setting('request.jwt.claims',true)::jsonb$$;
 create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
 grant usage on schema auth to authenticated,anon;`);
  await migrate(db);
}, 60000);
afterAll(() => db.close());
beforeEach(async () => {
  await db.exec(`begin;insert into auth.users(id,is_anonymous) values ('${owner}',false),('${guest}',true),('${other}',false),('${old}',true);
 insert into children(id,user_id,display_name) values ('${child}','${owner}','Star'),('${baby}','${owner}','Moon'),('${foreignChild}','${other}','Sun');
 insert into reminders(id,user_id,title,due_at) values ('${rem}','${owner}','Private',now());
 insert into journals(user_id,body) values ('${owner}','private');
 insert into mood_entries(user_id,mood) values ('${owner}',2);`);
  await mother();
  link = await value(
    `village_invite(null,'${child}','Aai','mother','mr','${digest}')`,
  );
  await login();
});
afterEach(async () => {
  await db.exec("rollback");
});
it("owner manages household, plans, records and events", async () => {
  await mother();
  await db.exec(`insert into care_plans(kind) values('test');insert into vaccination_records(child_id,item_code,schedule_version) values('${child}','abc','1');
 insert into care_events(child_id,kind,idempotency_key) values('${child}','nappy',gen_random_uuid());update mood_entries set rest=2;`);
  for (const table of [
    "care_plans",
    "vaccination_records",
    "care_events",
    "caregivers",
    "caregiver_invites",
  ])
    expect(await value(`(select count(*)::int from ${table})`)).toBe(1);
  await denied(
    `insert into care_plans(child_id,kind) values('${foreignChild}','test')`,
  );
});
it("every table has RLS and a restrictive anonymous guard", async () => {
  expect(
    await value(
      "(select count(distinct tablename)::int from pg_policies where schemaname='public' and permissive='RESTRICTIVE' and policyname='permanent_only')",
    ),
  ).toBe(20);
});
for (const [table, fields] of Object.entries({
  profiles: "(display_name) values('x')",
  journals: "(body) values('x')",
  mood_entries: "(mood) values(2)",
  reminders: "(title,due_at) values('x',now())",
  children: "(display_name) values('x')",
  motherhood_journeys: "(stage) values('x')",
  care_plans: "(kind) values('x')",
}))
  it("anonymous cannot create " + table, () =>
    denied("insert into " + table + fields),
  );
const tables =
  "profiles motherhood_journeys children reminders journals mood_entries action_confirmations circle_memberships sharing_permissions moderation_reports ai_safety_events caregivers caregiver_invites care_events task_assignments care_plans vaccination_records".split(
    " ",
  );
it("unclaimed session cannot read anything or invoke owner operations", async () => {
  for (const t of tables) await denied("select * from " + t);
  expect(await call()).toBeNull();
  expect(await value(`village_revoke('${link}')`)).toBe(false);
  expect(
    await value(
      `village_invite(null,'${child}','X','friend','en','${digest}')`,
    ),
  ).toBeNull();
});
it("anon key alone has no table or RPC rights", async () => {
  await db.exec("set local role anon");
  for (const t of tables) await denied("select * from " + t);
  await denied("select caregiver_space()");
  await denied(`select claim_invite('${token}','v1')`);
});
it("invalid token, missing consent, permanent caller and replay fail", async () => {
  expect(await value("claim_invite('x','v1')")).toBe(false);
  expect(await value(`claim_invite('${token}',null)`)).toBe(false);
  await mother();
  expect(await claim()).toBe(false);
  await bound();
  await login(old, true, randomUUID());
  expect(await claim()).toBe(false);
});
it("changed session and converted identity lose access", async () => {
  await bound();
  await login(guest, true, randomUUID());
  expect(await call()).toBeNull();
  await login(guest, false);
  expect(await call()).toBeNull();
});
for (const field of ["deadline", "revoked_at", "expires_at"])
  it("rejects stale " + field, async () => {
    if (field === "expires_at") await bound();
    await db.exec(
      `reset role;update caregiver_invites set ${field}=now()-interval '1 day'`,
    );
    await login();
    expect(await claim()).toBe(false);
    expect(await call()).toBeNull();
  });
it("claimed guest cannot read private rows, raw grants or vaccination", async () => {
  await bound();
  for (const t of tables) await denied("select * from " + t);
  expect(Object.keys(await call()).sort()).toEqual([
    "alias",
    "events",
    "locale",
    "tasks",
  ]);
});
it("feed, sleep start/stop, nappy and own undo work", async () => {
  await bound();
  await call("feed", undefined, "left");
  const sleep = (await call("sleep")).events.find((e) => e.kind === "sleep")!;
  expect(await call("stop", sleep.id)).toBeTruthy();
  const r = await call("nappy");
  expect(r.events).toHaveLength(3);
  expect(r.events.every((e) => e.mine && !e.by_owner)).toBe(true);
  expect((await call("undo", sleep.id)).events).toHaveLength(2);
  expect(await call("undo", sleep.id)).toBeNull();
});
it("shares owner entries for one child within 24 hours without granting undo or stop", async () => {
  await mother();
  await db.exec(`insert into care_events(child_id,kind,idempotency_key) values('${child}','nappy',gen_random_uuid()),('${baby}','sleep',gen_random_uuid());
 reset role;update care_events set started_at=now()-interval '25 hours' where kind='nappy';`);
  await bound();
  expect((await call()).events).toEqual([]);
  await mother();
  await db.exec(
    `insert into care_events(child_id,kind,idempotency_key) values('${child}','sleep',gen_random_uuid())`,
  );
  await login();
  const r = await call();
  expect(r.events).toHaveLength(1);
  expect(r.events[0]).toMatchObject({
    kind: "sleep",
    by_owner: true,
    mine: false,
  });
  for (const action of ["stop", "undo"])
    expect(await call(action, r.events[0].id)).toBeNull();
  expect((await call()).events).toEqual(r.events);
  // The legacy projection still includes entries that predate owner logging.
  await db.exec(
    `reset role; update care_events set logged_at=null where user_id='${owner}'`,
  );
  await login();
  const legacy = await call();
  expect(legacy.events).toHaveLength(1);
  expect(await call("undo", legacy.events[0].id)).toBeNull();
});
it("cannot target child B, another household or disallowed kind", async () => {
  await bound();
  for (const id of [baby, foreignChild])
    await denied(
      `insert into care_events(child_id,kind,idempotency_key) values('${id}','nappy',gen_random_uuid())`,
    );
  expect(await call("medication")).toBeNull();
  expect(await call("feed", undefined, "bad")).toBeNull();
});
it("recorder, owner, invite, permissions and direct delete protected", async () => {
  await bound();
  await call("nappy");
  for (const k of ["recorded_by", "user_id", "invite_id"])
    await denied("update care_events set " + k + "=gen_random_uuid()");
  await denied("update caregiver_invites set expires_at=now()");
  await denied("delete from care_events");
});
it("duplicate key cannot add or overwrite", async () => {
  await bound();
  const key = randomUUID();
  await call("feed", undefined, "left", key);
  const r = await call("feed", undefined, "right", key);
  expect(r.events).toHaveLength(1);
  expect(r.events[0].side).toBe("left");
});
it("undo expires after 15 minutes", async () => {
  await bound();
  const r = await call("nappy");
  await db.exec(
    "reset role;update care_events set started_at=now()-interval '16 minutes'",
  );
  await login();
  expect(await call("undo", r.events[0].id)).toBeNull();
});
it("only assigned public task, accept before completion, no self assignment", async () => {
  await bound();
  await assign();
  const r = await call();
  expect(JSON.stringify(r)).not.toContain(rem);
  const id = r.tasks[0].id;
  expect(await call("done", id)).toBeNull();
  expect(await call("accept", randomUUID())).toBeNull();
  await denied("update task_assignments set public_title='x'");
  expect(await value(`village_assign('${rem}','${link}','x',now())`)).toBe(
    false,
  );
  expect((await call("accept", id)).tasks[0].status).toBe("accepted");
  expect((await call("done", id)).tasks[0].status).toBe("done");
});
it("revoke blocks all operations including refreshed session", async () => {
  await bound();
  await assign();
  await mother();
  expect(await value(`village_revoke('${link}')`)).toBe(true);
  await login();
  for (const op of [
    "read",
    "nappy",
    "feed",
    "sleep",
    "stop",
    "undo",
    "accept",
    "done",
  ])
    expect(await call(op)).toBeNull();
});
it("cleanup is operator only and retains claimed users", async () => {
  await bound();
  await denied("select cleanup_anonymous_users()");
  await db.exec(
    "reset role;update auth.users set created_at=now()-interval '49 hours'",
  );
  expect(await value("cleanup_anonymous_users()::int")).toBe(1);
  expect(
    await value(`exists(select from auth.users where id='${guest}')`),
  ).toBe(true);
});
it("renewal closes old link, cancellation removes public task", async () => {
  await bound();
  await assign();
  await mother();
  expect(await value(`village_assign('${rem}',null,null,null)`)).toBe(true);
  await login();
  expect((await call()).tasks).toEqual([]);
  await mother();
  await value(
    `village_invite((select id from caregivers),'${child}',null,null,null,repeat('a',64))`,
  );
  await login();
  expect(await call()).toBeNull();
});
it("foreign owner cannot assign, revoke, renew or list another household", async () => {
  await bound();
  await login(other, false);
  await denied("select * from caregiver_invites");
  expect(await value(`village_revoke('${link}')`)).toBe(false);
  expect(await value(`village_assign('${rem}','${link}','x',now())`)).toBe(
    false,
  );
  expect(
    await value(
      `village_invite('${owner}','${foreignChild}',null,null,null,repeat('b',64))`,
    ),
  ).toBeNull();
});
it("restrictive policies hide even pre-existing rows with matching anonymous uid", async () => {
  await db.exec(`reset role;
 insert into profiles(user_id) values('${guest}');
 insert into journals(user_id,body) values('${guest}','hidden');
 insert into children(user_id,display_name) values('${guest}','Fictional');
 insert into reminders(user_id,title,due_at) values('${guest}','hidden',now());
 insert into mood_entries(user_id,mood) values('${guest}',3);
 insert into vaccination_records(user_id,child_id,schedule_version,item_code) select user_id,id,'test','a' from children where user_id='${guest}';`);
  await bound();
  for (const t of [
    "profiles",
    "journals",
    "children",
    "reminders",
    "mood_entries",
    "vaccination_records",
  ]) {
    await denied("select * from " + t);
    await denied("update " + t + " set user_id=auth.uid()");
    await denied("delete from " + t);
  }
});
it("owner-qualified plan and child foreign keys reject mixed households", async () => {
  await login(other, false);
  const plan = randomUUID();
  await db.exec(`insert into care_plans(id,kind) values('${plan}','test')`);
  await mother();
  await denied(`update reminders set care_plan_id='${plan}' where id='${rem}'`);
  await denied(
    `insert into vaccination_records(child_id,item_code,schedule_version) values('${foreignChild}','test','test')`,
  );
});
it("two valid guests share the child log but cannot undo or complete for each other", async () => {
  await bound();
  const first = await call("nappy");
  await assign();
  const task = (await call()).tasks[0];
  const second = "hi." + "y".repeat(43);
  await mother();
  await value(
    `village_invite(null,'${child}','B','friend','hi','${createHash("sha256").update(second).digest("hex")}')`,
  );
  await login(old, true, randomUUID());
  expect(await value(`claim_invite('${second}','v1')`)).toBe(true);
  const r = await call();
  expect(r.events[0].mine).toBe(false);
  expect(r.tasks).toEqual([]);
  expect(await call("undo", first.events[0].id)).toBeNull();
  expect(await call("accept", task.id)).toBeNull();
});
it("missing session claim and invalid grant action fail closed", async () => {
  await db.exec(
    `set local request.jwt.claims='{"sub":"${guest}","is_anonymous":true}'`,
  );
  expect(await claim()).toBe(false);
  await bound();
  expect(await value(`caregiver_grant_ok('${link}','journal')`)).toBe(false);
  expect(await value(`caregiver_grant_ok('${link}','read')`)).toBe(true);
});

async function cleanup() {
  await db.exec("reset role");
  return value<number>("cleanup_anonymous_users()::int");
}
async function ageGuest() {
  await db.exec(
    `reset role; update auth.users set created_at=now()-interval '21 days' where id='${guest}'`,
  );
}
it("keeps a live guest with another stale claim and keeps fresh unclaimed users", async () => {
  await bound();
  await ageGuest();
  await db.exec(`insert into caregiver_invites(user_id,caregiver_id,child_id,child_alias,digest,claimed_by,revoked_at,expires_at)
 select user_id,caregiver_id,child_id,child_alias,repeat('a',64),claimed_by,now()-interval '9 days',now()-interval '8 days' from caregiver_invites`);
  expect(await cleanup()).toBe(0);
  await login();
  expect(await call()).toBeTruthy();
});
for (const column of ["expires_at", "revoked_at"]) {
  it(
    "keeps guest through day seven then removes identity and retains events for " +
      column,
    async () => {
      await bound();
      const event = (await call("nappy")).events[0];
      await ageGuest();
      await db.exec(
        `update caregiver_invites set ${column}=now()-interval '7 days'`,
      );
      expect(await cleanup()).toBe(0);
      await db.exec(
        `update caregiver_invites set ${column}=now()-interval '8 days'`,
      );
      expect(await cleanup()).toBe(1);
      expect(
        await value(`exists(select from auth.users where id='${guest}')`),
      ).toBe(false);
      await mother();
      expect(
        await value(
          `exists(select from caregiver_invites where id='${link}' and claimed_by is null)`,
        ),
      ).toBe(true);
      expect(
        await value(
          `exists(select from care_events where id='${event.id}' and recorded_by='${guest}' and invite_id='${link}')`,
        ),
      ).toBe(true);
      await login();
      expect(await call()).toBeNull();
    },
  );
}
it("only the owner can delete a caregiver and cascade access away", async () => {
  await bound();
  await denied("delete from caregivers");
  await db.exec("set local role anon");
  await denied("delete from caregivers");
  await denied("select cleanup_anonymous_users()");
  await login(other, false);
  await denied("delete from caregivers");
  await login();
  expect(await call()).toBeTruthy();
  await mother();
  expect(
    (await db.query("delete from caregivers returning id")).rows,
  ).toHaveLength(1);
  expect(await value("exists(select from caregiver_invites)")).toBe(false);
  await login();
  expect(await call()).toBeNull();
  expect(await call("nappy")).toBeNull();
});
it("deleting a plan clears only care_plan_id and keeps the owner and reminder", async () => {
  await mother();
  const plan = randomUUID();
  await db.exec(`insert into care_plans(id,kind) values('${plan}','test');
 update reminders set care_plan_id='${plan}',template_key='visit';
 delete from care_plans where id='${plan}'`);
  expect(
    await value(
      `exists(select from reminders where id='${rem}' and user_id='${owner}' and care_plan_id is null and template_key='visit')`,
    ),
  ).toBe(true);
});
it("Maya confirmations allow owner insert and update but deny other identities and delete", async () => {
  await mother();
  await db.exec(
    "insert into action_confirmations(action_type,expires_at) values('create_reminder',now()+interval '30 minutes')",
  );
  expect(
    (
      await db.query(
        "update action_confirmations set consumed_at=now() returning id",
      )
    ).rows,
  ).toHaveLength(1);
  await denied("delete from action_confirmations");
  await login(other, false);
  await denied("select * from action_confirmations");
  await denied("update action_confirmations set consumed_at=null");
  await login();
  await denied(
    "insert into action_confirmations(action_type,expires_at) values('create_reminder',now())",
  );
});
it("Maya confirmations constrain action type and lifetime", async () => {
  await mother();
  for (const values of [
    "'other',now()",
    "'create_reminder',now()+interval '31 minutes'",
  ]) {
    await db.exec("savepoint check_limit");
    await expect(
      db.exec(
        "insert into action_confirmations(action_type,expires_at) values(" +
          values +
          ")",
      ),
    ).rejects.toMatchObject({ code: "23514" });
    await db.exec("rollback to check_limit");
  }
});
it("deleting a caregiver retains shared history but removes tasks and all guest control of those events", async () => {
  await bound();
  const feed = (await call("feed", undefined, "left")).events[0].id;
  const sleep = (await call("sleep")).events.find(
    (e) => e.kind === "sleep",
  )!.id;
  await assign();
  expect((await call()).tasks).toHaveLength(1);
  await mother();
  const second = "mr." + "z".repeat(43);
  const sid = randomUUID();
  await value(
    `village_invite(null,'${child}','B','friend','mr','${createHash("sha256").update(second).digest("hex")}')`,
  );
  await login(old, true, sid);
  expect(await value(`claim_invite('${second}','v1')`)).toBe(true);
  await mother();
  await db.exec(
    `delete from caregivers where id=(select caregiver_id from caregiver_invites where id='${link}')`,
  );
  expect(await value("exists(select from task_assignments)")).toBe(false);
  expect(
    await value(
      `(select count(*)::int from care_events where child_id='${child}' and user_id='${owner}' and recorded_by='${guest}' and invite_id is null)`,
    ),
  ).toBe(2);
  await login();
  expect(await call()).toBeNull();
  expect(await call("undo", feed)).toBeNull();
  expect(await call("stop", sleep)).toBeNull();
  await login(old, true, sid);
  const remaining = await call();
  expect(remaining.events.map((e) => e.id).sort()).toEqual(
    [feed, sleep].sort(),
  );
  expect(remaining.events.every((e) => e.mine === false)).toBe(true);
  expect(await call("undo", feed)).toBeNull();
  expect(await call("undo", sleep)).toBeNull();
  expect(await call("stop", sleep)).toBeNull();
  for (const asOtherOwner of [false, true]) {
    if (asOtherOwner) await login(other, false);
    await denied("update care_events set voided_at=now()");
    await denied("update care_events set ended_at=now() where kind='sleep'");
  }
  await mother();
  expect(
    (
      await db.query(
        `update care_events set ended_at=now() where id='${sleep}' and ended_at is null returning id`,
      )
    ).rows,
  ).toHaveLength(1);
  expect(
    (
      await db.query(
        `update care_events set voided_at=now() where id='${feed}' and voided_at is null returning id`,
      )
    ).rows,
  ).toHaveLength(1);
});

async function renewAndClaim() {
  const replacement = "mr." + "r".repeat(43);
  const hash = createHash("sha256").update(replacement).digest("hex");
  await mother();
  const renewed = await value(
    `village_invite((select caregiver_id from caregiver_invites where id='${link}'),'${child}',null,null,null,'${hash}')`,
  );
  await login();
  expect(await call()).toBeNull();
  await login(old, true, randomUUID());
  expect(await value(`claim_invite('${replacement}','bad')`)).toBe(false);
  await mother();
  expect(
    await value(
      `exists(select from task_assignments where invite_id='${renewed}')`,
    ),
  ).toBe(false);
  await login(old, true, randomUUID());
  expect(await value(`claim_invite('${replacement}','v1')`)).toBe(true);
  return renewed;
}

it.each(["assigned", "accepted", "done", "cancelled"])(
  "renewal preserves %s status and only transfers open tasks",
  async (status) => {
    await bound();
    await assign();
    const task = (await call()).tasks[0];
    if (status === "accepted" || status === "done")
      await call("accept", task.id);
    if (status === "done") await call("done", task.id);
    if (status === "cancelled") {
      await mother();
      expect(await value(`village_assign('${rem}',null,null,null)`)).toBe(true);
    }
    const renewed = await renewAndClaim();
    const open = status === "assigned" || status === "accepted";
    expect(
      (await call()).tasks.map(({ id, status }) => ({ id, status })),
    ).toEqual(open ? [{ id: task.id, status }] : []);
    await mother();
    expect(
      (
        await db.query(
          `select invite_id,status from task_assignments where id='${task.id}'`,
        )
      ).rows,
    ).toEqual([{ invite_id: open ? renewed : link, status }]);
  },
);

it.each(["another caregiver", "another owner"])(
  "renewal cannot move a task belonging to %s",
  async (scope) => {
    await bound();
    const foreign = scope === "another owner";
    const parent = foreign ? other : owner;
    const siblingToken = "mr." + "z".repeat(43);
    const hash = createHash("sha256").update(siblingToken).digest("hex");
    await login(parent, false);
    const unrelated = await value(
      `village_invite(null,'${foreign ? foreignChild : child}','Aai','mother','mr','${hash}')`,
    );
    await login(old, true, randomUUID());
    expect(await value(`claim_invite('${siblingToken}','v1')`)).toBe(true);
    await login(parent, false);
    const id = randomUUID();
    await db.exec(
      `insert into reminders(id,user_id,title,due_at) values ('${id}','${parent}','Separate',now())`,
    );
    expect(
      await value(`village_assign('${id}','${unrelated}','Separate',now())`),
    ).toBe(true);
    await assign();
    const task = (await call()).tasks[0];
    await renewAndClaim();
    expect((await call()).tasks.map((t) => t.id)).toEqual([task.id]);
    await login(parent, false);
    expect(
      await value(
        `(select invite_id from task_assignments where reminder_id='${id}')`,
      ),
    ).toBe(unrelated);
  },
);
it("keeps vaccination history private from other owners, guests and anon", async () => {
  await mother();
  await db.exec(
    `insert into vaccination_records(child_id,schedule_version,item_code,custom_label) values ('${child}','custom','custom-${randomUUID()}','Private vaccine')`,
  );
  expect(
    await value<number>("(select count(*)::int from vaccination_records)"),
  ).toBe(1);
  await bound();
  expect(JSON.stringify(await call())).not.toContain("Private vaccine");
  for (const actor of ["guest", "other", "anonymous owner", "anon"]) {
    if (actor === "other") await login(other, false);
    if (actor === "anonymous owner") await login(owner, true);
    if (actor === "anon") await db.exec("reset role;set local role anon");
    await denied("select * from vaccination_records");
    await denied("update vaccination_records set completed_on=current_date");
    await denied("delete from vaccination_records");
    await denied(
      `insert into vaccination_records(user_id,child_id,schedule_version,item_code) values ('${owner}','${child}','in-uip-2026','opv-1')`,
    );
  }
});
it("requires a nonblank custom label exclusively for custom doses", async () => {
  await mother();
  for (const pair of [
    "'custom',null",
    "'custom','   '",
    "'custom',repeat('a',121)",
    "'in-uip-2026','extra'",
  ]) {
    await db.exec("savepoint invalid");
    await expect(
      db.exec(
        `insert into vaccination_records(child_id,item_code,schedule_version,custom_label) values ('${child}','abc',${pair})`,
      ),
    ).rejects.toMatchObject({ code: "23514" });
    await db.exec("rollback to invalid");
  }
});
it("keeps a vaccination plan independent of another plan for the same child", async () => {
  await mother();
  const { rows } = await db.query<{
    id: string;
    kind: string;
  }>(`insert into care_plans(child_id,kind)
values ('${child}','vaccination'), ('${child}','wellbeing') returning id,kind`);
  expect(new Set(rows.map((row) => row.id)).size).toBe(2);
  expect(rows.every((row) => row.id !== child)).toBe(true);
  expect(
    await value(
      `(select id from care_plans where user_id=auth.uid() and child_id='${child}' and kind='vaccination')`,
    ),
  ).toBe(rows.find((row) => row.kind === "vaccination")?.id);
});
it("limits scans per permanent owner and atomically rejects stale dates", async () => {
  await mother();
  await db.exec(`update children set born_on='2024-01-01' where id='${child}'`);
  for (let i = 0; i < 11; i++)
    expect(await value("reserve_scan()")).toBe(i < 10);
  const save = `select save_card('${child}','[{"code":"bcg-birth","given":"2024-01-01"}]')`;
  await db.exec(save);
  await db.exec("savepoint scan");
  await expect(db.exec(save)).rejects.toThrow("Review again");
  await db.exec("rollback to scan");
  await login(other, false);
  await denied("select * from card_scans");
  expect(await value("reserve_scan()")).toBe(true);
  await login();
  await denied("select * from card_scans");
  await denied("select reserve_scan()");
});
it("limits owner log time, isolates guests and deduplicates retry keys", async () => {
  await mother();
  const key = randomUUID();
  const insert = (interval: string) =>
    `insert into care_events(child_id,kind,idempotency_key,started_at) values('${child}','nappy','${key}',now()+interval '${interval}')`;
  for (const delta of ["-49 hours", "6 minutes"]) {
    await db.exec("savepoint badtime");
    await expect(db.exec(insert(delta))).rejects.toMatchObject({
      code: "22023",
    });
    await db.exec("rollback to badtime");
  }
  await db.exec(insert("-20 minutes"));
  await denied(insert("-20 minutes"));
  expect(
    await value(
      "(select count(*)::int from care_events where logged_at=now())",
    ),
  ).toBe(1);
  await bound();
  await denied(insert("1 minute"));
});
it("claims each push occurrence once, honours opt-outs, isolates subscriptions and removes receipts", async () => {
  await mother();
  const endpoint = "https://fcm.googleapis.com/fcm/send/fictional";
  await db.exec(`insert into push_subscriptions(endpoint,p256dh,auth_key,locale,vaccines) values('${endpoint}','demo','demo','en',false);
 insert into care_plans(id,child_id,kind) values('${session}','${child}','vaccination');`);
  await db.exec(
    `insert into reminders(title,due_at,source,care_plan_id,template_key) values('Private',now(),'vaccination','${session}','opv-1')`,
  );
  await denied("select * from claim_push()");
  await login(other, false);
  await denied("select * from push_subscriptions");
  await denied("delete from push_subscriptions");
  await login();
  await denied("select * from push_subscriptions");
  await denied(
    "insert into push_subscriptions(endpoint,p256dh,auth_key,locale) values('https://example.test/test','demo','demo','hi')",
  );
  await denied("select * from claim_push()");
  await db.exec(
    `reset role;insert into task_assignments(user_id,reminder_id,invite_id,public_title,due_at,status,accepted_at,completed_at) values('${owner}','${rem}','${link}','Private',now(),'done',now(),now())`,
  );
  const claimPush = async () =>
    (await db.query<{ category: string }>("select * from claim_push()")).rows
      .map((r) => r.category)
      .sort();
  expect(await claimPush()).toEqual(["reminders", "tasks", "tasks"]);
  expect(await claimPush()).toEqual([]);
  await mother();
  await db.exec("update push_subscriptions set vaccines=true;reset role");
  expect(await claimPush()).toEqual(["vaccines"]);
  await mother();
  await db.exec("delete from push_subscriptions");
  expect(await value("(select count(*)::int from push_receipts)")).toBe(0);
});
