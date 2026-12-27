# Passage-centered study and evidence-aware Doctrine Check

> Historical implementation notes for PR #20, now released. The evidence-first default described below was superseded by the three assessment levels in [DOCTRINE_ASSESSMENT_MODES.md](DOCTRINE_ASSESSMENT_MODES.md) in v1.36.0.

## Review scope

Based on main at 05e3ba7 (v1.35.1). No deployment, production database changes, publishing of functions, remote pushes, or version bump are included. The current Modern Heritage style, button-controlled sidebar, existing routes, and private Notebook/reader ownership model are retained.

### Bible Study

The existing study panel defaults to Connections. It brings together selected-passage Notebook entries (explicit Scripture fields and citations in text), saved sermons (primary ranges, stored references and Notebook relationships), highlights/book passage notes, quotations and Doctrine Checks. The Notes, Library and Sermons tabs continue to provide focused views; indexed external sermons remain under Sermons. Other existing material, including prayers, topics, study layouts, and reading recommendations, remains available. Books about the whole Bible book are clearly labeled broader resources, not verse-specific citations.

Matching uses canonical aliases, actual chapter/verse bounds, parsed lists and cross-chapter ranges, inclusive overlap, and disjoint selected verse ranges. Notes and annotations are indexed once per load. Saved file/annotation links open the owned reader file at the recorded location. Linked book annotations without a matching reference in their text or a referenced Notebook note are not guessed to be related. Old detected sermon references use the stored data; newly imported transcripts use the improved parser. Refresh connections to read new data. Links into the Notebook prefill Scripture and the appropriate sermon/book/check relationship. Linking an existing note merges references without changing its text and uses optimistic concurrency. The open session note is excluded from the external linking picker to avoid racing its autosave.

The existing per-user last-passage setting now also preserves selected verses (including noncontiguous verses) on ordinary return to Bible Study. An explicit passage deep link or saved layout can override it. Memorization cards still require a contiguous range. No new passage schema is required.

### Doctrine framework and evidence

New checks (including manual, shelf, barcode and bulk requests) use `evangelical-baptist-v1` (shared evangelical core, separate general Baptist perspective). Core verdicts concern the shared doctrinal standard, not confessional uniformity. Baptism, polity, other secondary evangelical disagreements, and origins are displayed apart from the core verdict. BFM2000 is an optional comparison alongside the other supported confessions. The settings choice only preselects a comparison; it does not run one automatically.

The existing function has no internet research or full-book access. The manual check/comparison form therefore accepts optional actual assessed excerpts and locations, and separately optional external quotations and reader-supplied citations. The model receives those as data. The normalizer accepts only literal substrings of the appropriate supplied input, attaches only reader-provided location/citation, and distinguishes direct quotation, external context, AI interpretation, explanation, and gaps. This is a literal-match check, not independent authentication or verification of a source's completeness or the model's reasoning.

An unsupported finding remains *insufficient*, never a concern based on silence. A supported genuine core concern can lower the verdict. A supported distinctive alone cannot. A subject identified solely by metadata may have useful model inferences, but receives Unable to Assess instead of a confident undocumented judgment. This is intentional and is explained before running a check. The verdict assesses only the supplied material on the topics addressed, not the complete author's corpus. Creation view is informational and remains unclear if unsupported. Source-matched quotes, not the entire submitted excerpt, are stored in the shared report; the input form advises the user not to submit private material.

Follow-up answers are AI interpretation tied to the recorded framework. New structured follow-ups attach only quotes/citations already recorded on explicitly selected findings, and identify evidence gaps. Historical follow-ups remain legible and unverified. New comparisons are stored under version-qualified keys so old comparisons are not overwritten. A comparison cannot change the main verdict. Existing `verdict`, `summary`, `strengths`, `concerns`, and confidence columns remain readable by existing consumers.

The migration adds nullable `assessment_details jsonb`; NULL means the historical BFM2000 assessment. Do not backfill old reports with the new framework. The new frontend refuses to save an assessment response without the new version marker, and the updated function rejects stale clients until they refresh, preventing an unlabeled new verdict from being mistaken for a historical BFM report.

## Local verification

- Node 24.24.0; dependency installation with npm ci succeeded. Production build succeeded. Lint exited 0 with warnings (102) and no errors.
- Automated tests: 351 passed, 0 failed, using `node --test tests/*.test.* src/lib/*.test.js`. Covered passage/reference matching (range overlap, cross-chapter and list boundaries, invalid references, disjoint selections, relationships, own-file highlights, hidden/deleted-note handling), evidence literal-match and missing-evidence rules, separate distinctives, optional comparison preferences, historical context, and follow-up evidence reuse.
- Mocked SSR integration test renders the actual connection/evidence components using a local-only dummy session context, verifying generated destination links, note picker, field labels, and report evidence labels. No real Supabase request is made.
- The local Chromium wrapper has no Chromium binary, and cloud browser cannot reach the local Vite server. Actual interactive desktop/phone visual checks, real OAuth, storage reads, database writes, and actual paid AI generation were not performed.
- Both VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY were absent in the environment; do not copy credentials into source. Node syntax-check of Edge Function completed; Deno CLI/runtime was not installed.
- Two baseline test failures were fixed: the passage-library tests loaded Supabase indirectly through book-name helpers, and the latest changelog used an invalid kind ('fix' instead of 'fixed').

## Deployment (not performed)

After explicit authorization:

1. Confirm existing project `dswwzziwtbyzxojrnxvg` (https://dswwzziwtbyzxojrnxvg.supabase.co) is the target; do not select the similarly named decoy project. Review `supabase/migrations/20261226_doctrine_assessment_details.sql` and apply it using the repository's migration workflow. It is additive and does not rewrite existing rows. No changes to RLS or existing grants are needed by design; verify the existing authenticated SELECT/grants and checks-api insert path on the target.
2. Deploy `theology-check` from this repo using Supabase CLI so both `_shared` JS modules are bundled. Existing ANTHROPIC_API_KEY and server-injected keys remain server side. Coordinate deployment with the frontend because stale frontend assessment/compare requests receive a refresh message until upgraded; new frontend requests refuse old responses. No deployment is included in this change set.
3. Configure local VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY using the documented project and public anon/publishable key (never the service role). If required, authorize the local Google OAuth callback in the Supabase Auth redirect allowlist before authenticated preview testing. Do not adjust production auth without approval.
4. Verify on a preview with test data: passage selection and return navigation on desktop/tablet/phone; note linking and stale-write protection; highlight PDF/EPUB jumps; new assessment with/without excerpt; optional BFM comparison and historical BFM report; follow-up evidence categories; hidden-check exclusion. Verify the actual model response, token cost and Deno runtime.
5. Review the change set, then release from main only with approval (main auto-publishes through Vercel).

Rollback: the nullable column may safely remain if the frontend and function are rolled back together. Do not remove or reclassify new versioned records; old report viewers are not aware of their framework.
