begin;
insert into auth.users(id) values ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
set local role authenticated;
set local request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
insert into public.children (display_name) values ('private');
insert into public.journals (body) values ('private');
insert into public.reminders (title,due_at) values ('private',now());
set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
do $$
begin
  if exists (select from public.children) then raise exception 'children read leaked'; end if;
  update public.children set display_name='changed' where user_id='22222222-2222-4222-8222-222222222222';
  if found then raise exception 'children update leaked'; end if;
  delete from public.children where user_id='22222222-2222-4222-8222-222222222222';
  if found then raise exception 'children delete leaked'; end if;
  begin
    insert into public.children (display_name,user_id) values ('private','22222222-2222-4222-8222-222222222222');
    raise exception 'children spoofed insert allowed';
  exception when insufficient_privilege then null; end;
  insert into public.children (display_name) values ('private');
  update public.children set display_name='mine' where user_id='11111111-1111-4111-8111-111111111111';
  if not found then raise exception 'children owner update denied'; end if;
  begin
    update public.children set user_id='22222222-2222-4222-8222-222222222222' where user_id='11111111-1111-4111-8111-111111111111';
    raise exception 'children ownership transfer allowed';
  exception when insufficient_privilege then null; end;
  delete from public.children where display_name='mine';
  if not found then raise exception 'children owner delete denied'; end if;
  if exists (select from public.journals) then raise exception 'journals read leaked'; end if;
  update public.journals set body='changed' where user_id='22222222-2222-4222-8222-222222222222';
  if found then raise exception 'journals update leaked'; end if;
  delete from public.journals where user_id='22222222-2222-4222-8222-222222222222';
  if found then raise exception 'journals delete leaked'; end if;
  begin
    insert into public.journals (body,user_id) values ('private','22222222-2222-4222-8222-222222222222');
    raise exception 'journals spoofed insert allowed';
  exception when insufficient_privilege then null; end;
  insert into public.journals (body) values ('private');
  update public.journals set body='mine' where user_id='11111111-1111-4111-8111-111111111111';
  if not found then raise exception 'journals owner update denied'; end if;
  begin
    update public.journals set user_id='22222222-2222-4222-8222-222222222222' where user_id='11111111-1111-4111-8111-111111111111';
    raise exception 'journals ownership transfer allowed';
  exception when insufficient_privilege then null; end;
  delete from public.journals where body='mine';
  if not found then raise exception 'journals owner delete denied'; end if;
  if exists (select from public.reminders) then raise exception 'reminders read leaked'; end if;
  update public.reminders set title='changed' where user_id='22222222-2222-4222-8222-222222222222';
  if found then raise exception 'reminders update leaked'; end if;
  delete from public.reminders where user_id='22222222-2222-4222-8222-222222222222';
  if found then raise exception 'reminders delete leaked'; end if;
  begin
    insert into public.reminders (title,due_at,user_id) values ('private',now(),'22222222-2222-4222-8222-222222222222');
    raise exception 'reminders spoofed insert allowed';
  exception when insufficient_privilege then null; end;
  insert into public.reminders (title,due_at) values ('private',now());
  update public.reminders set title='mine' where user_id='11111111-1111-4111-8111-111111111111';
  if not found then raise exception 'reminders owner update denied'; end if;
  begin
    update public.reminders set user_id='22222222-2222-4222-8222-222222222222' where user_id='11111111-1111-4111-8111-111111111111';
    raise exception 'reminders ownership transfer allowed';
  exception when insufficient_privilege then null; end;
  delete from public.reminders where title='mine';
  if not found then raise exception 'reminders owner delete denied'; end if;
end $$;
set local request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
do $$ begin
  if (select count(*) from public.children where display_name='private') <> 1 then raise exception 'children B row missing'; end if;
  if (select count(*) from public.journals where body='private') <> 1 then raise exception 'journals B row missing'; end if;
  if (select count(*) from public.reminders where title='private') <> 1 then raise exception 'reminders B row missing'; end if;
end $$;
reset role;
-- pgTAP
create extension if not exists pgtap with schema extensions; set local search_path = public, extensions; select plan(1);
select pass('A cannot read or modify B records; owner CRUD works');
select * from finish();
rollback;

