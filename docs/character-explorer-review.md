# Biblical Character Explorer — v1.42.0 review

Review candidate based on the v1.41.0 main release. Do not merge until owner approval.

- 108 curated character profiles (43 ruler records sourced from existing Atlas data), 89 Scripture-linked relationship edges, 48 original AI-generated artistic portraits (three optimized sprite sheets). The collection is a starter catalogue, not a complete index or proof of historical appearance. Most Judah rulers have portraits; other profiles retain an honest placeholder. Jesus has a text-only profile. Dates for rulers reuse Atlas chronology, not lifetime birth/death dates.
- Search by name, alias, Scripture, testament, region/nation, period, book, role and theme. Kings of Judah and Israel collections, chronological sort, gallery, profile tabs, family tree, approximate contemporaries, and three-person comparison.
- Existing Scripture popups and longer passage drawer use the default reading translation and support Notes/Research Project capture. Atlas events, archaeology and journey deep links reuse shared records. Character-context suggestions in Bible, Atlas and Studies are contextual suggestions rather than automatic identity assignments.
- Character links and provenance use existing source-note capture rather than modifying the Research Project item schema. Start or resume inductive studies through existing Study Sessions; the character source is retained. Add profile findings and explicit AI suggestions to an Evidence Ledger or Notes/project capture. Personal bookmarks, recents and generated portrait variants are device/account scoped; database-backed Notes, projects and sessions continue to sync.
- Character Assistant uses Claude only by explicit signed-in request. Sends only the server-curated profile(s), chosen mode and user question. No external browsing or verification. AI output is marked unverified and never automatically writes to an existing study.
- Optional on-demand portrait generation uses the separate JWT-verified `character-portrait` endpoint. The initial gallery works without it. To enable, set the dedicated `CHARACTER_PORTRAIT_API_KEY` Supabase Edge Function secret to an image-enabled OpenAI API key using the Supabase dashboard; optional `CHARACTER_PORTRAIT_MODEL` selects a supported GPT Image generation model (default gpt-image-2.6-flare). Explicitly confirm each request; one medium-quality image per request, warm-instance throttling only, provider budget controls recommended. No unrelated API keys reused. No live provider charges were incurred in validation.
- Both new functions are separate from existing production functions. No database migrations, backfills, deletes or existing record edits are required. The Vercel preview uses the configured backend; intentionally saved actions may persist in the owner's actual account.

## Review checklist

1. Open Character Explorer from sidebar and mobile More. Try Azariah, Joseph, Manasseh and Scripture searches.
2. Open Kings of Judah and view the chronological collection. Compare Hezekiah, Manasseh and Josiah. Open the family tree and linked profiles.
3. Open a Scripture reference in the default translation and a longer chapter drawer; test return to profile and source-linked notes.
4. Open Atlas chronology, Sennacherib Prism (from Hezekiah), and a Paul's journey route in a new tab.
5. Check the My research tab for matching imported Studies and your Library; capture a new note/project reference and initiate an inductive study with the source link.
6. Try three Claude modes (guide, research, compare); verify unverified label and optional evidence/notes capture. No web-search capability is asserted.
7. Test portrait hiding, download, and optional regeneration after configuring the separate image provider (if desired); test desktop/tablet/mobile and print.
8. Verify version 1.42.0 and What's New.

Validation: Vite production build, 412 passing automated tests, including real React screen interactions in a simulated DOM, catalog integrity, data preservation, relationship and portrait mapping, owner authentication, restricted provider inputs and explicit AI invocation. Real signed-in provider calls and actual browser-device visual checks remain for review.
