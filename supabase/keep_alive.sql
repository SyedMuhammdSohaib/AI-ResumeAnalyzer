-- Keeps the free Supabase project from being paused for inactivity (free projects pause
-- after 7 days without activity). .github/workflows/keep-alive.yml calls this function
-- every 3 days with the public anon key.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to run again.
--
-- It only returns the current time: it reads no table and changes nothing, so it is safe
-- for anyone to call.

create or replace function public.keep_alive()
returns timestamptz
language sql
stable
security invoker
set search_path = ''
as $$ select now() $$;

revoke all on function public.keep_alive() from public;
grant execute on function public.keep_alive() to anon, authenticated, service_role;
