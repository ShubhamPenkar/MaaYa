create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  display_name text,
  locale text not null default 'en' check (locale in ('en','hi','mr')),
  unique(user_id)
);
alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
create policy owner_only on public.profiles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create index profiles_owner_idx on public.profiles(user_id);

create table public.motherhood_journeys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  stage text not null,
  started_on date,
  ended_on date,
  check(ended_on >= started_on)
);
alter table public.motherhood_journeys enable row level security;
revoke all on public.motherhood_journeys from public, anon, authenticated;
grant select, insert, update, delete on public.motherhood_journeys to authenticated;
create policy owner_only on public.motherhood_journeys for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create index motherhood_journeys_owner_idx on public.motherhood_journeys(user_id);

create table public.children (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  display_name text not null,
  born_on date
);
alter table public.children enable row level security;
revoke all on public.children from public, anon, authenticated;
grant select, insert, update, delete on public.children to authenticated;
create policy owner_only on public.children for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create index children_owner_idx on public.children(user_id);

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  title text not null,
  due_at timestamptz not null,
  completed_at timestamptz,
  confirmation_token uuid,
  unique(user_id,confirmation_token)
);
alter table public.reminders enable row level security;
revoke all on public.reminders from public, anon, authenticated;
grant select, insert, update, delete on public.reminders to authenticated;
create policy owner_only on public.reminders for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create index reminders_owner_idx on public.reminders(user_id);

create table public.journals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  body text not null
);
alter table public.journals enable row level security;
revoke all on public.journals from public, anon, authenticated;
grant select, insert, update, delete on public.journals to authenticated;
create policy owner_only on public.journals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create index journals_owner_idx on public.journals(user_id);

create table public.circle_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  circle_id uuid not null,
  unique(circle_id,user_id)
);
alter table public.circle_memberships enable row level security;
revoke all on public.circle_memberships from public, anon, authenticated;
grant select on public.circle_memberships to authenticated;
create policy read_own on public.circle_memberships for select to authenticated using (user_id = (select auth.uid()));
create index circle_memberships_owner_idx on public.circle_memberships(user_id);

create table public.sharing_permissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  resource_id uuid not null,
  resource_type text not null,
  revoked_at timestamptz,
  check (user_id <> recipient_id),
  unique(user_id,recipient_id,resource_type,resource_id)
);
alter table public.sharing_permissions enable row level security;
revoke all on public.sharing_permissions from public, anon, authenticated;
grant select on public.sharing_permissions to authenticated;
create policy read_own on public.sharing_permissions for select to authenticated using (user_id = (select auth.uid()));
create index sharing_permissions_owner_idx on public.sharing_permissions(user_id);

create table public.moderation_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  content_id uuid not null,
  reason text not null,
  status text not null default 'pending' check(status in ('pending','removed','restored'))
);
alter table public.moderation_reports enable row level security;
revoke all on public.moderation_reports from public, anon, authenticated;
grant select on public.moderation_reports to authenticated;
create policy read_own on public.moderation_reports for select to authenticated using (user_id = (select auth.uid()));
create index moderation_reports_owner_idx on public.moderation_reports(user_id);

create table public.action_confirmations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  token uuid not null default gen_random_uuid(),
  action_type text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  unique(user_id,token)
);
alter table public.action_confirmations enable row level security;
revoke all on public.action_confirmations from public, anon, authenticated;
create policy deny_client on public.action_confirmations for all to authenticated using (false) with check(false);
create index action_confirmations_owner_idx on public.action_confirmations(user_id);

create table public.ai_safety_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  category text not null,
  policy_version text not null
);
alter table public.ai_safety_events enable row level security;
revoke all on public.ai_safety_events from public, anon, authenticated;
create policy deny_client on public.ai_safety_events for all to authenticated using (false) with check(false);
create index ai_safety_events_owner_idx on public.ai_safety_events(user_id);

alter table public.reminders add constraint reminder_confirmation_owner foreign key(user_id,confirmation_token) references public.action_confirmations(user_id,token);

