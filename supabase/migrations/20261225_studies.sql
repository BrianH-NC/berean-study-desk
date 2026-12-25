-- Studies: Brian's long-form Bible study guides (character studies, topical workbooks).
-- A series belongs to a family (e.g. "The Heart of a King" holds the Judah and Israel series)
-- and carries its own generation standards. Each study is stored as structured content the app
-- reads in place, with up to two PDF editions in private storage (reading and booklet).
create table public.study_series (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  family text not null default '' check (length(family) <= 200),
  title text not null check (length(title) between 1 and 200),
  category text not null default 'Topical Studies' check (length(category) between 1 and 100),
  template text not null default 'workbook' check (template in ('character', 'workbook')),
  description text not null default '' check (length(description) <= 4000),
  standards text not null default '' check (length(standards) <= 40000),
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index study_series_user on public.study_series(user_id, category, family, position);
alter table public.study_series enable row level security;
revoke all on public.study_series from anon;
grant select, insert, update, delete on public.study_series to authenticated;
create policy study_series_owner on public.study_series for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- content: { "cover": {...}, "sections": [{ "id", "part", "number", "kicker", "title", "read",
--   "brief", "words", "status": "pending" | "done", "blocks": [...] }] }
-- responses: the reader's written answers, keyed by question or journal block id.
-- generating: { "plan": ts, "<section id>": ts } locks held while the generator works.
create table public.studies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  series_id uuid references public.study_series(id) on delete set null,
  number int check (number between 0 and 999),
  title text not null check (length(title) between 1 and 300),
  subtitle text not null default '' check (length(subtitle) <= 500),
  category text not null default 'Topical Studies' check (length(category) between 1 and 100),
  themes text[] not null default '{}' check (cardinality(themes) <= 20),
  passages text not null default '' check (length(passages) <= 1000),
  topic text not null default '' check (length(topic) <= 4000),
  source text not null default 'imported' check (source in ('imported', 'generated')),
  status text not null default 'ready' check (status in ('draft', 'generating', 'ready')),
  content jsonb not null default '{}'::jsonb check (jsonb_typeof(content) = 'object' and octet_length(content::text) <= 3000000),
  responses jsonb not null default '{}'::jsonb check (jsonb_typeof(responses) = 'object' and octet_length(responses::text) <= 500000),
  generating jsonb not null default '{}'::jsonb check (jsonb_typeof(generating) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index studies_user on public.studies(user_id, category);
create index studies_series on public.studies(series_id, number);
create index studies_themes on public.studies using gin(themes);
alter table public.studies enable row level security;
revoke all on public.studies from anon;
grant select, insert, update, delete on public.studies to authenticated;
create policy studies_owner on public.studies for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (series_id is null or exists (
    select 1 from public.study_series s where s.id = series_id and s.user_id = (select auth.uid()))));

-- Writes one generated section without touching the others, so sections can be drafted in parallel.
create or replace function public.study_set_section(p_study uuid, p_index int, p_section jsonb)
returns void language sql security invoker set search_path = public as $$
  update public.studies
     set content = jsonb_set(content, array['sections', p_index::text], p_section),
         generating = generating - (p_section->>'id'),
         updated_at = now()
   where id = p_study and user_id = (select auth.uid())
     and jsonb_typeof(content->'sections') = 'array'
     and p_index >= 0 and p_index < jsonb_array_length(content->'sections');
$$;
revoke all on function public.study_set_section(uuid, int, jsonb) from public, anon;
grant execute on function public.study_set_section(uuid, int, jsonb) to authenticated;

-- One reader answer at a time, so typing in two questions never overwrites the other.
create or replace function public.study_set_response(p_study uuid, p_key text, p_value text)
returns void language sql security invoker set search_path = public as $$
  update public.studies
     set responses = case when coalesce(p_value, '') = '' then responses - p_key
                          else jsonb_set(responses, array[p_key], to_jsonb(left(p_value, 20000))) end
   where id = p_study and user_id = (select auth.uid()) and length(p_key) between 1 and 100;
$$;
revoke all on function public.study_set_response(uuid, text, text) from public, anon;
grant execute on function public.study_set_response(uuid, text, text) to authenticated;

create table public.study_files (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.studies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  edition text not null check (edition in ('reading', 'booklet')),
  path text not null unique,
  filename text not null check (length(filename) between 1 and 500),
  bytes bigint not null check (bytes between 1 and 52428800),
  origin text not null default 'uploaded' check (origin in ('uploaded', 'built')),
  created_at timestamptz not null default now(),
  check (path = user_id::text || '/' || id::text || '.pdf')
);
create index study_files_study on public.study_files(study_id, edition);
create index study_files_user on public.study_files(user_id);
alter table public.study_files enable row level security;
revoke all on public.study_files from anon, authenticated;
grant select, insert, delete on public.study_files to authenticated;
create policy study_files_owner on public.study_files for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.studies s where s.id = study_id and s.user_id = (select auth.uid())));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('study-files', 'study-files', false, 52428800, array['application/pdf']);
create policy study_file_download on storage.objects for select to authenticated
  using (bucket_id = 'study-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy study_file_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'study-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy study_file_delete on storage.objects for delete to authenticated
  using (bucket_id = 'study-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
