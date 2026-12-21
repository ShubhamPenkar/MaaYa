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
