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
