-- Private Bible verse highlights, one color per verse. Stored by verse number, not translation,
-- so a highlight shows in every translation. Colors share one palette with book highlights.
create table public.verse_highlights (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 book text not null check (length(book) between 1 and 40),
 chapter integer not null check (chapter between 1 and 150),
 verse integer not null check (verse between 1 and 176),
 color text not null check (color in ('green','orange','blue','pink','purple','yellow')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (user_id, book, chapter, verse)
);
create index verse_highlights_user_color_idx on public.verse_highlights(user_id, color);
alter table public.verse_highlights enable row level security;
create policy verse_highlights_owner on public.verse_highlights for all to authenticated
 using (user_id = (select auth.uid()))
 with check (user_id = (select auth.uid()));
revoke all on public.verse_highlights from anon, authenticated;
grant select, insert, update, delete on public.verse_highlights to authenticated;

-- Book highlights gain the two new palette colors; existing rows keep theirs.
alter table public.book_annotations drop constraint book_annotations_color_check;
alter table public.book_annotations add constraint book_annotations_color_check
 check (color in ('green','orange','blue','pink','purple','yellow'));
