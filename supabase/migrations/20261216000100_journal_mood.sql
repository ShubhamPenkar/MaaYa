-- Round 3: mood check-ins, journal limits, soft delete for reminders
create table public.mood_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  entry_date date not null default (now() at time zone 'Asia/Kolkata')::date,
  mood smallint not null check (mood between 1 and 5),
  note text check (char_length(note) <= 280),
  unique (user_id, entry_date)
);
alter table public.mood_entries enable row level security;
revoke all on public.mood_entries from public, anon, authenticated;
grant select, insert, update, delete on public.mood_entries to authenticated;
create policy owner_only on public.mood_entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create index mood_entries_owner_idx on public.mood_entries(user_id, entry_date desc);

alter table public.journals add column updated_at timestamptz not null default now();
alter table public.journals add constraint journals_body_length check (char_length(body) between 1 and 10000);
create index journals_owner_created_idx on public.journals(user_id, created_at desc);

alter table public.reminders add column deleted_at timestamptz;
