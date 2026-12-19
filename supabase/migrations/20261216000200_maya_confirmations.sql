drop policy deny_client on public.action_confirmations;
grant select, insert, update on public.action_confirmations to authenticated;
create policy owner_only on public.action_confirmations for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter table public.action_confirmations
  add constraint action_confirmations_type check (action_type in ('create_reminder')),
  add constraint action_confirmations_expiry check (expires_at <= created_at + interval '30 minutes');
