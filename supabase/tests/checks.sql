-- Security checks for supabase/*.sql. Each block raises an exception if a rule is broken.
-- Run after stub_supabase.sql and the scripts:  psql -v ON_ERROR_STOP=1 -f checks.sql

-- Runs `sql` as `role` (and as user `sub`), and fails unless it raises `expected`.
\o /dev/null

create function pg_temp.expect_error(role text, sub text, sql text, expected text)
returns void language plpgsql as $$
begin
  execute format('set local role %I', role);
  perform set_config('request.jwt.claim.sub', coalesce(sub, ''), true);
  begin
    execute sql;
  exception when others then
    reset role;
    if sqlerrm not like '%' || expected || '%' then
      raise exception 'expected "%" for %, got "%"', expected, sql, sqlerrm;
    end if;
    return;
  end;
  reset role;
  raise exception 'expected "%" but this worked: % (as %)', expected, sql, role;
end $$;

create function pg_temp.count_as(role text, sub text, sql text) returns bigint
language plpgsql as $$
declare n bigint;
begin
  execute format('set local role %I', role);
  perform set_config('request.jwt.claim.sub', coalesce(sub, ''), true);
  execute sql into n;
  reset role;
  return n;
end $$;

begin;

-- history: users see, add and delete only their own rows; nobody can edit rows.
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
insert into public.history (kind, file_name, result) values ('analysis', 'a.pdf', '{"ats_score": 70}');
insert into public.history (kind, file_name, result) values ('interview', 'a.pdf', '{}');
insert into public.history (kind, file_name, result) values ('cover_letter', 'a.pdf', '{}');
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
insert into public.history (kind, file_name, result) values ('roadmap', 'b.pdf', '{}');
reset role;

do $$ begin
  if pg_temp.count_as('authenticated', '22222222-2222-2222-2222-222222222222',
                      'select count(*) from public.history') <> 1 then
    raise exception 'user B can see rows that are not theirs';
  end if;
end $$;

select pg_temp.expect_error('authenticated', '22222222-2222-2222-2222-222222222222',
  $q$insert into public.history (user_id, kind, file_name, result)
     values ('11111111-1111-1111-1111-111111111111', 'analysis', 'x.pdf', '{}')$q$,
  'row-level security');
select pg_temp.expect_error('authenticated', '11111111-1111-1111-1111-111111111111',
  $q$insert into public.history (kind, file_name, result) values ('other', 'x.pdf', '{}')$q$,
  'history_kind_check');
select pg_temp.expect_error('authenticated', '11111111-1111-1111-1111-111111111111',
  $q$insert into public.history (kind, file_name, result)
     values ('analysis', 'x.pdf', jsonb_build_object('pad', repeat('x', 300000)))$q$,
  'history_result_size_check');
select pg_temp.expect_error('authenticated', '11111111-1111-1111-1111-111111111111',
  $q$update public.history set file_name = 'changed'$q$, 'permission denied');
select pg_temp.expect_error('anon', null,
  $q$select count(*) from public.history$q$, 'permission denied');
select pg_temp.expect_error('service_role', null,
  $q$delete from public.history$q$, 'permission denied');

do $$ begin
  -- B deletes "everything" but only their own row goes; A's three rows stay.
  perform pg_temp.count_as('authenticated', '22222222-2222-2222-2222-222222222222',
    'with d as (delete from public.history returning 1) select count(*) from d');
  if (select count(*) from public.history) <> 3 then
    raise exception 'a user deleted rows that are not theirs';
  end if;
  -- The service role (admin dashboard) can read every row.
  if pg_temp.count_as('service_role', null, 'select count(*) from public.history') <> 3 then
    raise exception 'service role cannot read history';
  end if;
  -- Deleting an account deletes its history.
  delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
  if (select count(*) from public.history) <> 0 then
    raise exception 'history survived account deletion';
  end if;
end $$;

-- ai_usage: only the service role, and the limit can't be exceeded.
select pg_temp.expect_error('anon', null,
  $q$select public.use_ai_credit('ip:x', 1000)$q$, 'permission denied');
select pg_temp.expect_error('authenticated', '22222222-2222-2222-2222-222222222222',
  $q$select public.refund_ai_credit('ip:x')$q$, 'permission denied');
select pg_temp.expect_error('authenticated', '22222222-2222-2222-2222-222222222222',
  $q$update public.ai_usage set count = 0$q$, 'permission denied');

do $$ begin
  if pg_temp.count_as('service_role', null,
       $q$select count(c) from (select public.use_ai_credit('ip:burst', 5) as c
          from generate_series(1, 10)) s$q$) <> 5 then
    raise exception 'use_ai_credit allowed more than the limit';
  end if;
  if pg_temp.count_as('service_role', null,
       $q$select coalesce(public.use_ai_credit('ip:burst', 5), -1)$q$) <> -1 then
    raise exception 'use_ai_credit did not refuse at the limit';
  end if;
end $$;

-- app_settings: only the service role.
select pg_temp.expect_error('anon', null,
  $q$select * from public.app_settings$q$, 'permission denied');
select pg_temp.expect_error('authenticated', '22222222-2222-2222-2222-222222222222',
  $q$insert into public.app_settings (key, value) values ('model_order', '{}')$q$,
  'permission denied');

-- feedback: only the service role can add or read it; the shape and the one-rating-a-day
-- rule hold even for the service role.
select pg_temp.expect_error('anon', null,
  $q$select count(*) from public.feedback$q$, 'permission denied');
select pg_temp.expect_error('authenticated', '22222222-2222-2222-2222-222222222222',
  $q$select count(*) from public.feedback$q$, 'permission denied');
select pg_temp.expect_error('anon', null,
  $q$insert into public.feedback (kind, rating, platform, person_key)
     values ('rating', 5, 'web', 'ip:x')$q$, 'permission denied');
select pg_temp.expect_error('authenticated', '22222222-2222-2222-2222-222222222222',
  $q$insert into public.feedback (kind, rating, platform, person_key, user_id)
     values ('rating', 5, 'web', 'user:22222222-2222-2222-2222-222222222222',
             '22222222-2222-2222-2222-222222222222')$q$, 'permission denied');

do $$ begin
  if pg_temp.count_as('service_role', null,
       $q$with i as (insert into public.feedback (kind, rating, comment, platform, person_key, user_id)
          values ('rating', 4, 'Nice', 'android', 'user:22222222-2222-2222-2222-222222222222',
                  '22222222-2222-2222-2222-222222222222') returning 1) select count(*) from i$q$) <> 1 then
    raise exception 'service role cannot add a rating';
  end if;
  if pg_temp.count_as('service_role', null,
       $q$with i as (insert into public.feedback (kind, tool, helpful, platform, person_key)
          values ('helpful', 'analysis', true, 'web', 'ip:guest'),
                 ('helpful', 'analysis', false, 'web', 'ip:guest') returning 1)
          select count(*) from i$q$) <> 2 then
    raise exception 'service role cannot add votes';
  end if;
end $$;

select pg_temp.expect_error('service_role', null,
  $q$insert into public.feedback (kind, rating, platform, person_key, user_id)
     values ('rating', 5, 'web', 'user:22222222-2222-2222-2222-222222222222',
             '22222222-2222-2222-2222-222222222222')$q$, 'feedback_one_rating_a_day');
select pg_temp.expect_error('service_role', null,
  $q$insert into public.feedback (kind, rating, platform, person_key)
     values ('rating', 6, 'web', 'ip:a')$q$, 'feedback_shape_check');
select pg_temp.expect_error('service_role', null,
  $q$insert into public.feedback (kind, rating, tool, platform, person_key)
     values ('rating', 5, 'analysis', 'web', 'ip:b')$q$, 'feedback_shape_check');
select pg_temp.expect_error('service_role', null,
  $q$insert into public.feedback (kind, tool, helpful, comment, platform, person_key)
     values ('helpful', 'analysis', true, 'resume text', 'web', 'ip:c')$q$,
  'feedback_shape_check');
select pg_temp.expect_error('service_role', null,
  $q$insert into public.feedback (kind, tool, helpful, platform, person_key)
     values ('helpful', 'other', true, 'web', 'ip:c')$q$, 'feedback_shape_check');
select pg_temp.expect_error('service_role', null,
  $q$insert into public.feedback (kind, rating, comment, platform, person_key)
     values ('rating', 5, repeat('x', 501), 'web', 'ip:d')$q$, 'feedback_comment_check');
select pg_temp.expect_error('service_role', null,
  $q$insert into public.feedback (kind, rating, platform, person_key)
     values ('rating', 5, 'ios', 'ip:e')$q$, 'feedback_platform_check');

do $$ begin
  -- Deleting an account deletes its feedback; guests' votes stay.
  delete from auth.users where id = '22222222-2222-2222-2222-222222222222';
  if (select count(*) from public.feedback where person_key like 'user:%') <> 0 then
    raise exception 'feedback survived account deletion';
  end if;
  if (select count(*) from public.feedback) <> 2 then
    raise exception 'guest votes were lost';
  end if;
end $$;

-- keep_alive: anyone can call it, and it only returns the time.
do $$ begin
  if pg_temp.count_as('anon', null,
       'select count(*) from (select public.keep_alive()) t') <> 1 then
    raise exception 'anon cannot call keep_alive()';
  end if;
  if (select provolatile from pg_proc where proname = 'keep_alive') <> 's'
     or (select prosecdef from pg_proc where proname = 'keep_alive') then
    raise exception 'keep_alive() must be stable and security invoker';
  end if;
end $$;

rollback;

\o
\echo 'All database security checks passed.'
