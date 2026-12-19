-- Manual review only. Apply before enabling anonymous Auth.
begin;
create unique index if not exists children_household on public.children(user_id,id);
create unique index if not exists reminders_household on public.reminders(user_id,id);

create table public.caregivers (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
 alias text not null check(length(trim(alias)) between 1 and 60),
 relationship text not null check(relationship in ('partner','mother','mil','father','sibling','friend','nanny','other')),
 locale text not null check(locale in ('en','hi','mr')), unique(user_id,id)
);
create table public.caregiver_invites (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid(),
 caregiver_id uuid not null, child_id uuid not null, child_alias text not null,
 digest text unique not null check(digest ~ '^[0-9a-f]{64}$'),
 created_at timestamptz not null default now(), deadline timestamptz not null default now()+interval '24 hours',
 claimed_by uuid references auth.users, session_id uuid, claimed_at timestamptz, consent_version text,
 expires_at timestamptz, revoked_at timestamptz, last_activity timestamptz,
 unique(user_id,id), unique(user_id,child_id,id),
 foreign key(user_id,caregiver_id) references public.caregivers(user_id,id) on delete cascade,
 foreign key(user_id,child_id) references public.children(user_id,id) on delete cascade
);
create unique index one_current_link on public.caregiver_invites(caregiver_id) where revoked_at is null;
create unique index one_claim_per_session on public.caregiver_invites(session_id);
create index claimed_users on public.caregiver_invites(claimed_by);

create table public.care_events (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid(), child_id uuid not null,
 kind text not null check(kind in ('feed','sleep','nappy')), side text,
 started_at timestamptz not null default now(), ended_at timestamptz,
 recorded_by uuid not null default auth.uid(), invite_id uuid, idempotency_key uuid not null, voided_at timestamptz,
 check((kind='feed' and side is not null and side in ('left','right','bottle')) or (kind<>'feed' and side is null)),
 check(ended_at is null or (kind='sleep' and ended_at>=started_at)),
 unique(user_id,child_id,recorded_by,idempotency_key),
 foreign key(user_id,child_id) references public.children(user_id,id) on delete cascade,
 foreign key(user_id,child_id,invite_id) references public.caregiver_invites(user_id,child_id,id) on delete cascade
);
create index recent_events on public.care_events(user_id,child_id,started_at desc);
create table public.task_assignments (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid(), reminder_id uuid not null,
 invite_id uuid not null, public_title text not null check(length(trim(public_title)) between 1 and 120), due_at timestamptz not null,
 status text not null default 'assigned' check(status in ('assigned','accepted','done','cancelled')),
 accepted_at timestamptz, completed_at timestamptz,
 foreign key(user_id,reminder_id) references public.reminders(user_id,id) on delete cascade,
 foreign key(user_id,invite_id) references public.caregiver_invites(user_id,id) on delete cascade
);
create unique index one_assignment on public.task_assignments(reminder_id) where status<>'cancelled';
create table public.care_plans (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
 child_id uuid, kind text not null, anchor_date date, template_version text, paused_at timestamptz, unique(user_id,id),
 foreign key(user_id,child_id) references public.children(user_id,id) on delete cascade
);
create table public.vaccination_records (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid(), child_id uuid not null,
 schedule_version text not null, item_code text not null, due_on date, completed_on date,
 unique(child_id,schedule_version,item_code),
 foreign key(user_id,child_id) references public.children(user_id,id) on delete cascade
);
alter table public.reminders add column source text, add column care_plan_id uuid, add column template_key text,
 add foreign key(user_id,care_plan_id) references public.care_plans(user_id,id), add unique(care_plan_id,template_key);
alter table public.mood_entries add column rest smallint check(rest between 1 and 3);

-- Raw tables stay owner-only. Guest projections and mutations below are the only
-- exception, to avoid exposing private reminder IDs, digest or other session IDs.
do $$
declare t text;
begin
 foreach t in array array['caregivers','caregiver_invites','care_events','task_assignments','care_plans','vaccination_records'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy owner_only on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
 end loop;
 foreach t in array array['profiles','motherhood_journeys','children','reminders','journals','mood_entries',
 'action_confirmations','circle_memberships','sharing_permissions','moderation_reports','ai_safety_events',
 'caregivers','caregiver_invites','care_events','task_assignments','care_plans','vaccination_records'] loop
  execute format($policy$create policy permanent_only on public.%I as restrictive for all to authenticated
   using ((select (auth.jwt()->>'is_anonymous')::boolean) is not true)
   with check ((select (auth.jwt()->>'is_anonymous')::boolean) is not true)$policy$,t);
 end loop;
end $$;
grant insert,update,delete on public.care_plans,public.vaccination_records to authenticated;
grant insert,update(alias,relationship,locale) on public.caregivers to authenticated;
-- Insert and revoke through owner RPCs only. A revoked grant cannot be restored.
grant insert(child_id,kind,side,idempotency_key), update(voided_at,ended_at) on public.care_events to authenticated;
create function public.village_invite(contact uuid, child uuid, nickname text, relation text, language_code text, token_hash text)
returns uuid language plpgsql security definer set search_path='' as $$
declare person uuid:=contact; label text; link uuid;
begin
 if (auth.jwt()->>'is_anonymous')::boolean is true then return null; end if;
 select display_name into strict label from public.children where id=child and user_id=auth.uid();
 if person is null then
  insert into public.caregivers(alias,relationship,locale) values(nickname,relation,language_code) returning id into person;
 else
  perform 1 from public.caregivers where id=person and user_id=auth.uid() for update;
  if not found then return null; end if;
  update public.caregiver_invites set revoked_at=now() where user_id=auth.uid() and caregiver_id=person and revoked_at is null;
 end if;
 insert into public.caregiver_invites(caregiver_id,child_id,child_alias,digest)
 values(person,child,label,token_hash) returning id into link;
 return link;
end $$;

create function public.village_revoke(link uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if (auth.jwt()->>'is_anonymous')::boolean is true then return false; end if;
 update public.caregiver_invites set revoked_at=now() where id=link and user_id=auth.uid() and revoked_at is null;
 return found;
end $$;

create function public.village_assign(reminder uuid,link uuid,title_value text,due timestamptz)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if (auth.jwt()->>'is_anonymous')::boolean is true then return false; end if;
 perform 1 from public.reminders where id=reminder and user_id=auth.uid() and deleted_at is null for update;
 if not found then return false; end if;
 if link is not null then
  perform 1 from public.caregiver_invites where id=link and user_id=auth.uid() and expires_at>now() and revoked_at is null for update;
  if not found then return false; end if;
 end if;
 update public.task_assignments set status='cancelled' where user_id=auth.uid() and reminder_id=reminder and status<>'cancelled';
 if link is not null then
  insert into public.task_assignments(invite_id,reminder_id,public_title,due_at) values(link,reminder,title_value,due);
 end if;
 return true;
end $$;
revoke all on function public.village_invite(uuid,uuid,text,text,text,text),public.village_revoke(uuid),public.village_assign(uuid,uuid,text,timestamptz) from public,anon,authenticated;
grant execute on function public.village_invite(uuid,uuid,text,text,text,text),public.village_revoke(uuid),public.village_assign(uuid,uuid,text,timestamptz) to authenticated;

create function public.claim_invite(token text, consent_version text) returns boolean
language plpgsql security definer set search_path='' as $$
declare i public.caregiver_invites; u uuid:=auth.uid(); s uuid:=(auth.jwt()->>'session_id')::uuid;
begin
 if (auth.jwt()->>'is_anonymous')::boolean is not true or u is null or s is null
  or consent_version is distinct from 'v1' or length(token)<>46 then return false; end if;
 select * into i from public.caregiver_invites where digest=encode(sha256(convert_to(token,'UTF8')),'hex') for update;
 if not found or i.claimed_by is not null or i.revoked_at is not null or i.deadline<=clock_timestamp() then return false; end if;
 update public.caregiver_invites set claimed_by=u,session_id=s,claimed_at=now(),consent_version=$2,
  expires_at=now()+interval '7 days',last_activity=now() where id=i.id;
 return true;
exception when unique_violation or invalid_text_representation then return false;
end $$;

create function public.caregiver_grant_ok(invite_id uuid,action text) returns boolean
language sql security definer set search_path='' as $$
 select exists(select from public.caregiver_invites i where i.id=$1 and i.claimed_by=(select auth.uid())
 and (select (auth.jwt()->>'is_anonymous')::boolean) is true
 and i.session_id::text=(select auth.jwt()->>'session_id') and i.revoked_at is null and i.expires_at>clock_timestamp()
 and $2 in ('read','feed','sleep','stop','nappy','undo','accept','done'))
$$;

-- Do not accept owner, child, grant or recorder from the client. Serialize
-- mutations with revocation and return only the consented projection.
create function public.caregiver_space(action text default 'read', target uuid default null,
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
 'ended_at',ended_at,'mine',coalesce(e.invite_id=i.id and recorded_by=u,false)) order by started_at desc)
 from public.care_events e where e.user_id=i.user_id and e.child_id=i.child_id and voided_at is null
 and started_at between now()-interval '24 hours' and now()),'[]'::jsonb),
 'tasks',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'public_title',public_title,'due_at',due_at,'status',status) order by due_at)
 from public.task_assignments t where t.invite_id=i.id and status<>'cancelled'),'[]'::jsonb))
 into result from public.caregivers c where c.id=i.caregiver_id;
 return result;
end $$;

create function public.cleanup_anonymous_users() returns bigint
language plpgsql security definer set search_path='' as $$
declare n bigint;
begin
 delete from auth.users u where u.is_anonymous is true and u.created_at<now()-interval '48 hours'
 and not exists(select from public.caregiver_invites i where i.claimed_by=u.id);
 get diagnostics n=row_count;
 return n;
end $$;
revoke all on function public.cleanup_anonymous_users() from public,anon,authenticated;
revoke all on function public.claim_invite(text,text),public.caregiver_grant_ok(uuid,text),public.caregiver_space(text,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.claim_invite(text,text),public.caregiver_grant_ok(uuid,text),public.caregiver_space(text,uuid,text,uuid) to authenticated;
commit;
