-- Quotations become a note type in the Notebook. The book_quotations table is left in place, unused (it holds no rows).
alter table public.entries drop constraint entries_note_type_check;
alter table public.entries add constraint entries_note_type_check
 check (note_type in ('scripture','book','quotation','doctrine_check','bible_study','resource','standalone'));
