# Phase 1 SQL review

These migrations were tested only in embedded PostgreSQL. Review in this order. The [decisions](phase-1.md) and [optional push setup](setup/push.md) cover rollout.

## [20261222000100_card_scans.sql](../supabase/migrations/20261222000100_card_scans.sql)

Reserves up to ten scans per owner per India date. The quota table stores slots only. RLS uses owner_only and restrictive permanent_only. Authenticated users can select their own rows and insert only the slot. Both authenticated RPCs run with caller rights. The save transaction checks the birth date and refuses stale overwrites.

```sql
create table public.card_scans (
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 day date not null default (now() at time zone 'Asia/Kolkata')::date,
 slot smallint not null check (slot between 1 and 10),
 primary key(user_id, day, slot)
);
alter table public.card_scans enable row level security;
revoke all on public.card_scans from public, anon, authenticated;
grant select, insert(slot) on public.card_scans to authenticated;
create policy owner_only on public.card_scans for all to authenticated
 using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy permanent_only on public.card_scans as restrictive for all to authenticated
 using ((select (auth.jwt()->>'is_anonymous')::boolean) is not true)
 with check ((select (auth.jwt()->>'is_anonymous')::boolean) is not true);

create function public.reserve_scan() returns boolean language plpgsql security invoker set search_path='' as $$
begin
 for n in 1..10 loop
  insert into public.card_scans(slot) values(n) on conflict do nothing;
  if found then return true; end if;
 end loop;
 return false;
end $$;

create function public.save_card(kid uuid, selections jsonb) returns boolean
language plpgsql security invoker set search_path='' as $$
declare r record; birth date;
begin
 select born_on into strict birth from public.children where id=kid and user_id=auth.uid() for share;
 for r in select * from jsonb_to_recordset(selections)
   as x(code text,label text,given date,previous date) loop
  if birth is null or r.given is null or r.given<birth or r.given>(now() at time zone 'Asia/Kolkata')::date
    then raise exception 'Invalid date'; end if;
  insert into public.vaccination_records as v(child_id,schedule_version,item_code,custom_label,completed_on)
   values(kid,case when r.label is null then 'in-uip-2026' else 'custom' end,r.code,r.label,r.given)
   on conflict(child_id,schedule_version,item_code) do update set completed_on=excluded.completed_on
   where v.completed_on is not distinct from r.previous;
  if not found then raise exception 'Review again'; end if;
 end loop;
 return true;
end $$;
revoke all on function public.reserve_scan(), public.save_card(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.reserve_scan(), public.save_card(uuid,jsonb) to authenticated;
```

## [20261223000100_care_event_time.sql](../supabase/migrations/20261223000100_care_event_time.sql)

Adds logged_at to separate the undo clock from the event time. Grants authenticated inserts of started_at under existing care event RLS. The trigger limits owner times to the last 48 hours through five minutes ahead. Clients have no direct trigger function execution. The existing guest RPC keeps its grants and shows owner entries with Mother attribution while denying guest stop and undo on those entries.

```sql
-- Prior rows use started_at for the undo clock.
alter table public.care_events add column logged_at timestamptz;
alter table public.care_events alter column logged_at set default now();
grant insert(started_at) on public.care_events to authenticated;
create function public.check_care_event_time() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if new.invite_id is null and
    (new.started_at < now()-interval '48 hours' or new.started_at > now()+interval '5 minutes')
 then raise exception 'Invalid log time' using errcode='22023'; end if;
 return new;
end $$;
revoke all on function public.check_care_event_time() from public,anon,authenticated;
create trigger care_event_time before insert on public.care_events
 for each row execute function public.check_care_event_time();

-- Share the last day of care with attribution, without exposing recorder IDs.
create or replace function public.caregiver_space(action text default 'read', target uuid default null,
 side_value text default null, event_key uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare i public.caregiver_invites; u uuid:=auth.uid(); result jsonb;
begin
 select * into i from public.caregiver_invites where claimed_by=u and session_id::text=(auth.jwt()->>'session_id') for update;
 if not found or not (select public.caregiver_grant_ok(i.id,action)) then return null; end if;
 if action in ('feed','nappy','sleep') then
  if event_key is null or (action='feed' and coalesce(side_value,'') not in ('left','right','bottle'))
    or (action<>'feed' and side_value is not null) then return null; end if;
  insert into public.care_events(user_id,child_id,recorded_by,invite_id,kind,side,idempotency_key)
   values(i.user_id,i.child_id,u,i.id,action,side_value,event_key)
   on conflict(user_id,child_id,recorded_by,idempotency_key) do nothing;
 elsif action in ('stop','undo') then
  update public.care_events set ended_at=case when action='stop' then now() else ended_at end,
   voided_at=case when action='undo' then now() end
   where id=target and invite_id=i.id and recorded_by=u and voided_at is null and started_at>now()-interval '24 hours'
   and ((action='stop' and kind='sleep' and ended_at is null) or (action='undo' and started_at>clock_timestamp()-interval '15 minutes'));
  if not found then return null; end if;
 elsif action in ('accept','done') then
  update public.task_assignments set status=case when action='accept' then 'accepted' else 'done' end,
   accepted_at=case when action='accept' then now() else accepted_at end,
   completed_at=case when action='done' then now() end
   where id=target and invite_id=i.id and status=case when action='accept' then 'assigned' else 'accepted' end;
  if not found then return null; end if;
 end if;
 update public.caregiver_invites set last_activity=now() where id=i.id;
 select jsonb_build_object('alias',i.child_alias,'locale',c.locale,
 'events',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'kind',kind,'side',side,'started_at',started_at,
 'ended_at',ended_at,'by_owner',coalesce(e.recorded_by=e.user_id,false),'mine',coalesce(e.invite_id=i.id and recorded_by=u,false)) order by started_at desc)
 from public.care_events e where e.user_id=i.user_id and e.child_id=i.child_id and voided_at is null
 and started_at between now()-interval '24 hours' and now()),'[]'::jsonb),
 'tasks',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'public_title',public_title,'due_at',due_at,'status',status) order by due_at)
 from public.task_assignments t where t.invite_id=i.id and status<>'cancelled'),'[]'::jsonb))
 into result from public.caregivers c where c.id=i.caregiver_id;
 return result;
end $$;
```

## [20261224000100_push_subscriptions.sql](../supabase/migrations/20261224000100_push_subscriptions.sql)

Adds per-device subscriptions and unique occurrence receipts. Both use owner_only and restrictive permanent_only with RLS. Authenticated owners can read both, delete subscriptions and insert or update only listed subscription fields. No client receipt writes. The security definer claim function has no public, anon or authenticated execution grant. The database cron job claims rows before posting them to the dispatch route.

```sql
create table public.push_subscriptions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 endpoint text not null unique check (length(endpoint) between 20 and 2048),
 p256dh text not null, auth_key text not null,
 locale text not null check(locale in ('en','hi','mr')),
 reminders boolean not null default true, vaccines boolean not null default true,
 tasks boolean not null default true, created_at timestamptz not null default now(),
 unique(user_id,id)
);
create table public.push_receipts (
 user_id uuid not null, subscription_id uuid not null,
 event_key text not null, sent_at timestamptz not null default now(),
 primary key(subscription_id,event_key),
 foreign key(user_id,subscription_id) references public.push_subscriptions(user_id,id) on delete cascade
);
do $$
declare t text;
begin
 foreach t in array array['push_subscriptions','push_receipts'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy owner_only on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
  execute format($p$create policy permanent_only on public.%I as restrictive for all to authenticated
    using ((select (auth.jwt()->>'is_anonymous')::boolean) is not true)
    with check ((select (auth.jwt()->>'is_anonymous')::boolean) is not true)$p$,t);
 end loop;
end $$;
grant insert(endpoint,p256dh,auth_key,locale,reminders,vaccines,tasks),
 update(endpoint,p256dh,auth_key,locale,reminders,vaccines,tasks),delete
 on public.push_subscriptions to authenticated;

-- One reservation per device and occurrence, before any external side effect.
create function public.claim_push() returns table(endpoint text,p256dh text,auth_key text,locale text,category text)
language sql security definer set search_path='' as $$
 with events as (
  select user_id,case when source='vaccination' then 'vaccines' else 'reminders' end category,
    id::text || ':' || coalesce(template_key,'') || ':' || extract(epoch from due_at)::text event_key,due_at ts
    from public.reminders where deleted_at is null and completed_at is null and (care_plan_id is not null or source is distinct from 'vaccination')
  union all
  select t.user_id,'tasks',t.id::text || ':' || e.stage,e.ts
   from public.task_assignments t cross join lateral
    (values ('accepted',t.accepted_at),('done',t.completed_at)) e(stage,ts)
   where t.status in ('accepted','done')
 ), due as (
  select s.user_id,s.id,e.event_key,e.category
  from public.push_subscriptions s join events e on e.user_id=s.user_id
  where e.ts between greatest(s.created_at,now()-interval '24 hours') and now()
    and case e.category when 'tasks' then s.tasks when 'vaccines' then s.vaccines else s.reminders end
    and not exists (select 1 from public.push_receipts r where r.subscription_id=s.id and r.event_key=e.event_key)
  order by e.ts,s.id,e.event_key limit 50
 ), sent as (
  insert into public.push_receipts(user_id,subscription_id,event_key)
  select user_id,id,event_key from due on conflict do nothing returning subscription_id,event_key
 )
 select s.endpoint,s.p256dh,s.auth_key,s.locale,d.category from sent r
 join due d on d.id=r.subscription_id and d.event_key=r.event_key
 join public.push_subscriptions s on s.id=d.id
$$;
revoke all on function public.claim_push() from public,anon,authenticated;
```
