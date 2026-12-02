-- Logos Library: Logos Bible Software resources live in the same books table
-- as printed books, so reading status, Reading Now, reading plans and linked
-- notes (entries.shelf_book_id) work for both. `format` keeps the two
-- libraries apart: the physical Library shows 'print', the Logos Library
-- shows 'logos'. Logos rows reuse shelf_category / shelf_subcategory /
-- shelf_author for their place in the shelf order.
-- Existing row-level security on books applies.
alter table public.books
  add column if not exists format text not null default 'print',
  add column if not exists logos_resource_id text,
  add column if not exists logos jsonb;

alter table public.books drop constraint if exists books_format_check;
alter table public.books add constraint books_format_check check (format in ('print', 'logos'));

alter table public.books drop constraint if exists books_logos_resource_check;
alter table public.books add constraint books_logos_resource_check check (
  (format = 'logos' and logos_resource_id is not null and length(logos_resource_id) between 1 and 200)
  or (format = 'print' and logos_resource_id is null)
);

-- One row per Logos resource per user; re-imports upsert on this.
alter table public.books drop constraint if exists books_user_logos_resource_key;
alter table public.books add constraint books_user_logos_resource_key unique (user_id, logos_resource_id);

create index if not exists books_user_format_idx on public.books (user_id, format);
