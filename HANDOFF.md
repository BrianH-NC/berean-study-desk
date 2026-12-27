## Restored Study Sessions — 2026-12-27 (1.37.0)

Study Sessions is a primary navigation destination again, with a searchable, sortable index, rename, reversible archive and restore. The Bible has direct start/open controls; the old layouts URL remains a quick-picker link. Today resumes the most recently accessed active session. No new table, migration, or Edge Function. Existing rows and linked note/sermon IDs are unchanged; management metadata is stored in the existing state JSON, and saves retain unknown keys with optimistic timestamp protection. See STUDY_SESSIONS_AND_RECOVERY.md.

## Studies cover artwork — 2026-12-27 (1.36.1)

Reconciles the outstanding Studies cover-art fix with 1.36.0. The cover importer accepts a large framed illustration with one or more inner drawing shapes, even when there are no small details. Re-read the affected studies from their stored Reading Edition to restore their cover drawings. The interior figure rules are unchanged. No database or function change.

## Doctrine Check levels — 2026-12-26 (1.36.0)

See [DOCTRINE_ASSESSMENT_MODES.md](DOCTRINE_ASSESSMENT_MODES.md). Quick Check is default; optional Research Check retrieves actual provider citations and Textual Analysis uses supplied excerpts. Existing reports are unchanged. The v2 contract keeps old clients compatible during deployment. No new migration or OAuth changes.

## Passage connections and evidence-aware Doctrine Check — 2026-12-26 (deployed in PR #20; version recorded in 1.36.0)

See [PASSAGE_DOCTRINE_WORKSPACE.md](PASSAGE_DOCTRINE_WORKSPACE.md) for the implementation, versioned assessment/evidence contract, local validation, and required rollout. The historic BFM2000 verdict is never rewritten. Apply the additive migration, deploy the updated function (including its shared modules), and then release the frontend only when Brian authorizes deployment.

## Studies fixes — 2026-12-25 (1.35.1)

PDF buttons failed with `e.replace` because `listStudies` didn't select `study_files.path`; opening now uses a tab opened in the tap plus a ten-minute signed URL, which iPhone Safari allows. Illustrations now import as `figure` blocks (see STUDIES.md), show in the reader and embed in built PDFs (workbook sections shrink figures to keep one page per section). Re-read buttons re-parse studies from their saved Reading Edition. No database or function change.

## Studies — 2026-12-25

New Studies section (`/studies`) for Brian's long-form study guides: filed by category, series family and series with theme filters; in-app reader with saved answers; import from Reading + Booklet PDFs; generation from a topic using per-series standards (Brian's ChatGPT prompts) via the new `study-generate` Edge Function; Reading and Booklet PDF editions typeset in the browser with pdf-lib. See [STUDIES.md](STUDIES.md) for the content shape and the deployment order (migration `20261225_studies.sql`, then the function, then the frontend).

## Passage sermon links — 2026-10-18

Spurgeon passage matches and Andy Davis / Two Journeys chapter links are integrated into the current Bible Study, Notes context, and advanced note pages. See public/data/SERMON-INDEX.md. This ports the local sermon work from the older root checkout without replacing current screens. No database deployment needed.

## Word Study expansion — 2026-10-18

Preview branch `feature/word-study-workspace` adds STEP lexicons/morphology, KJV Strong’s concordance, source-cited note drafts, and SBLGNT edition comparisons. See [WORD-STUDY.md](WORD-STUDY.md) for sources, scope, and checks. No schema/auth changes. User approved promotion to main on October 18, 2026.

# Berean Study Desk — Handoff

## Free-book catalogs — 2026-09-19

See [FREE_BOOKS.md](FREE_BOOKS.md). Home and Reading Now now link to Find Free Books (`/reading/free-books`), with Project Gutenberg and CCEL search and source-supported imports into the existing private reader. Deploy the authenticated `free-books` Edge Function before its frontend. No new database migration or AI key is needed.

## Digital reader work — 2026-09-19

Upload PDF or EPUB is now directly available on Home and the main Reading Now page. It creates the Library entry and opens the reader; users do not need to create a book first.

See [DIGITAL_READER.md](DIGITAL_READER.md) for PDF/EPUB uploads and reading inside Reading Now, implementation details, validation, and required deployment order. The user approved production deployment. Its private storage/database migration was applied to production on 2026-09-19 and verified; the frontend publishes when `feature/pdf-epub-reader` merges to main. Current Modern Heritage and authentication conventions are preserved.

## Current Sermons work — 2026-09-14

See [SERMONS.md](SERMONS.md) for the new Sermons workspace, integration details, applied database migrations, and validation. The user approved promotion of `feature/sermons-workspace` to main, including Primary Text and suggested topic linking. Current design is **Modern Heritage**, single light theme; BSB is the default Scripture source. Keep sidebar expansion button-controlled. These user-approved decisions supersede the historical Organic/hover-peek/direct-to-main descriptions below. The actual installed React version is 19; preserve the current package versions rather than reverting to this old stack snapshot.

Written 2026-09-09 for continuity when switching AI coding assistants (Claude → Codex). This is a snapshot, not a permanent doc — update or delete it once it's served its purpose.

## What this project is

A personal Bible study / library / doctrine-check app, merging three of Brian's older single-purpose apps into one product:
- `digging-deep-notebook` (vanilla-JS Bible study notebook) → now the **Notebook** screens
- `holy-shelf` (React/Vite/Tailwind/Supabase personal library) → now **My Library** and the base stack
- `theology-checker` (vanilla-JS + Supabase Edge Functions doctrine checker) → now **Doctrine Check**

Live at **bereanstudydesk.app**, deployed on Vercel, auto-deploying from `main` on push. Repo: `https://github.com/BrianH-NC/berean-study-desk` (must stay **public** — see Known Issues).

**Status: not a partial build.** Every one of the ten planned screens is fully implemented and wired to real data (line counts range 99–929, no stub screens remain). The `README.md` still says "Phase 1, everything else is a placeholder" — that's stale; ignore it. There's also a plan file mentioning "Phase 2 — Doctrine Check" as upcoming work — that's also done (index + report + confession comparison + follow-up Q&A, all live against real Claude-generated data).

## Stack

- React 18 (`react-router-dom` v7) + Vite + Tailwind CSS v3, plain JS (no TypeScript), no test runner (one exception: `src/lib/authorSort.test.js` — check how it's actually run before assuming a framework is wired up).
- Supabase: Postgres + Auth (Google OAuth) + Storage + Edge Functions (Deno).
- **Supabase project: `holy-shelf`, project ref `dswwzziwtbyzxojrnxvg`.** This is the one live project with real data. There is also a decoy/unused Supabase project literally named "Berean Study Desk" (ref `uyjbsakajpgssiyykyfa`) that a secret was once mistakenly set in — **do not use it**. If you ever need to set an Edge Function secret, triple-check you're in `dswwzziwtbyzxojrnxvg`.
- Design system: "Organic" — Caprasimo/Figtree fonts, terracotta + sage accents. Tokens are CSS custom properties in `src/index.css`, consumed via `tailwind.config.js` theme extensions.

## Directory map

```
src/
  App.jsx                 — routes, AuthContext, ProtectedLayout (Sidebar + <Routes>)
  components/
    Sidebar.jsx            — collapsible left rail (icon-only + hover-to-peek), Day/Evening toggle, mobile bottom tabs
    Auth.jsx                — Google sign-in gate (renders instead of the router when logged out)
    EntryComposerForm.jsx   — shared Notebook create/edit form (photos, related entries, ref-insert, focus mode)
    ScriptureText.jsx       — renders free text with auto-detected Bible references as click-to-toggle popovers
    BarcodeScanner.jsx, ChangeCoverDialog.jsx, Logo.jsx, Placeholder.jsx
  screens/                 — one file per route, see App.jsx for the mapping
  lib/
    supabase.js             — client singleton
    entries.js               — Notebook data access + entry-numbering algorithm (nextGapNumber/nextSuffixedNumber/formatEntryNum), CANONICAL_BOOKS, resolveBookName
    bsb.js                   — Berean Standard Bible reads (public domain, stored directly in Postgres), parseReference()
    esv.js                   — ESV via Edge Function (licensed API)
    bibleplus.js              — NIV/NLT/CSB via API.Bible (licensed, Edge Function proxy)
    helloao.js                — KJV/ASV/WEB/DBY/YLT/DRA (free public-domain API) + commentary + cross-references
    scriptureTagger.js        — regex-based reference detector for free text (used by ScriptureText.jsx)
    theologyCheck.js           — fetch wrappers for the theology-check / checks-api Edge Functions
    verdict.js, stance.js       — shared badge class/icon mappings
    votd.js                     — Verse of the Day (BibleGateway RSS via Edge Function, localStorage-cached per day)
    entryPhotos.js, bookPhoto.js, shelfPhoto.js, googleBooks.js, functionAuth.js, theme.js, authorSort.js
supabase/functions/         — Deno Edge Functions: esv-passage, bibleplus-chapter, theology-check, checks-api,
                              identify-book-image, identify-shelf-photo, votd
```

## Conventions to follow (don't reinvent these)

1. **Every Edge Function requires real per-user auth.** Pattern: call `supabase.auth.getUser(token)` on the caller's actual access token (not the anon key alone) and 401 otherwise. Follow this exactly for any new function.
2. **CSS theme tokens**: base/mode-only tokens (independent of color theme) live in bare `:root` and `[data-mode='dark']`. Per-theme overrides live in `[data-theme='X']` / `[data-theme='X'][data-mode='dark']`. The `--verdict-*` tokens are deliberately defined ONLY in the mode-level blocks so no theme override can touch them — verdict colors (Sound=green, Caution=yellow, Concern=red, Distinctive=blue, Unable to Assess=grey) must stay consistent across all color themes.
3. **Error handling is deliberately simple**, matching the three source apps: reads swallow errors and fall back to `[]`/`null`; writes use `alert('Error: ' + error.message)`; destructive actions gated with native `confirm()`. No toast/modal library. Don't introduce one without being asked.
4. **Entry numbering** (Notebook): lowest-gap-fill (`nextGapNumber`), lettered suffixes for manual collisions stored as `base + 0.001*n` (`nextSuffixedNumber`), display via `formatEntryNum`. All in `src/lib/entries.js` — reuse, don't reimplement.
5. **Bible translation objects** all carry `{ id, name, short }` — use `.short` (e.g. "ESV", "NIV") for compact UI like dropdowns, `.name` for full attribution text. See `ALL_TRANSLATIONS` in `BibleStudy.jsx`.
6. **Sidebar collapse behavior**: hovering the collapsed icon rail widens it in normal document flow (reflow), not as an absolutely-positioned overlay — a prior overlay approach clipped whatever page content was already sitting in that space. Keep it that way if you touch `Sidebar.jsx`.
7. Commit messages end with `Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>` — swap the tool name if Codex should attribute itself differently; check with Brian first if unsure.

## Known issues / gotchas

- **Local dev Google OAuth redirects to production.** `localhost` isn't in Supabase's Auth → URL Configuration redirect allowlist, so signing in from `npm run dev` bounces to the live site instead of staying local. This has blocked essentially all live click-testing this whole project — verification has mostly been build-only (`npm run build`) plus code review, not actual browser interaction with authenticated screens. Either get that allowlist entry added, or expect to do the same build-and-reason verification Codex should default to.
- **Vercel deploys depend on the repo staying public.** It was briefly set to private, which broke GitHub→Vercel's webhook delivery (unauthenticated GitHub API calls 404 on a private repo, which is how that surfaced). It's public again now and deploys are working. If deploys silently stop again, check repo visibility first, then GitHub Settings → Installed GitHub Apps → Vercel → repository access, then the webhook's Recent Deliveries.
- **`README.md` and the project plan file are stale** — both describe an earlier, partial state of the app. Don't trust them for "what's left to build"; read the actual code.
- Edge Functions currently accept any caller with a valid Supabase session (their own auth check), which is appropriate for a single-tenant app; there's no additional per-resource authorization layer. Fine as-is unless this app is opened up to other users.

## Recent work (most recent session, chronological)

1. Multi-translation Bible reading + comparison (BSB, ESV, NIV, NLT, CSB via API.Bible, plus KJV/ASV/WEB/DBY/YLT/DRA via a free API), paragraph-form rendering, verse-range search fixes.
2. Auto-detected Bible references in free text (Notebook entries) — click-to-open popover previews (`ScriptureText.jsx` / `scriptureTagger.js`).
3. Verse of the Day card on Home.
4. Large UI/UX pass: collapsible icon-only Sidebar with hover-to-peek, sitewide verdict color consistency, bumped base font sizes, My Library rename + layout rework, full Notebook composer rebuild (photos via a new `entry-photos` Storage bucket, related-entries picker, entry-number override, focus mode).
5. Doctrine Check theological-assessment disclaimer copy (index page + report page).
6. Sidebar hover-peek bug fixes (hit-area mismatch, then a redesign from overlay to page-reflow so peeking never clips underlying content; Day/Evening toggle overflow fix for the collapsed rail).
7. Bible Study reading dropdown now shows translation abbreviations (BSB/ESV/NIV/...) instead of full names.
8. Bible Study search bar: a bare book name/abbreviation ("1 Peter", "Job") now opens chapter 1 instead of erroring — `parseReference()` in `src/lib/bsb.js` required a chapter number before this fix.
9. Doctrine Check: "Scan a shelf" button moved up next to "Scan barcode" in the New Check card (was its own separate card below), matching the same pattern already used on the Add to My Library screen.

All of the above is committed directly to `main` and pushed — there is no feature-branch workflow on this repo currently; commits go straight to `main`.

## Suggested next steps (not yet requested by Brian, just visible gaps)

- Live browser verification of everything built since the OAuth-redirect issue first blocked it (essentially this whole session) — once local auth is fixed or you have another way to test, walk through Sidebar collapse/hover, Notebook composer (photos, related entries, number override), Home's VOTD card, and the Doctrine Check shelf-scan reflow.
- `README.md` is stale and should probably be rewritten to reflect actual status before anyone else reads it.
- No automated test runner is wired up beyond one loose test file (`authorSort.test.js`) — worth confirming whether it even runs in CI/locally, since there's no `test` script in `package.json`.

## Commands

```bash
npm install
npm run dev      # localhost dev server — auth will redirect to prod, see Known Issues
npm run build    # this is the actual verification loop used all session; run before committing
npm run lint     # oxlint
```

## SermonAudio listener integration — 2026-10-18

The Sermons page has an Add from SermonAudio entry point. Supported modern sermon links, legacy SID links, and player links resolve to an allowlisted official audio embed. Players load on explicit click in the composer, sermon detail, and Bible Study sermon panel; external playback remains available. Metadata and transcripts are entered/uploaded manually. Existing source_type audio is reused; no database or authentication changes. Build and lint pass (existing warnings), and 130 tests pass. Preview branch codex/sermonaudio-listener; not yet approved for main.
