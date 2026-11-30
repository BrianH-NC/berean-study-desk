-- Podcasts library: teaching podcasts imported from Two Journeys (Andy Davis and Wes Treadway).
create table if not exists public.podcasts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null default 'twojourneys',
  source_id bigint,
  source_url text,
  show_name text not null default 'Two Journeys Bible Study Podcast',
  series text not null default '',
  series_slug text not null default '',
  episode_number integer,
  episode_part integer,
  title text not null default '',
  hosts text[] not null default '{}',
  published_on date,
  audio_url text,
  site_description text not null default '',
  description text not null default '',
  primary_text text not null default '',
  primary_ref jsonb,
  site_scripture text[] not null default '{}',
  site_topics text[] not null default '{}',
  transcript_text text not null default '',
  transcript_turns jsonb not null default '[]'::jsonb,
  detected_refs jsonb not null default '[]'::jsonb,
  outline jsonb,
  study_questions_url text,
  tags text[] not null default '{}',
  notes text not null default '',
  favorite boolean not null default false,
  autofilled_at timestamptz,
  imported_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, source, source_id)
);
create index if not exists podcasts_user_series_idx on public.podcasts (user_id, series_slug, published_on);
alter table public.podcasts enable row level security;
drop policy if exists podcasts_owner on public.podcasts;
create policy podcasts_owner on public.podcasts for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Short-lived tokens that let a bulk import run on a user's behalf without a browser session.
create table if not exists public.podcast_import_tokens (
  token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null
);
alter table public.podcast_import_tokens enable row level security;
