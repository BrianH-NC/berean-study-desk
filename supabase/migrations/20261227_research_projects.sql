-- Additive only: existing books, notes, sessions, studies and other source
-- records are neither altered nor copied. Cascades remove project data only.
create table public.research_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title text not null check (length(btrim(title)) between 1 and 200),
  objective text not null default '' check (length(objective) <= 12000),
  category text not null default '' check (length(category) <= 100),
  tags text[] not null default '{}' check (cardinality(tags) <= 30),
  status text not null default 'active' check (status in ('planned','active','paused','completed')),
  archived_at timestamptz,
  pinned boolean not null default false,
  next_step text not null default '' check (length(next_step) <= 1000),
  last_opened_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id,user_id)
);
create index research_projects_owner_recent on public.research_projects (user_id, archived_at, updated_at desc);

create table public.research_project_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  project_id uuid not null,
  kind text not null check (kind in ('passage','note','book','session','study','sermon','podcast','check','annotation','topic')),
  resource_key text not null check (length(btrim(resource_key)) between 1 and 250),
  source_status text not null default 'reference' check (source_status in ('to_consult','consulted','reference')),
  citation text not null default '' check (length(citation) <= 2000),
  relevance text not null default '' check (length(relevance) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (project_id,user_id) references public.research_projects(id,user_id) on delete cascade,
  unique (project_id,kind,resource_key),
  unique (id,project_id,user_id)
);
create index research_project_items_owner on public.research_project_items(user_id,project_id);
create index research_project_items_reverse on public.research_project_items(user_id,kind,resource_key);

create table public.research_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  project_id uuid not null,
  kind text not null default 'question' check (kind in ('question','milestone')),
  title text not null check (length(btrim(title)) between 1 and 500),
  status text not null default 'open' check (status in ('open','investigating','resolved')),
  conclusion text not null default '' check (length(conclusion) <= 16000),
  followup text not null default '' check (length(followup) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (project_id,user_id) references public.research_projects(id,user_id) on delete cascade,
  unique (id,project_id,user_id)
);
create index research_questions_owner on public.research_questions(user_id,project_id);

create table public.research_question_evidence (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  project_id uuid not null,
  question_id uuid not null,
  item_id uuid not null,
  note text not null default '' check (length(note) <= 4000),
  created_at timestamptz not null default now(),
  foreign key (question_id,project_id,user_id) references public.research_questions(id,project_id,user_id) on delete cascade,
  foreign key (item_id,project_id,user_id) references public.research_project_items(id,project_id,user_id) on delete cascade,
  unique (question_id,item_id)
);
create index research_question_evidence_owner on public.research_question_evidence(user_id,project_id);
create index research_question_evidence_item on public.research_question_evidence(item_id,project_id,user_id);

-- These are new private tables. No existing policies or permissions are changed.
do $$
declare t text;
begin
  foreach t in array array['research_projects','research_project_items','research_questions','research_question_evidence'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select,insert,update,delete on public.%I to authenticated',t);
    execute format('create policy owner_select on public.%I for select to authenticated using ((select auth.uid())=user_id)',t);
    execute format('create policy owner_insert on public.%I for insert to authenticated with check ((select auth.uid())=user_id)',t);
    execute format('create policy owner_update on public.%I for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id)',t);
    execute format('create policy owner_delete on public.%I for delete to authenticated using ((select auth.uid())=user_id)',t);
  end loop;
end $$;

-- Validate a link at creation using the caller's access to the source record.
-- No definer privilege, no dynamic SQL or arbitrary URLs. Missing/deleted sources
-- are intentionally not foreign-key targets: a link remains recoverable.
create function public.validate_research_project_item() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare source_id uuid; ok boolean := false;
begin
  if new.user_id is distinct from (select auth.uid()) then
    raise exception 'Research project owner mismatch' using errcode='42501';
  end if;
  if not exists(select 1 from public.research_projects p where p.id=new.project_id and p.user_id=new.user_id and p.archived_at is null) then
    raise exception 'Research project is unavailable or archived' using errcode='42501';
  end if;
  if new.kind = 'passage' then
    if new.resource_key !~ '^([1-3] )?[A-Za-z][A-Za-z ]* [1-9][0-9]{0,2}(:[1-9][0-9]{0,2}(-[1-9][0-9]{0,2})?)?$' then
      raise exception 'Invalid Scripture locator' using errcode='22023';
    end if;
    return new;
  end if;
  begin source_id := new.resource_key::uuid;
  exception when invalid_text_representation then
    raise exception 'Invalid resource identifier' using errcode='22023';
  end;
  new.resource_key := source_id::text;
  case new.kind
    when 'note' then select exists(select 1 from public.entries where id=source_id and user_id=new.user_id and deleted_at is null) into ok;
    when 'book' then select exists(select 1 from public.books where id=source_id and user_id=new.user_id) into ok;
    when 'session' then select exists(select 1 from public.study_sessions where id=source_id and user_id=new.user_id) into ok;
    when 'study' then select exists(select 1 from public.studies where id=source_id and user_id=new.user_id) into ok;
    when 'sermon' then select exists(select 1 from public.sermons where id=source_id and user_id=new.user_id) into ok;
    when 'podcast' then select exists(select 1 from public.podcasts where id=source_id and user_id=new.user_id) into ok;
    when 'annotation' then select exists(select 1 from public.book_annotations a join public.book_files f on f.id=a.file_id where a.id=source_id and a.user_id=new.user_id and f.user_id=new.user_id) into ok;
    when 'topic' then select exists(select 1 from public.topics where id=source_id and user_id=new.user_id) into ok;
    -- Doctrine reports are intentionally shared by the existing app, but a
    -- user's hidden reports are not eligible for a new private project link.
    when 'check' then select exists(select 1 from public.theology_checks c where c.id=source_id and not exists(select 1 from public.hidden_doctrine_checks h where h.check_id=c.id and h.user_id=new.user_id)) into ok;
    else ok := false;
  end case;
  if not ok then raise exception 'Source is unavailable or not owned by this account' using errcode='42501'; end if;
  return new;
end $$;
revoke all on function public.validate_research_project_item() from public,anon,authenticated;
grant execute on function public.validate_research_project_item() to authenticated;
create trigger validate_research_item before insert or update of kind,resource_key,user_id,project_id
on public.research_project_items for each row execute function public.validate_research_project_item();

create function public.research_set_updated_at() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 microsecond');
  return new;
end $$;
revoke all on function public.research_set_updated_at() from public,anon,authenticated;
grant execute on function public.research_set_updated_at() to authenticated;
create trigger research_projects_updated before update on public.research_projects for each row execute function public.research_set_updated_at();
create trigger research_items_updated before update on public.research_project_items for each row execute function public.research_set_updated_at();
create trigger research_questions_updated before update on public.research_questions for each row execute function public.research_set_updated_at();
