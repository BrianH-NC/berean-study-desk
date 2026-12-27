# Inductive Study Mode — v1.41.0 review

This release is a review candidate based on v1.40.0. Do not merge until the owner approves.

## Workflow
1. Study Sessions: keep freeform sessions, choose New Inductive Study, or enable guidance on an existing session. Enter a Scripture anchor and translation.
2. Observation: read the anchored passage, compare translations, identify repeated words, highlight and capture selected verse references.
3. Historical Context: open the Atlas, Timeline, archaeology, and existing saved resources. Record source-linked evidence and distinguish certainty.
4. Interpretation and theological synthesis: capture lexical definitions, cross-references, commentary, confessional sources, and personal conclusions. AI suggestions have an explicit unverified evidence type.
5. Application and review: record personal application, prayer, follow-up questions, and review passages. Export Markdown, blank worksheets, discussion guides, or print/PDF.
6. Integrations: start from Bible, imported Studies and Scripture popups, Research Projects, or Study Sessions; resume in Today and find saved findings in Search. Create source-linked Notes and project questions on request.

## Data preservation
The guided workflow is additive JSON under the existing session state (inductive version 1); no migration, deletion, or backfill is required. Existing reader state and linked notes and sermons remain available. Owner-scoped session saves are optimistic; local recovery is offered for unsaved work and never automatically replaces a newer account version. Existing study highlights and saved resources are reused rather than migrated.

The Vercel preview normally uses the project's configured backend. Review with a new test session if you do not want to change existing records. Actual saved changes and explicit Notes, project, prayer, highlight, and review actions may persist in your account.

## AI
The separately deployed authenticated Supabase function `inductive-assist` uses the existing Claude integration for Guide Me, Challenge My Findings, and Research Assistance. It checks ownership of the session. It sends the title, anchor, current stage, and explicit question only on request; saved findings and evidence are included only with the checkbox. No automatic provider call, automated citation verification, or external search is performed. Normal token costs may apply. The provider is mocked in automated tests; verify a real signed-in request in preview.

## Review checklist
- Start an inductive session for 1 Peter 1:3–12 and resume it from Today.
- Enable guidance on a spare existing session and confirm its freeform reader and links are retained.
- Test verse selection, translation comparison, highlight, KJV-linked Word Study, evidence capture, and an Atlas record.
- Complete, skip, reopen, and navigate stages, then refresh to verify the saved record.
- Capture a note, promote a question to a Research Project, export and print.
- Use the three explicit AI actions (Guide Me first; findings opt-in for Challenge).
- Review desktop, tablet and phone widths. Check the five-stage progress, stacked mobile reader, and print layout.
- Verify What's New and the version display report 1.41.0.

Local validation: Vite production build and 405 automated tests, including guided workspace interactions, owner-scoped AI behavior, opt-in context, preservation and draft recovery. A signed-in production-data/Claude smoke test and real-device visual review are left to the owner.
