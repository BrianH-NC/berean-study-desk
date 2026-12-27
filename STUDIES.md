# Studies

Brian's long-form study guides (The Heart of a King, Rival Gods, and new series) live at `/studies`, in the More menu.

## What it does

- **Index** (`/studies`): category → series family → series → study cards, with theme chips that filter across every series and a search box. The Heart of a King · Judah and · Israel are two series in one family.
- **Reader** (`/studies/:id`): the cover, a sticky contents list, and every section's blocks. Questions and journal prompts have a writing box; answers save per block through `study_set_response`. Both PDF editions open from the cover bar. Details lets Brian edit title, number, series, themes and passages, upload or replace either edition, or make editions from the text.
- **Import** (`/studies/import`): choose any number of PDFs at once. Files pair by name (`…_Reading_Edition.pdf` / `…_Booklet_Printing_Edition.pdf`). The Reading Edition is parsed into structured content in the browser (`studyPdfText.js` reads fonts and positions with pdf.js; `studyImport.js` turns layout into sections and blocks); both PDFs are stored as uploaded. Importing the same title into the same series updates that study.
- **New study** (`/studies/new`): pick a series (or make one: family, name, category, kind), describe the topic, and the `study-generate` Edge Function plans the cover and outline. The reader then writes pending sections two at a time (each call well under the 150-second limit), saving each as it finishes; **Continue writing** resumes. When every section is done, both editions are typeset in the browser (`studyPdf.js`) and saved as built files.
- **Series standards** (`/studies/series/:id`): the text the generator follows word for word. Empty means the built-in standards in `supabase/functions/_shared/studyTemplates.js`, which are Brian's own ChatGPT prompts: The Heart of a King (Jeroboam I prompt, Dec 24 2026; a series named for Israel also gets the kings-of-Israel emphasis) and Rival Gods (Study Eight prompt). `PLAN_RULES` and `SECTION_RULES` in that file are marked provisional: they are the app's wording, modelled on the six imported studies.

## Content shape

`studies.content = { template, cover, sections: [{ id, part, number, kicker, title, read, brief, words, status, blocks }] }`. Blocks: `p` (optionally `small`/`italic`), `h` (optionally `write`), `quote`, `callout`, `cards`, `table`, `question` (`n`, `write`), `prompt`, `refs`, `glossary`, `figure` (`image: { src, width, height }` as a PNG data URL, `alt`, `caption`). The cover can carry `image` too. Inline `*italic*` and `**bold**`.

Illustrations: the originals draw them as vector art, not embedded pictures. `studyPdfText.js` collects each page's path bounding boxes from the pdf.js operator list; `figureFrames` in `studyImport.js` treats a frame at least half the page wide that holds two or more small marks (under 2% of its area), or holds inner shapes and has a `Fig. N` caption under it, as a figure. Its text lines become the figure's `alt`, and the importer renders the frame region to PNG (scale 2) with `renderRegions`. On the cover only, the largest frame with at least one inner drawing is also accepted, so illustrations made of a few large shapes are retained. An empty decorative frame is not imported. Callout boxes and plain tables stay text. Re-reading a study remaps written answers by block type and text (`remapResponses`).

## PDF editions

- Reading Edition: 5.5 × 8.5 in (396 × 612 pt), cover, contents page (character studies), numbered pages with running header and footer, PDF bookmarks, padded to a multiple of four with lined Notes pages.
- Booklet Printing Edition: the reading pages imposed two-up on US Letter landscape in saddle-stitch order (`bookletOrder`: side 1 = [last, 1], side 2 = [2, last−1], …). Print double-sided, flip on the short edge, fold.
- Designs follow the originals: character = Playfair Display / Lora / Lato in muted green and gold; workbook = Playfair Display / Merriweather / Raleway in olive and bronze. Static, subset font instances (OFL) are in `public/fonts/study/`.

## Deployment (in this order)

1. Apply `supabase/migrations/20261225_studies.sql` to project `dswwzziwtbyzxojrnxvg` (tables `study_series`, `studies`, `study_files`, functions `study_set_section` and `study_set_response`, private bucket `study-files`).
2. Deploy the `study-generate` Edge Function (it imports `../_shared/studyTemplates.js`). It uses the existing `ANTHROPIC_API_KEY` secret.
3. Merge the frontend (`npm install` picks up `pdf-lib` and `@pdf-lib/fontkit`).
4. In the app: Studies → Import PDFs → choose all twelve PDFs of the six existing studies.
