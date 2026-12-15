-- In-app feedback for AI Resume Analyzer: app ratings (1-5 stars and an optional comment)
-- and "Was this helpful?" votes on results.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to run again.
--
-- Only the backend (service role) can add or read feedback. The website and app send it
-- through the backend, which checks the login itself, so nobody can post as someone else
-- and nobody can read anyone's feedback except the admin dashboard.

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  day date not null default (now() at time zone 'utc')::date,
  kind text not null,             -- 'rating' or 'helpful'
  rating smallint,                -- 1-5, ratings only
  comment text,                   -- optional, ratings only
  tool text,                      -- which tool's result, votes only
  helpful boolean,                -- thumbs up (true) or down (false), votes only
  platform text not null,         -- 'web' or 'android'
  -- The account, if logged in. Deleting the account deletes its feedback.
  user_id uuid references auth.users (id) on delete cascade,
  -- Who it is, for the daily limits: 'user:<id>', or 'ip:<keyed hash>' for guests (never
  -- the IP address itself).
  person_key text not null
);

-- Rules, re-created so that running this script again also updates them.
alter table public.feedback drop constraint if exists feedback_kind_check;
alter table public.feedback add constraint feedback_kind_check
  check (kind in ('rating', 'helpful'));

alter table public.feedback drop constraint if exists feedback_platform_check;
alter table public.feedback add constraint feedback_platform_check
  check (platform in ('web', 'android'));

-- A rating has stars (and maybe a comment) and nothing else; a vote has a tool and a
-- thumb and nothing else. Results and resume text have no column at all.
alter table public.feedback drop constraint if exists feedback_shape_check;
alter table public.feedback add constraint feedback_shape_check check (
  (kind = 'rating' and rating between 1 and 5 and tool is null and helpful is null)
  or (
    kind = 'helpful'
    and helpful is not null
    and tool in ('analysis', 'cover_letter', 'interview', 'roadmap', 'bullet_rewriter',
                 'auto_improve')
    and rating is null
    and comment is null
  )
);

alter table public.feedback drop constraint if exists feedback_comment_check;
alter table public.feedback add constraint feedback_comment_check
  check (comment is null or char_length(comment) <= 500);

alter table public.feedback drop constraint if exists feedback_person_key_check;
alter table public.feedback add constraint feedback_person_key_check
  check (char_length(person_key) <= 80);

-- One app rating per person per day (UTC).
create unique index if not exists feedback_one_rating_a_day
  on public.feedback (person_key, day) where kind = 'rating';
-- For counting today's votes per person.
create index if not exists feedback_person_day on public.feedback (person_key, day);

-- No policies: logged-in and logged-out visitors can't read or add feedback directly.
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
grant select, insert, delete on public.feedback to service_role;
