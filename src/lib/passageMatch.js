// Passage connections use canonical Scripture references rather than substring matching.
// Keep selections disjoint: selecting 16 and 18 does not select 17.
import { CANONICAL_BOOKS } from './bibleBookNames.js'
import { findReferences } from './scriptureTagger.js'
import { parseSermonReferences } from './passageSermons.js'
import { primaryRefSegments } from './primaryText.js'
import { overlaps } from './dailyStudyModel.js'
import { verseCount } from './verseCounts.js'

export function selectedRanges(verses = []) {
  const ranges = []
  for (const verse of [...new Set(verses)].filter(n => Number.isInteger(n) && n > 0).sort((a, b) => a - b)) {
    const last = ranges.at(-1)
    if (last && verse === last.end + 1) last.end = verse
    else ranges.push({ start: verse, end: verse })
  }
  return ranges
}

export function passageScope(book, chapter, range, verses = []) {
  const ranges = selectedRanges(verses)
  return (ranges.length ? ranges : [range || {}]).map(r => ({ book, chapter, verseStart: r.start, verseEnd: r.end }))
}

export function selectionReference(book, chapter, verses) {
  return selectedRanges(verses).map(({ start, end }) => book + ' ' + chapter + ':' + start + (end !== start ? '–' + end : '')).join('; ')
}

function validRef(r) {
  const count = verseCount(CANONICAL_BOOKS.indexOf(r.book) + 1, Number(r.chapter))
  return count > 0 && (r.verseStart == null || (r.verseStart > 0 && r.verseStart <= count && (r.verseEnd || r.verseStart) >= r.verseStart && (r.verseEnd || r.verseStart) <= count))
}

function spanReferences(span) {
  const bookNumber = CANONICAL_BOOKS.indexOf(span.book) + 1
  const firstCount = verseCount(bookNumber, span.startChapter)
  const lastCount = verseCount(bookNumber, span.endChapter)
  if (!firstCount || !lastCount || span.startVerse > firstCount || (!span.wholeChapter && span.endVerse > lastCount)) return []
  const refs = []
  for (let chapter = span.startChapter; chapter <= span.endChapter; chapter++) {
    const count = verseCount(bookNumber, chapter)
    const whole = span.wholeChapter || (chapter > span.startChapter && chapter < span.endChapter)
    const ref = { book: span.book, chapter, verseStart: whole ? null : chapter === span.startChapter ? span.startVerse : 1,
      verseEnd: whole ? null : chapter === span.endChapter ? span.endVerse : count }
    if (validRef(ref)) refs.push(ref)
  }
  return refs
}

// Structured reference fields can use the existing sermon parser for chapter
// ranges and inherited book/chapter shorthand. Prose uses the tagger to find
// named anchors, then the same parser for lists and cross-chapter boundaries.
export function passageReferences(text, structured = false) {
  if (typeof text !== 'string') return []
  const normalized = text.replace(/[–—]/g, '-')
  const spans = structured ? parseSermonReferences(normalized) : []
  // Still scan explicit anchors when an older/less common alias wasn't
  // recognized by the sermon parser. Deduplicate below.
  const found = spans.flatMap(spanReferences)
  let consumed = -1
  for (const anchor of findReferences(normalized)) {
    if (anchor.index < consumed) continue
    let raw = anchor.raw
    const tail = normalized.slice(anchor.index + anchor.length)
    // For a cross-chapter range the tagger reads John 3:22-4; extend to :2.
    // Re-use the structured parser rather than treating 4 as an end verse.
    const cross = /:\s*\d{1,3}\s*-\s*\d{1,3}$/.test(raw) ? tail.match(/^:\s*\d{1,3}(?!\d)/) : null
    if (cross) raw += cross[0]
    else if (!anchor.verseStart) raw += tail.match(/^\s*-\s*\d{1,3}(?!\d)/)?.[0] || ''
    const after = normalized.slice(anchor.index + raw.length)
    const continuation = after.match(/^(?:\s*[,;]\s*\d{1,3}(?::\s*\d{1,3})?(?:\s*-\s*\d{1,3}(?::\s*\d{1,3})?)?)+(?!\d)/)
    if (continuation && (structured || /^\s*[).;\],!?"'”]|^\s*$/.test(after.slice(continuation[0].length)))) raw += continuation[0]
    consumed = anchor.index + raw.length
    // The tagger has already resolved the book. Extract the numeric spec
    // after its name, rather than accidentally using the 1 in 1 John.
    const spec = raw.replace(/^.*?\s+(?=\d{1,3}(?:\s*[:;,-]|\s*$))/, '')
    if (!/^\d/.test(spec)) continue
    found.push(...parseSermonReferences(anchor.book + ' ' + spec).flatMap(spanReferences))
  }
  return [...new Map(found.map(r=>[JSON.stringify(r),r])).values()]
}

export function referencesOverlap(refs, scope) {
  return (refs || []).flatMap(ref => primaryRefSegments(ref).map(r => {
    // Only a generated intermediate cross-chapter endpoint may use the
    // 200 sentinel; an explicitly typed verse 200 is invalid.
    if (ref?.chapterEnd > r.chapter) return { ...r, verseEnd: verseCount(CANONICAL_BOOKS.indexOf(r.book) + 1, r.chapter) }
    return r
  })).some(r => validRef(r) && scope.some(p => overlaps(r, p)))
}

export function citesPassage(text, scope, structured = false) {
  return referencesOverlap(passageReferences(text, structured), scope)
}

// Explicit Notebook relationships count as connections; do not infer a match
// from a book's title, author, or a shared topic alone.
export function indexPassageMaterials(data) {
  const notes = (data.entries || []).filter(n => !n.deleted_at).map(note => ({
    note, filed: passageReferences(note.ref, true),
    mentioned: [note.title, note.body].flatMap(t=>passageReferences(t)),
  }))
  const highlights = (data.book_annotations || []).map(row => ({ row, refs: passageReferences(row.quote) }))
  const quotations = (data.book_quotations || []).map(row => ({ row, refs: [row.quote, row.reflection].flatMap(t=>passageReferences(t)) }))
  const sermons = (data.sermons || []).map(row => ({row, refs: [row.primary_ref, ...(row.detected_refs || []), ...passageReferences(row.primary_text, true)].filter(Boolean)}))
  return { notes, highlights, quotations, sermons }
}

export function passageMaterials(data, scope, index = indexPassageMaterials(data)) {
  const filed = [], mentioned = []
  for (const item of index.notes) {
    if (referencesOverlap(item.filed, scope)) filed.push(item.note)
    else if (referencesOverlap(item.mentioned, scope)) mentioned.push(item.note)
  }
  const matchedNotes = [...filed, ...mentioned]
  const noteIds = new Set(matchedNotes.map(n => n.id))
  const sermonIds = new Set(matchedNotes.map(n => n.sermon_id).filter(Boolean))
  const checkIds = new Set(matchedNotes.map(n => n.doctrine_check_id).filter(Boolean))
  const files = new Map((data.book_files || []).map(f => [f.id, f]))
  const books = new Map((data.books || []).map(b => [b.id, b]))
  const highlights = index.highlights.filter(({row:a,refs}) => files.has(a.file_id) && (noteIds.has(a.entry_id) || referencesOverlap(refs, scope))).map(({row:a}) => {
    const file = files.get(a.file_id)
    return { ...a, book: books.get(file.book_id), file }
  })
  const quotations = index.quotations.filter(({refs}) => referencesOverlap(refs, scope)).map(({row:q}) => ({ ...q, book: books.get(q.book_id) }))
  const sermons = index.sermons.filter(({row:s,refs}) => sermonIds.has(s.id) || referencesOverlap(refs, scope)).map(({row})=>row)
  return { filed, mentioned, matchedNotes, noteIds, checkIds, sermons, highlights, quotations }
}
