-- =============================================================================
-- ScholarX PostgreSQL Database Schema (Supabase)
-- Tagline: Study smarter. Stay consistent. Move forward.
-- Run this migration in your Supabase SQL Editor or via `supabase db push`.
-- =============================================================================

create extension if not exists "pgcrypto";

-- Helper trigger for automatic updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. profiles
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  avatar_url text,
  education_board text not null default 'CBSE'
    check (education_board in ('CBSE', 'ICSE', 'State Board', 'IB', 'Other')),
  class_level text not null default 'Class 12'
    check (class_level in ('Class 11', 'Class 12', 'Dropper', 'Other')),
  exam_goal text not null default 'JEE Main & Advanced'
    check (exam_goal in ('Boards Only', 'JEE Main & Advanced', 'NEET UG', 'CUET', 'Boards + JEE', 'Boards + NEET', 'Other')),
  daily_available_minutes integer not null default 240
    check (daily_available_minutes between 30 and 960),
  preferred_study_window text not null default '06:00-09:00, 17:00-21:00',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. user_preferences
-- -----------------------------------------------------------------------------
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'system'
    check (theme in ('system', 'light', 'dark')),
  backlog_recovery_paused boolean not null default false,
  backlog_daily_cap_minutes integer not null default 120
    check (backlog_daily_cap_minutes between 30 and 480),
  default_focus_minutes integer not null default 45
    check (default_focus_minutes between 10 and 180),
  weekly_target_days integer not null default 5
    check (weekly_target_days between 1 and 7),
  notify_task_reminders boolean not null default true,
  notify_revision_due boolean not null default true,
  notify_weekly_summary boolean not null default true,
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_user_preferences_updated_at on public.user_preferences;
create trigger trg_user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. subjects
-- -----------------------------------------------------------------------------
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  code text not null default '',
  color text not null default '#4a7be0',
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_subjects_user_id on public.subjects(user_id);

drop trigger if exists trg_subjects_updated_at on public.subjects;
create trigger trg_subjects_updated_at
  before update on public.subjects
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. chapters
-- -----------------------------------------------------------------------------
create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 140),
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high')),
  exam_weightage text not null default 'medium'
    check (exam_weightage in ('low', 'medium', 'high')),
  status text not null default 'not_started'
    check (status in ('not_started', 'learning', 'practice_pending', 'revision_due', 'completed')),
  lecture_progress integer not null default 0 check (lecture_progress between 0 and 100),
  notes_progress integer not null default 0 check (notes_progress between 0 and 100),
  practice_progress integer not null default 0 check (practice_progress between 0 and 100),
  revision_progress integer not null default 0 check (revision_progress between 0 and 100),
  prerequisite_chapter_ids uuid[] not null default '{}',
  estimated_hours numeric(5,2) not null default 4 check (estimated_hours between 0.5 and 100),
  notes text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_chapters_user_id on public.chapters(user_id);
create index if not exists idx_chapters_subject_id on public.chapters(subject_id);

drop trigger if exists trg_chapters_updated_at on public.chapters;
create trigger trg_chapters_updated_at
  before update on public.chapters
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. topics
-- -----------------------------------------------------------------------------
create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 160),
  completed boolean not null default false,
  confidence text not null default 'needs_study'
    check (confidence in ('needs_study', 'needs_practice', 'understood')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_topics_user_id on public.topics(user_id);
create index if not exists idx_topics_chapter_id on public.topics(chapter_id);

drop trigger if exists trg_topics_updated_at on public.topics;
create trigger trg_topics_updated_at
  before update on public.topics
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. study_tasks
-- -----------------------------------------------------------------------------
create table if not exists public.study_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  chapter_id uuid references public.chapters(id) on delete set null,
  parent_task_id uuid references public.study_tasks(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 180),
  task_type text not null default 'study'
    check (task_type in ('lecture', 'notes', 'practice', 'revision', 'study', 'mock_test')),
  duration_minutes integer not null default 45 check (duration_minutes between 10 and 480),
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high')),
  scheduled_date date not null default current_date,
  original_date date not null default current_date,
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'completed', 'missed', 'rescheduled')),
  notes text not null default '',
  in_backlog boolean not null default false,
  backlog_recovered boolean not null default false,
  reschedule_count integer not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_study_tasks_user_date on public.study_tasks(user_id, scheduled_date);
create index if not exists idx_study_tasks_user_status on public.study_tasks(user_id, status);
create index if not exists idx_study_tasks_backlog on public.study_tasks(user_id, in_backlog);

drop trigger if exists trg_study_tasks_updated_at on public.study_tasks;
create trigger trg_study_tasks_updated_at
  before update on public.study_tasks
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. focus_sessions
-- -----------------------------------------------------------------------------
create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  chapter_id uuid references public.chapters(id) on delete set null,
  task_id uuid references public.study_tasks(id) on delete set null,
  mode text not null default 'countdown' check (mode in ('countdown', 'stopwatch')),
  planned_minutes integer not null default 45 check (planned_minutes between 0 and 480),
  actual_seconds integer not null default 0 check (actual_seconds >= 0),
  started_at timestamptz not null default timezone('utc', now()),
  ended_at timestamptz,
  status text not null default 'running'
    check (status in ('running', 'paused', 'completed', 'cancelled')),
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_focus_sessions_user_started on public.focus_sessions(user_id, started_at desc);

-- -----------------------------------------------------------------------------
-- 8. revision_tasks
-- -----------------------------------------------------------------------------
create table if not exists public.revision_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  due_date date not null default current_date,
  interval_days integer not null default 7 check (interval_days between 1 and 365),
  revision_round integer not null default 1 check (revision_round >= 1),
  status text not null default 'upcoming'
    check (status in ('upcoming', 'completed', 'missed', 'rescheduled')),
  confidence text not null default 'pending'
    check (confidence in ('pending', 'understood', 'needs_practice')),
  notes text not null default '',
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_revision_tasks_user_due on public.revision_tasks(user_id, due_date);

drop trigger if exists trg_revision_tasks_updated_at on public.revision_tasks;
create trigger trg_revision_tasks_updated_at
  before update on public.revision_tasks
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 9. study_activity (daily aggregated log for fast consistency calendar)
-- -----------------------------------------------------------------------------
create table if not exists public.study_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_date date not null,
  focused_seconds integer not null default 0 check (focused_seconds >= 0),
  tasks_completed integer not null default 0 check (tasks_completed >= 0),
  sessions_completed integer not null default 0 check (sessions_completed >= 0),
  revisions_completed integer not null default 0 check (revisions_completed >= 0),
  backlog_recovered integer not null default 0 check (backlog_recovered >= 0),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, activity_date)
);

create index if not exists idx_study_activity_user_date on public.study_activity(user_id, activity_date desc);

-- -----------------------------------------------------------------------------
-- 10. test_results
-- -----------------------------------------------------------------------------
create table if not exists public.test_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 140),
  test_date date not null default current_date,
  score numeric(7,2) not null check (score >= 0),
  max_score numeric(7,2) not null check (max_score > 0),
  correct_count integer not null default 0 check (correct_count >= 0),
  incorrect_count integer not null default 0 check (incorrect_count >= 0),
  unattempted_count integer not null default 0 check (unattempted_count >= 0),
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  constraint score_within_max check (score <= max_score)
);

create index if not exists idx_test_results_user_date on public.test_results(user_id, test_date desc);

-- =============================================================================
-- Auto-provision profile & preferences on new user signup
-- =============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    coalesce(new.email, '')
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================================
-- Account deletion RPC (allows a signed-in user to delete only their own data)
-- =============================================================================
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;

-- =============================================================================
-- Row Level Security (RLS) — Strict user isolation across all 10 tables
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.subjects enable row level security;
alter table public.chapters enable row level security;
alter table public.topics enable row level security;
alter table public.study_tasks enable row level security;
alter table public.focus_sessions enable row level security;
alter table public.revision_tasks enable row level security;
alter table public.study_activity enable row level security;
alter table public.test_results enable row level security;

-- profiles policies
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_delete_own" on public.profiles for delete using (auth.uid() = id);

-- user_preferences policies
create policy "prefs_all_own" on public.user_preferences
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- subjects policies
create policy "subjects_all_own" on public.subjects
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- chapters policies
create policy "chapters_all_own" on public.chapters
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- topics policies
create policy "topics_all_own" on public.topics
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- study_tasks policies
create policy "study_tasks_all_own" on public.study_tasks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- focus_sessions policies
create policy "focus_sessions_all_own" on public.focus_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- revision_tasks policies
create policy "revision_tasks_all_own" on public.revision_tasks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- study_activity policies
create policy "study_activity_all_own" on public.study_activity
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- test_results policies
create policy "test_results_all_own" on public.test_results
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
