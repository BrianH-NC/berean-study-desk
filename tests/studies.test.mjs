import test from 'node:test'
import assert from 'node:assert/strict'
import { bookletOrder, fileStudies, matchesFilter, pairStudyFiles, tableOfContents, themeCounts, wordCount, generationProgress, editionFilename } from '../src/lib/studyModel.js'
import { parseStudyPages, unspace, titleCase, numberFromWords } from '../src/lib/studyImport.js'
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

test('series standards default to Brian’s prompts, with the Israel emphasis for kings of Israel', () => {
  assert.match(DEFAULT_STANDARDS.character, /20,000–25,000 words/)
  assert.match(DEFAULT_STANDARDS.workbook, /1689 London Baptist Confession/)
  assert.match(standardsFor({ title: 'The Heart of a King · Israel' }, 'character'), /sin of Jeroboam/)
  assert.doesNotMatch(standardsFor({ title: 'The Heart of a King · Judah' }, 'character'), /sin of Jeroboam/)
  assert.equal(standardsFor({ standards: 'My own words' }, 'workbook'), 'My own words')
})
