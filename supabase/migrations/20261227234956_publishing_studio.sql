-- Additive private publishing tables; no modifications to existing Study rows,
-- storage, functions or policies. Apply only after approval.
create table public.publishing_manuscripts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  version integer not null default 1 check(version >= 1),
  document jsonb not null check(jsonb_typeof(document)='object' and octet_length(document::text)<=14000000
    and length(btrim(coalesce(document->>'title',''))) between 1 and 300
    and coalesce(document->>'status','') in ('planned','researching','drafting','review','ready','published')
    and jsonb_typeof(document->'content'->'sections')='array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id,user_id)
);
create index publishing_manuscripts_owner on public.publishing_manuscripts(user_id,updated_at desc);
alter table public.publishing_manuscripts enable row level security;
revoke all on public.publishing_manuscripts from public,anon,authenticated;
grant select,insert,update on public.publishing_manuscripts to authenticated;
create policy publishing_manuscripts_read on public.publishing_manuscripts for select to authenticated using (user_id=(select auth.uid()));
create policy publishing_manuscripts_insert on public.publishing_manuscripts for insert to authenticated with check (user_id=(select auth.uid()));
create policy publishing_manuscripts_update on public.publishing_manuscripts for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));

create table public.publishing_revisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  manuscript_id uuid not null,
  version integer not null check(version>=1),
  kind text not null check(kind in ('revision','publication')),
  label text not null check(length(btrim(label)) between 1 and 200),
  snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=14000000),
  artifact_path text unique,
  created_at timestamptz not null default now(),
  foreign key (manuscript_id,user_id) references public.publishing_manuscripts(id,user_id) on delete cascade,
  check((kind='revision' and artifact_path is null) or (kind='publication' and artifact_path is not null and artifact_path=user_id::text||'/'||id::text||'.zip'))
);
create index publishing_revisions_owner on public.publishing_revisions(user_id,manuscript_id,created_at desc);
alter table public.publishing_revisions enable row level security;
revoke all on public.publishing_revisions from public,anon,authenticated;
grant select,insert on public.publishing_revisions to authenticated;
create policy publishing_revisions_read on public.publishing_revisions for select to authenticated using (user_id=(select auth.uid()));
create policy publishing_revisions_insert on public.publishing_revisions for insert to authenticated with check (user_id=(select auth.uid()));

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('publishing-artifacts','publishing-artifacts',false,52428800,array['application/zip']);
create policy publishing_artifacts_read on storage.objects for select to authenticated
  using (bucket_id='publishing-artifacts' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy publishing_artifacts_insert on storage.objects for insert to authenticated
  with check (bucket_id='publishing-artifacts' and (storage.foldername(name))[1]=(select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.zip$');
-- Allow cleanup of an upload only until an immutable revision refers to it.
create policy publishing_artifacts_cleanup on storage.objects for delete to authenticated
  using (bucket_id='publishing-artifacts' and (storage.foldername(name))[1]=(select auth.uid())::text
    and not exists (select 1 from public.publishing_revisions r where r.artifact_path=storage.objects.name and r.user_id=(select auth.uid())));
