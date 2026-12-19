create or replace function public.claim_invite(token text, consent_version text) returns boolean
language plpgsql security definer set search_path='' as $$
declare i public.caregiver_invites; u uuid:=auth.uid(); s uuid:=(auth.jwt()->>'session_id')::uuid;
begin
 if (auth.jwt()->>'is_anonymous')::boolean is not true or u is null or s is null
  or consent_version is distinct from 'v1' or length(token)<>46 then return false; end if;
 select * into i from public.caregiver_invites where digest=encode(sha256(convert_to(token,'UTF8')),'hex') for update;
 if not found or i.claimed_by is not null or i.revoked_at is not null or i.deadline<=clock_timestamp() then return false; end if;
 update public.caregiver_invites set claimed_by=u,session_id=s,claimed_at=now(),consent_version=$2,
  expires_at=now()+interval '7 days',last_activity=now() where id=i.id;
 update public.task_assignments t set invite_id = i.id
 from public.caregiver_invites o
 where t.invite_id = o.id and o.user_id = i.user_id and o.caregiver_id = i.caregiver_id
   and o.id <> i.id and t.status in ('assigned','accepted');
 return true;
exception when unique_violation or invalid_text_representation then return false;
end $$;
