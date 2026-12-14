-- Account history for AI Resume Analyzer.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to run again: it only creates what is missing.

create table if not exists public.history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null,
  file_name text not null check (char_length(file_name) <= 300),
  result jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists history_user_created_idx
  on public.history (user_id, created_at desc);

-- The kinds of result the app saves. Re-created so that running this script again also
-- updates a table made by an older version of it.
alter table public.history drop constraint if exists history_kind_check;
alter table public.history add constraint history_kind_check
  check (kind in ('analysis', 'roadmap', 'interview', 'cover_letter'));

-- Caps each saved result, so nobody can fill the database by calling the API directly.
-- Real results are a few KB; 200 KB leaves plenty of room.
alter table public.history drop constraint if exists history_result_size_check;
alter table public.history add constraint history_result_size_check
  check (octet_length(result::text) <= 200000);

-- Newer Supabase projects do not grant table access to API roles automatically.
-- Logged-in users get exactly what the app needs; logged-out (anon) users get nothing.
grant select, insert, delete on public.history to authenticated;
-- The admin dashboard (backend, service role) only reads history. Deleting a user removes
-- their rows through "on delete cascade", which needs no extra grant.
grant select on public.history to service_role;

-- Row Level Security: each user can only see, add and delete their own rows.
alter table public.history enable row level security;

drop policy if exists "Users read own history" on public.history;
create policy "Users read own history" on public.history
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users add own history" on public.history;
create policy "Users add own history" on public.history
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete own history" on public.history;
create policy "Users delete own history" on public.history
  for delete to authenticated using ((select auth.uid()) = user_id);
