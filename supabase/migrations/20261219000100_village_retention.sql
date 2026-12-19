begin;

alter table public.caregiver_invites
  drop constraint caregiver_invites_claimed_by_fkey,
  add constraint caregiver_invites_claimed_by_fkey
    foreign key (claimed_by) references auth.users(id) on delete set null;

alter table public.care_events
  drop constraint care_events_user_id_child_id_invite_id_fkey,
  add constraint care_events_user_id_child_id_invite_id_fkey
    foreign key (user_id, child_id, invite_id)
    references public.caregiver_invites(user_id, child_id, id)
    on delete set null (invite_id);

alter table public.reminders
  drop constraint reminders_user_id_care_plan_id_fkey,
  add constraint reminders_user_id_care_plan_id_fkey
    foreign key (user_id, care_plan_id)
    references public.care_plans(user_id, id)
    on delete set null (care_plan_id);

-- Existing owner_only and restrictive permanent_only policies still apply.
grant delete on public.caregivers to authenticated;

create or replace function public.cleanup_anonymous_users()
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  candidate uuid;
  removed bigint := 0;
begin
  -- Lock the referenced user before rechecking claims. Skip concurrent claims.
  for candidate in
    select u.id from auth.users u
    where u.is_anonymous is true
      and u.created_at < now() - interval '48 hours'
    for update skip locked
  loop
    -- A grant ends at the first of revocation or expiry. A missing end is live.
    if not exists (
      select 1 from public.caregiver_invites i
      where i.claimed_by = candidate
        and coalesce(least(i.revoked_at, i.expires_at), 'infinity'::timestamptz)
            >= now() - interval '7 days'
    ) then
      delete from auth.users where id = candidate and is_anonymous is true;
      if found then removed := removed + 1; end if;
    end if;
  end loop;
  return removed;
end $$;

revoke all on function public.cleanup_anonymous_users() from public, anon, authenticated;

commit;
