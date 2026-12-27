import test from 'node:test'
import assert from 'node:assert/strict'
import { remapResponses, bookletOrder, fileStudies, matchesFilter, pairStudyFiles, tableOfContents, themeCounts, wordCount, generationProgress, editionFilename } from '../src/lib/studyModel.js'
import { parseStudyPages, unspace, titleCase, numberFromWords, figureFrames, figureRegions, applyFigureImages } from '../src/lib/studyImport.js'
import { DEFAULT_STANDARDS, standardsFor } from '../supabase/functions/_shared/studyTemplates.js'

test('booklet order puts the last and first pages on the outer sheet, then works inward', () => {
  const { total, sheets, sides } = bookletOrder(28)
  assert.equal(total, 28); assert.equal(sheets, 7)
  assert.deepEqual(sides.slice(0, 4), [[28, 1], [2, 27], [26, 3], [4, 25]])
  assert.deepEqual(sides[13], [14, 15])
  // Every page appears once.
  assert.deepEqual(sides.flat().sort((a, b) => a - b), Array.from({ length: 28 }, (_, i) => i + 1))
})

test('a short booklet pads to a multiple of four with blank page slots', () => {
  const { total, sides } = bookletOrder(6)
  assert.equal(total, 8)
  assert.deepEqual(sides[0], [null, 1])
  assert.equal(sides.flat().filter(Boolean).length, 6)
})

test('studies file by category, then family, then series, in study order', () => {
  const series = [
    { id: 'j', family: 'The Heart of a King', title: 'The Heart of a King · Judah', category: 'Character Studies', position: 0 },
    { id: 'i', family: 'The Heart of a King', title: 'The Heart of a King · Israel', category: 'Character Studies', position: 1 },
    { id: 'r', family: 'Rival Gods', title: 'Rival Gods', category: 'Ancient Near East & Idolatry', position: 0 },
  ]
  const studies = [
    { id: 1, series_id: 'r', number: 8, title: 'The God of a Fallen Nation' },
    { id: 2, series_id: 'r', number: 6, title: 'The Divided Heart' },
    { id: 3, series_id: 'j', number: null, title: 'When the Word Is Rejected' },
    { id: 4, series_id: null, category: 'Book Studies', title: 'Ruth' },
  ]
  const filed = fileStudies(studies, series)
  assert.deepEqual(filed.map(c => c.category), ['Character Studies', 'Ancient Near East & Idolatry', 'Book Studies'])
  assert.equal(filed[0].families.length, 1)
  assert.deepEqual(filed[0].families[0].series.map(s => s.series.id), ['j', 'i'])
  assert.deepEqual(filed[1].families[0].series[0].studies.map(s => s.number), [6, 8])
  assert.equal(filed[2].loose[0].title, 'Ruth')
})

test('theme filters need every chosen theme; search reads titles and passages', () => {
  const s = { title: 'When the Word Is Rejected', passages: 'Jeremiah 36', themes: ['Scripture', 'Judgment'] }
  assert.ok(matchesFilter(s, { themes: ['judgment'] }))
  assert.ok(!matchesFilter(s, { themes: ['Judgment', 'Exile'] }))
  assert.ok(matchesFilter(s, { query: 'jeremiah' }))
  assert.deepEqual(themeCounts([s, { themes: ['Judgment'] }])[0], { theme: 'Judgment', count: 2 })
})

test('chosen PDFs pair into studies by name and edition', () => {
  const pairs = pairStudyFiles([
    { name: 'Rival_Gods_06_The_Divided_Heart_Booklet_Printing_Edition.pdf' },
    { name: 'Rival_Gods_06_The_Divided_Heart_Reading_Edition.pdf' },
    { name: 'When_the_Word_Is_Rejected_-_Jehoiakim_Reading_Edition.pdf' },
  ])
  assert.equal(pairs.length, 2)
  assert.equal(pairs[0].base, 'Rival Gods 06 The Divided Heart')
  assert.ok(pairs[0].reading && pairs[0].booklet)
  assert.equal(pairs[1].booklet, null)
  assert.equal(editionFilename({ title: 'The Divided Heart' }, 'booklet'), 'The_Divided_Heart_Booklet_Printing_Edition.pdf')
})

test('cover helpers undo letter spacing and read study numbers', () => {
  assert.equal(unspace('R I V A L  G O D S'), 'RIVAL GODS')
  assert.equal(titleCase('THE HEART OF A KING · JUDAH'), 'The Heart of a King · Judah')
  assert.equal(numberFromWords('STUDY SIX • HISTORY'), 6)
  assert.equal(numberFromWords('STUDY 12'), 12)
})

// A made-up two-page workbook laid out like the Rival Gods studies.
const item = (str, font, size, x, y, w = str.length * size * 0.5) => ({ str, font, size, x, y, w })
function workbookPages() {
  const body = (text, y, x = 39) => item(text, 'Merriweather-Regular', 10.3, x, y, 300)
  return [
    { width: 396, height: 612, items: [item('S A M P L E  S E R I E S', 'Raleway-Bold', 13, 39, 58), item('The Test', 'PlayfairDisplay-Bold', 39, 39, 124), item('Study', 'PlayfairDisplay-Bold', 39, 39, 167), item('A subtitle about testing', 'Merriweather-Regular', 15.5, 39, 198), item('STUDY THREE  •  HISTORY, SCRIPTURE & THEOLOGY', 'Raleway-Bold', 8.5, 39, 456)] },
    { width: 396, height: 612, items: [
      item('SAMPLE SERIES / STUDY THREE', 'Raleway-Bold', 8, 39, 32),
      item('BIBLICAL EXEGESIS', 'Raleway-Bold', 8, 39, 67), item('A first page', 'PlayfairDisplay-Bold', 23, 39, 97),
      item('Read Judges 2:6-19', 'Merriweather-Italic', 9.4, 39, 116),
      body('The first paragraph begins on this line and runs on', 149), body('to the end of its sentence here.', 162),
      body('A second paragraph after a gap.', 183),
      item('A NECESSARY DISTINCTION', 'Raleway-Bold', 7.8, 50, 210), item('Boxed text inside the callout.', 'Merriweather-Regular', 10, 50, 232, 280),
      body('After the box, the page goes on.', 270),
      item('THE TEST STUDY', 'Raleway-Bold', 7, 39, 589), item('02', 'Raleway-Bold', 7, 340, 589),
    ] },
    { width: 396, height: 612, items: [
      item('WORKBOOK • OBSERVATION', 'Raleway-Bold', 8, 39, 67), item('Read the evidence', 'PlayfairDisplay-Bold', 23, 39, 97),
      item('1. What does the text say?', 'Merriweather-Regular', 10.5, 39, 118, 200),
      item('2. What does it mean?', 'Merriweather-Regular', 10.5, 39, 253, 200),
      body('Body text sample so the body size wins on this page as well as before.', 400), body('More body text here to count.', 413),
    ] },
  ]
}

test('a workbook PDF becomes sections with kickers, passages, paragraphs, callouts and questions', () => {
  const { content, meta } = parseStudyPages(workbookPages(), { filename: 'Sample_Series_03_The_Test_Study_Reading_Edition.pdf' })
  assert.equal(content.cover.title, 'The Test Study')
  assert.equal(content.cover.series, 'Sample Series')
  assert.equal(meta.number, 3)
  assert.equal(meta.template, 'workbook')
  const [first, second] = content.sections
  assert.equal(first.kicker, 'Biblical Exegesis')
  assert.equal(first.title, 'A first page')
  assert.equal(first.read, 'Judges 2:6-19')
  assert.deepEqual(first.blocks.map(b => b.type), ['p', 'p', 'callout', 'p'])
  assert.equal(first.blocks[0].text, 'The first paragraph begins on this line and runs on to the end of its sentence here.')
  assert.equal(first.blocks[2].title, 'A Necessary Distinction')
  const questions = second.blocks.filter(b => b.type === 'question')
  assert.deepEqual(questions.map(q => [q.n, q.write]), [[1, true], [2, true]])
  assert.equal(tableOfContents(content).length, 1)
  assert.ok(wordCount(content) > 30)
  assert.deepEqual(generationProgress(content), { done: content.sections.length, total: content.sections.length, complete: true })
})

test('an illustration (a frame holding small drawn marks) becomes a figure in place of its words', () => {
  const pages = workbookPages()
  const p = pages[1]
  // A framed map below the callout: a rounded frame, three dots and a label inside it, then a caption.
  p.drawings = [
    { x0: 39, y0: 32, x1: 357, y1: 32, curved: false },
    { x0: 39, y0: 200, x1: 357, y1: 245, curved: true },
    { x0: 39, y0: 280, x1: 357, y1: 380, curved: true },
    { x0: 100, y0: 300, x1: 105, y1: 305, curved: true }, { x0: 200, y0: 320, x1: 205, y1: 325, curved: true }, { x0: 300, y0: 340, x1: 305, y1: 345, curved: true },
  ]
  p.items.push(item('Jerusalem', 'Lato-Bold', 8, 110, 305, 40), item('Fig. 1. Relative locations only.', 'Raleway-Regular', 7, 39, 392, 150))
  p.items = p.items.map(it => it.str === 'After the box, the page goes on.' ? { ...it, y: 420 } : it)
  assert.deepEqual(figureFrames(p).map(f => f.detail), [0, 3])
  const { content } = parseStudyPages(pages, { filename: 'Sample_Series_03_The_Test_Study_Reading_Edition.pdf' })
  const first = content.sections[0]
  assert.deepEqual(first.blocks.map(b => b.type), ['p', 'p', 'callout', 'figure', 'p'])
  const fig = first.blocks[3]
  assert.equal(fig.caption, 'Fig. 1. Relative locations only.')
  assert.equal(fig.alt, 'Jerusalem')
  assert.deepEqual(fig.region, { page: 1, x0: 36, y0: 277, x1: 360, y1: 383 })
  // The importer fills in the picture; a failed picture falls back to the figure's words.
  const list = figureRegions(content)
  assert.equal(list.length, 1)
  applyFigureImages(content, list, [{ src: 'data:image/png;base64,AA', width: 324, height: 106 }])
  assert.equal(first.blocks[3].image.width, 324); assert.equal(first.blocks[3].region, undefined)
  const again = parseStudyPages(pages, {}).content
  applyFigureImages(again, figureRegions(again), [null])
  assert.deepEqual(again.sections[0].blocks[3], { type: 'callout', title: '', text: 'Jerusalem' })
})

test('written answers follow their questions when a re-read shifts block positions', () => {
  const old = { sections: [{ id: 's1', blocks: [{ type: 'p', text: 'Intro' }, { type: 'cards', items: [] }, { type: 'cards', items: [] }, { type: 'question', n: 1, text: 'Who was king?' }, { type: 'h', text: 'Journal', write: true }] }] }
  const fresh = { sections: [{ id: 's1', blocks: [{ type: 'p', text: 'Intro' }, { type: 'figure', alt: 'map' }, { type: 'question', n: 1, text: 'Who was king?' }, { type: 'h', text: 'Journal', write: true }] }] }
  assert.deepEqual(remapResponses(old, fresh, { 's1:3': 'Jehoiakim', 's1:4': 'Notes', 's1:9': 'kept', 's1:0': '' }), { 's1:2': 'Jehoiakim', 's1:3': 'Notes', 's1:9': 'kept' })
})

test('series standards default to Brian’s prompts, with the Israel emphasis for kings of Israel', () => {
  assert.match(DEFAULT_STANDARDS.character, /20,000–25,000 words/)
  assert.match(DEFAULT_STANDARDS.workbook, /1689 London Baptist Confession/)
  assert.match(standardsFor({ title: 'The Heart of a King · Israel' }, 'character'), /sin of Jeroboam/)
  assert.doesNotMatch(standardsFor({ title: 'The Heart of a King · Judah' }, 'character'), /sin of Jeroboam/)
  assert.equal(standardsFor({ standards: 'My own words' }, 'workbook'), 'My own words')
})

test('cover art made of one large shape is imported without requiring small details', () => {
  const pages = workbookPages()
  pages[0].drawings = [
    { x0: 39, y0: 240, x1: 357, y1: 420, curved: true },
    { x0: 95, y0: 260, x1: 295, y1: 400, curved: true },
  ]
  assert.deepEqual(figureFrames(pages[0]).map(f => [f.detail, f.inner]), [[0, 1]])
  const { content } = parseStudyPages(pages)
  assert.equal(content.cover.title, 'The Test Study')
  assert.deepEqual(content.cover.region, { page: 0, x0: 36, y0: 237, x1: 360, y1: 423 })
  const regions = figureRegions(content)
  assert.equal(regions.length, 1)
  const img = { src: 'data:image/png;base64,AA', width: 324, height: 186 }
  applyFigureImages(content, regions, [img])
  assert.deepEqual(content.cover.image, img)
  assert.equal(content.cover.region, undefined)
})

test('an empty decorative cover frame does not create a picture', () => {
  const pages = workbookPages()
  pages[0].drawings = [{ x0: 39, y0: 240, x1: 357, y1: 420, curved: true }]
  assert.equal(parseStudyPages(pages).content.cover.region, undefined)
})

function tablePages(items, drawings) {
  const pages = workbookPages()
  const p = pages[1]
  p.items = p.items.filter(it => it.y < 200 || it.y > 575)
  p.items.push(...items, item('Body text remains outside the table and is not a row.', 'Merriweather-Regular', 10.3, 39, 410, 300))
  // Real study pages have far more body text than table text.
  for (let y = 435; y <= 550; y += 15) p.items.push(item('A long body paragraph, included so that the regular body font remains the most common style.', 'Merriweather-Regular', 10.3, 39, y, 300))
  p.drawings = drawings
  return pages
}
const tableCell = (text, x, y, bold = false, w) => item(text, bold ? 'Lato-Bold' : 'Lato-Regular', 9.5, x, y, w)
const band = (y0, y1) => ({ x0: 39, y0, x1: 357, y1, curved: false })
const tablesIn = pages => parseStudyPages(pages).content.sections.flatMap(s => s.blocks.filter(b => b.type === 'table'))

test('filled PDF row bands keep wrapped comparison cells together, including one-sided wraps', () => {
  const cells = [
    tableCell('Kings', 45, 223, true), tableCell('Chronicles', 194, 223, true),
    tableCell('Identifies him as Azariah; age and', 45, 243, false, 136), tableCell('Identifies him as Uzziah; same age and', 194, 243, false, 151),
    tableCell('reign', 45, 255), tableCell('length of reign', 194, 255),
    tableCell('Commends his conduct; retains', 45, 275, false, 135), tableCell('Commends his conduct; emphasizes', 194, 275, false, 150),
    tableCell('high-place qualification', 45, 287), tableCell('seeking God', 194, 287),
    tableCell('Notes Jotham’s governing role', 45, 307, false, 132), tableCell('Notes Jotham’s role and exclusion', 194, 307, false, 145),
    tableCell('from the LORD’s house', 194, 319),
    tableCell('Burial in the city of David', 45, 339), tableCell('Burial in royal burial field', 194, 339),
  ]
  const pages = tablePages(cells, [band(210, 230), band(230, 262), band(262, 294), band(294, 326), band(326, 346)])
  const [table] = tablesIn(pages)
  assert.deepEqual(table, { type: 'table', header: ['Kings', 'Chronicles'], rows: [
    ['Identifies him as Azariah; age and reign', 'Identifies him as Uzziah; same age and length of reign'],
    ['Commends his conduct; retains high-place qualification', 'Commends his conduct; emphasizes seeking God'],
    ['Notes Jotham’s governing role', 'Notes Jotham’s role and exclusion from the LORD’s house'],
    ['Burial in the city of David', 'Burial in royal burial field'],
  ] })
  assert.ok(parseStudyPages(pages).content.sections[0].blocks.some(b => b.text === 'Body text remains outside the table and is not a row.'))
})

test('horizontal rules preserve multi-line headers, three columns, and intentionally blank cells', () => {
  const cells = [
    tableCell('First', 45, 223, true), tableCell('Second', 148, 223, true), tableCell('Third', 247, 223, true),
    tableCell('column', 148, 235, true), tableCell('column', 247, 235, true),
    tableCell('A', 45, 255), tableCell('B first', 148, 255), tableCell('C first', 247, 255),
    tableCell('B second', 148, 267), tableCell('C second', 247, 267),
    tableCell('D', 45, 287), tableCell('F', 247, 287),
  ]
  // A separate ruling after the table does not become a blank row.
  const [table] = tablesIn(tablePages(cells, [210, 242, 274, 294, 315].map(y => band(y, y))))
  assert.deepEqual(table.header, ['First', 'Second column', 'Third column'])
  assert.deepEqual(table.rows, [['A', 'B first B second', 'C first C second'], ['D', '', 'F']])
})

test('a borderless table uses clearly different line and row spacing, not every baseline as a row', () => {
  const cells = [
    tableCell('First', 45, 223, true), tableCell('Second', 194, 223, true),
    tableCell('a long', 45, 243), tableCell('one long', 194, 243),
    tableCell('entry', 45, 255), tableCell('entry', 194, 255),
    tableCell('new', 45, 275), tableCell('another', 194, 275),
  ]
  const [table] = tablesIn(tablePages(cells, []))
  assert.deepEqual(table.header, ['First', 'Second'])
  assert.deepEqual(table.rows, [['a long entry', 'one long entry'], ['new', 'another']])
})
