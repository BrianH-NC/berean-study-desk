-- Versioned assessment evidence. NULL means the pre-existing BFM2000 framework.
-- Historical verdicts and comparison records remain untouched.
alter table public.theology_checks
  add column if not exists assessment_details jsonb;
comment on column public.theology_checks.assessment_details is
  'Versioned assessment framework and categorized evidence; NULL denotes historical BFM2000 assessment.';
