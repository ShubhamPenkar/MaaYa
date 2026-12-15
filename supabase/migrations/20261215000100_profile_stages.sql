alter table public.profiles add column stages text[] not null default '{}'
 check (stages <@ array['planning','pregnant','parent']::text[] and cardinality(stages)<=3);
