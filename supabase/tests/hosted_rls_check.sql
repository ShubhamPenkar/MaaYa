-- Execute this single statement as a database administrator. The success exception
-- is intentional. All exits roll back this statement, including fixture creation.
do $check$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  tbl text;
  n integer;
  checks integer := 0;
  operation text;
begin
  insert into auth.users (id) values (a), (b);
  foreach tbl in array array['children','journals','reminders','profiles','mood_entries'] loop
    set local role authenticated;
    perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text,true);
    if auth.uid() is distinct from b then raise exception 'B identity failed'; end if;
    -- Seed a valid owner row. For profiles a unique user_id is required.
    case tbl
      when 'children' then insert into public.children(user_id,display_name) values(b,'Fictional Robin');
      when 'journals' then insert into public.journals(user_id,body) values(b,'fixture');
      when 'reminders' then insert into public.reminders(user_id,title,due_at) values(b,'fixture',now());
      when 'mood_entries' then insert into public.mood_entries(user_id,mood) values(b,3);
      when 'profiles' then insert into public.profiles(user_id,display_name) values(b,'Fixture') on conflict (user_id) do update set display_name=excluded.display_name;
    end case;
    execute format('select count(*) from public.%I where user_id=$1',tbl) into n using b;
    if n<>1 then raise exception '% missing positive control',tbl; end if;
    perform set_config('request.jwt.claims',json_build_object('sub',a,'role','authenticated')::text,true);
    if auth.uid() is distinct from a then raise exception 'A identity failed'; end if;
    for actor in 1..2 loop
      if actor=2 then
        reset role;
        set local role anon;
        perform set_config('request.jwt.claims','{"role":"anon"}',true);
        if auth.uid() is not null then raise exception 'anon identity failed'; end if;
      end if;
      foreach operation in array array['select','update','delete','insert'] loop
        begin
          case operation
            when 'select' then execute format('select count(*) from public.%I where user_id=$1',tbl) into n using b;
            when 'update' then execute format('update public.%I set id=id where user_id=$1',tbl) using b; get diagnostics n=row_count;
            when 'delete' then execute format('delete from public.%I where user_id=$1',tbl) using b; get diagnostics n=row_count;
            when 'insert' then
              case tbl
                when 'children' then insert into public.children(user_id,display_name) values(b,'Fictional Robin');
                when 'journals' then insert into public.journals(user_id,body) values(b,'fixture');
                when 'reminders' then insert into public.reminders(user_id,title,due_at) values(b,'fixture',now());
                when 'mood_entries' then insert into public.mood_entries(user_id,mood,entry_date) values(b,2,current_date-3);
                when 'profiles' then insert into public.profiles(user_id) values(b);
              end case;
              n:=1;
          end case;
          if n<>0 then raise exception '% % leaked for %',tbl,operation,current_user; end if;
        exception when insufficient_privilege then null;
        end;
        checks:=checks+1;
      end loop;
    end loop;
    reset role;
  end loop;
  raise exception 'PASS %/40 denied operations (A and anon, five tables). Intentional rollback.', checks;
end
$check$;

