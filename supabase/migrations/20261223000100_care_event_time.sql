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
