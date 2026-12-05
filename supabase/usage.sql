-- Daily AI request limits for AI Resume Analyzer.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to run again. Only the backend (service role) can use any of this.

create table if not exists public.ai_usage (
  key text not null,  -- 'user:<id>' for logged-in users, 'ip:<keyed hash>' for guests
  day date not null default (now() at time zone 'utc')::date,
  count integer not null default 0,
  primary key (key, day)
);

-- No policies: logged-in and logged-out visitors can't read or change usage.
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;
grant select, insert, update, delete on public.ai_usage to service_role;

-- Counts one AI request for p_key today. Returns the new count, or null when the
-- person had already reached p_limit (nothing is counted then).
create or replace function public.use_ai_credit(p_key text, p_limit integer)
returns integer
language plpgsql
set search_path = public
as $$
declare
  new_count integer;
begin
  insert into ai_usage as u (key, day, count)
  values (p_key, (now() at time zone 'utc')::date, 1)
  on conflict (key, day) do update set count = u.count + 1
    where u.count < p_limit
  returning u.count into new_count;
  return new_count;
end;
$$;

-- Gives back one request when the AI call failed, so errors don't use up the limit.
create or replace function public.refund_ai_credit(p_key text)
returns void
language sql
set search_path = public
as $$
  update ai_usage set count = greatest(count - 1, 0)
  where key = p_key and day = (now() at time zone 'utc')::date;
$$;

revoke execute on function public.use_ai_credit(text, integer) from public, anon, authenticated;
revoke execute on function public.refund_ai_credit(text) from public, anon, authenticated;
grant execute on function public.use_ai_credit(text, integer) to service_role;
grant execute on function public.refund_ai_credit(text) to service_role;

-- Old days are not needed; running this script again also tidies them up.
delete from public.ai_usage where day < (now() at time zone 'utc')::date - 7;
