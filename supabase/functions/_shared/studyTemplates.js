// Study templates, shared by the study-generate Edge Function and the Studies page.
//
// A template is a study's shape: how the generator plans it, the content blocks it writes, and how
// the PDF editions are laid out. A series carries its own "standards" text (shown and editable on
// the Studies page); the defaults below come from the prompts Brian used in ChatGPT for each series.
//
// Heart of a King: from Brian's prompt for The Heart of a King — Israel (Jeroboam I), Dec 24 2026.
// Rival Gods: from Brian's prompt for Rival Gods Study Eight, Dec 24 2026.
// PROVISIONAL: the planning and section-writing instructions in PLAN_RULES and SECTION_RULES are
// the app's own wording, modelled on the six imported studies. Brian's own prompts can replace
// them; the series standards already carry his requirements word for word.

export const TEMPLATES = {
  character: {
    id: 'character',
    label: 'Character study',
    description: 'A book-length exegetical, historical and theological study of one person, in parts with numbered chapters, inductive questions, a seven-day devotional and journal pages.',
    category: 'Character Studies',
    targetWords: [20000, 25000],
    palette: 'green-gold',
  },
  workbook: {
    id: 'workbook',
    label: 'Topical workbook',
    description: 'A 28-page workbook, one subject per page: ancient evidence, biblical exegesis, theological reflection, eight questions with writing space, sources and a glossary.',
    category: 'Ancient Near East & Idolatry',
    targetWords: [5000, 6500],
    pages: 28,
    palette: 'olive-bronze',
  },
}

export const DEFAULT_STANDARDS = {
  character: `Develop a comprehensive exegetical, historical, and theological character study consistent with the format and depth of the previous The Heart of a King studies.

Maintain the following standards:
* Confessional Reformed Baptist and Southern Baptist theological perspective.
* Scripture as the primary source and final authority.
* Approximately 20,000–25,000 words, where the available biblical material warrants that depth.
* Substantial paragraph-based exposition rather than superficial devotional summaries.
* Observation-first inductive Bible study methodology.
* Responsible use of scholarly, historical, and archaeological sources.
* Relevant Hebrew word studies and textual-critical discussions.
* Clear distinctions between biblical facts, historical evidence, scholarly interpretations, and speculation.

Study structure:
1. Introduction: Title, subtitle, central theological theme, and primary Scripture passages.
2. Historical and cultural background: Genealogy, chronology, geography, political circumstances, surrounding nations, and archaeological evidence.
3. Exegetical study: Detailed passage-by-passage exposition of the king's reign, decisions, character, religious practices, prophetic encounters, and relationship with God.
4. Theological study: Sovereignty, covenant theology, idolatry, sin, repentance, judgment, grace, and other doctrines relevant to the king's reign.
5. Biblical and Christological connections: Connections to previous kings, the broader redemptive narrative, and fulfillment in Jesus Christ.
6. Personal examination and application: Approximately 30–40 inductive questions organized into observation, interpretation, and application.
7. Seven-day devotional study: Daily Scripture readings, reflection prompts, application, prayer, and journaling space.
8. Recommended resources: Scholarly commentaries, Reformed theological resources, archaeological sources, and suggested Logos Bible Software exercises.
9. Conclusion and closing prayer.
10. Lined study and journal pages.

Deliverables: two PDF editions with identical content. Reading Edition at 5.5 × 8.5 inches with sequential pages; Booklet Printing Edition imposed on US Letter landscape for double-sided printing with short-edge flipping. Muted green and gold palette, table of contents, numbered pages, PDF bookmarks in the reading edition, generous writing space.`,

  israel: `Special emphasis for the kings of Israel: examine the recurring sin of Jeroboam, the establishment of rival worship at Bethel and Dan, the golden calves, religious syncretism, prophetic opposition, dynastic instability, and the progressive covenant rebellion that ultimately resulted in the Assyrian exile. Explain how each king contributed to this larger historical and theological narrative without neglecting the distinctive features of his individual reign.`,

  workbook: `Use the same design, format, scholarly depth and theological perspective as the earlier studies in this series.

Maintain the following established standards:
* 28-page study with consistent typography, colors and page layouts.
* Historical, cultural, linguistic and archaeological background.
* Ancient Near Eastern primary sources.
* Detailed biblical exegesis and textual-critical observations.
* Clear distinctions between established evidence, scholarly interpretation and theological conclusions.
* Reformed Southern Baptist theology consistent with the 1689 London Baptist Confession.
* Christ-centered theological reflection and contemporary application.
* Eight observation, interpretation and application questions with writing space.
* Scholarly bibliography and glossary.
* Substantial paragraph-form writing rather than abbreviated summaries.

Produce both editions:
1. Reading Edition: 5.5 × 8.5 inches, sequential page order.
2. Booklet Printing Edition: US Letter landscape, correctly imposed for seven double-sided sheets, short-edge flipping.`,
}

// The content blocks every study is written in (the reader, the PDF builder and the importer share them).
export const BLOCK_GUIDE = `Content blocks (JSON objects in a "blocks" array):
{"type":"p","text":"a full paragraph"}  — the main exposition; write substantial paragraphs.
{"type":"h","text":"a sub-heading inside the section"}
{"type":"quote","text":"short Scripture quotation","ref":"Book 1:2 (KJV)"}  — KJV wording only, kept brief.
{"type":"callout","title":"SHORT LABEL","text":"2-4 sentences: an observation, a necessary distinction, what the evidence establishes"}
{"type":"cards","title":"optional","items":[{"label":"short","text":"one line"}]}  — 2-4 parallel items; the PDF draws them as a figure.
{"type":"table","title":"optional","header":["Col 1","Col 2"],"rows":[["…","…"]],"caption":"what the table does and does not show"}
{"type":"question","n":1,"text":"an inductive question","kind":"observation|interpretation|application"}  — the reader gets writing space under it.
{"type":"prompt","text":"a journaling prompt such as Observations and interpretation"}  — writing space follows.
{"type":"refs","items":["[1] Author, Title. Publisher, year. What it supports."]}
{"type":"glossary","items":[{"term":"…","def":"…"}]}
Use *asterisks* for italics (titles of works, transliterated words). Cite sources in paragraphs as [1], [2-3].`

export const FRAME = `You write long-form personal Bible studies for Brian, a Southern Baptist layman with a confessional Reformed Baptist theology (Baptist Faith & Message 2000; 1689 Second London Baptist Confession). Scripture is the primary source and final authority. Observation comes before interpretation and application. Keep four levels distinct and say which is which: what the biblical text says, what ancient evidence and archaeology establish, what scholars infer, and what remains speculation. Handle election and sovereignty pastorally, not polemically. Name a scholar or source only for what it is broadly known to argue; never invent page numbers, quotations, inscriptions, museum numbers or bibliographic details you are not confident of. Quote Scripture briefly in the King James Version and label it (KJV); otherwise paraphrase. Write in substantial paragraphs of plain, warm, exact English, not bullet-point summaries. Output ONE JSON object only, no prose before or after, no code fences.`

// PROVISIONAL: how the generator plans a study before writing it section by section.
export const PLAN_RULES = {
  character: `Plan the study as a book of about 40 sections in these parts (use these part labels exactly; numbered chapters run continuously from 1):
- "" (no part): 1 Introduction (central proposition, how to read the study, primary passages); 2 Historical and cultural background (genealogy, chronology with a table, geography, political circumstances, surrounding nations, archaeological evidence); 3 The prophetic and literary setting.
- "Part I — Exegetical study": 14-18 chapters, passage by passage through the king's reign in canonical order, each with a "read" passage.
- "Part II — Theological study": 4 chapters on the doctrines the reign raises.
- "Part III — Biblical and Christological connections": 2 chapters (his place in the progression of the kings; fulfillment in Christ).
- "Part IV — Personal examination and application": 1 chapter of 30-40 inductive questions in observation, interpretation and application groups, then 1 chapter of practices and personal examination.
- "Part V — A seven-day devotional study": an overview section with a seven-day table, then seven sections titled "Day N | Theme", each with a "read" of the primary text and supporting passage.
- "Part VI — Recommended resources and study notes": sources consulted (numbered references), commentaries, Reformed resources, archaeological sources and Logos Bible Software exercises.
- "Conclusion — <a title>": the conclusion, then "A closing prayer".
- "Study notes": two or three journal sections.
Give each section a target word count so the exposition totals the series standard; exegetical chapters 600-900 words, devotional days 150-250, question chapters as long as the questions need.`,
  workbook: `Plan the study as exactly 26 single-page sections after the cover (the cover is page 1; pages run 2-28 with sources and glossary at the end), in this order of kickers: ORIENTATION (the central question, how to use the booklet, three levels of inquiry, names and conventions, a reading route); 8-10 pages of ancient background with kickers such as HISTORICAL PORTRAIT, LANGUAGE & NAMES, PRIMARY SOURCES, EPIGRAPHY, HISTORICAL GEOGRAPHY, ARCHAEOLOGY, COMPARATIVE RELIGION; 8-10 pages of BIBLICAL EXEGESIS, BIBLICAL HISTORY and BIBLICAL SYNTHESIS, each with a "read" passage; 2 pages of THEOLOGICAL REFLECTION; three WORKBOOK pages (WORKBOOK · OBSERVATION with 3 questions, WORKBOOK · INTERPRETATION with 3, WORKBOOK · APPLICATION with 2 and a prompt for additional observations / prayer); two REFERENCE LIBRARY pages of numbered sources and further reading; one REFERENCE LIBRARY page titled "Glossary for future studies". Each content page is about 220-300 words: two or three paragraphs, one callout and, on about a third of the pages, a cards or table figure with a caption.`,
}

// PROVISIONAL: how each section is written.
export const SECTION_RULES = {
  character: `Write this chapter in full. Open with exposition of the passage, add 2-4 sub-headings ("h") where the chapter turns, and use a callout, quote or table only where it helps. Questions chapters use "question" blocks numbered continuously with "h" group headings (Observation:, Interpretation:, Application:). Devotional days: a reflection question paragraph, then prompts "Observations and interpretation" and "Application and prayer". Study notes sections: prompts only. Reference sections: a short note then "refs".`,
  workbook: `Write this page in full at the target length: paragraphs first, then the page's callout (a short uppercase title such as OBSERVE THE SEQUENCE, A NECESSARY DISTINCTION, WHAT THIS ESTABLISHES), with a cards or table figure where the plan asks for one. Workbook pages contain only their questions (numbered continuously across the three pages, 1-8) and, on the last, the prompt. Reference pages contain only refs (and a "Further reading" heading with paragraphs); the glossary page contains only a glossary of 12-16 terms.`,
}

export const PLAN_SHAPE = `JSON shape for the plan:
{"cover":{"series":"series name","title":"study title","subtitle":"subtitle","kicker":"e.g. Study Nine · History, Scripture & Theology, or empty","description":"one line, e.g. An exegetical and theological character study of King Jeroboam I of Israel","texts":[{"label":"Primary text","refs":"…"},{"label":"Prophetic texts","refs":"…"}],"themes":["4-6 single-word themes"],"key_verse":{"text":"short KJV verse","ref":"Book 1:2 (KJV, excerpt)"},"central_question":"one sentence"},
 "sections":[{"part":"","number":1,"kicker":"","title":"…","read":"passage or empty","brief":"2-3 sentences on what this section covers and argues","words":700}]}
Use "number" only for numbered chapters (character studies); otherwise null.`

export function standardsFor(series, template) {
  const own = String(series?.standards || '').trim()
  if (own) return own
  const base = DEFAULT_STANDARDS[template] || ''
  return template === 'character' && /israel/i.test(`${series?.title || ''}`) ? `${base}\n\n${DEFAULT_STANDARDS.israel}` : base
}
