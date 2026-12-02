// Logos Library: parse a Logos "Export library" CSV, file each resource into
// the same category / subcategory / filing-name scheme as the physical
// shelves, and shape rows for the books table (format = 'logos').
// Pure functions, no I/O.
import { CANON_BOOKS, normalizeFilingName, suggestFilingName } from './shelfLabels.js'

// ---------------------------------------------------------------- CSV

// RFC 4180 parser: quoted fields, doubled quotes, newlines inside quotes.
export function parseCsv(text) {
  const src = String(text || '').replace(/^﻿/, '')
  const rows = []
  let row = [], field = '', quoted = false
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"') { if (src[i + 1] === '"') { field += '"'; i++ } else quoted = false }
      else field += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(field); field = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(field); rows.push(row); row = []; field = ''
    } else field += ch
  }
  if (field || row.length) { row.push(field); rows.push(row) }
  return rows.filter(r => r.some(cell => cell.trim()))
}

const REQUIRED = ['Resource ID', 'Title', 'Resource Type', 'Authors']

// Returns { resources, error }. Each resource is keyed by the export's headers.
export function parseLogosExport(text) {
  const rows = parseCsv(text)
  if (!rows.length) return { resources: [], error: 'The file is empty.' }
  const header = rows[0].map(h => h.trim())
  const missing = REQUIRED.filter(h => !header.includes(h))
  if (missing.length) return { resources: [], error: `This doesn’t look like a Logos library export. Missing columns: ${missing.join(', ')}.` }
  const seen = new Set()
  const resources = []
  for (const cells of rows.slice(1)) {
    const r = Object.fromEntries(header.map((h, i) => [h, (cells[i] ?? '').trim()]))
    if (!r['Resource ID'] || !(r.Title || r['Logos Title']) || seen.has(r['Resource ID'])) continue
    seen.add(r['Resource ID'])
    resources.push(r)
  }
  return { resources, error: resources.length ? '' : 'No resources were found in the file.' }
}

const list = value => String(value || '').split(';').map(s => s.trim().replace(/\.$/, '')).filter(Boolean)

// ---------------------------------------------------------------- Bible books

const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '')
const BOOK_BY_SLUG = new Map(CANON_BOOKS.map(([key, , name]) => [slug(name), key]))
for (const [alias, key] of [['psalm', 'ps'], ['songofsongs', 'song'], ['songofsolomon', 'song'], ['canticles', 'song'], ['qoheleth', 'eccl'], ['revelationofjohn', 'rev'], ['apocalypse', 'rev']]) BOOK_BY_SLUG.set(alias, key)
const CANON_RANK = new Map(CANON_BOOKS.map(([key], i) => [key, i]))
const BOOK_NAMES = CANON_BOOKS.map(([key, , name]) => [key, name]).concat([['ps', 'Psalm'], ['song', 'Song of Songs']])

// Bible books a resource is about, from Logos tags ("1-chronicles") and
// Library of Congress subjects ("Bible. O.T. 1 Samuel--Commentaries").
export function bibleBooksFrom({ tags = [], subjects = [] }) {
  const found = new Set()
  for (const t of tags) { const k = BOOK_BY_SLUG.get(slug(t)); if (k) found.add(k) }
  for (const s of subjects) {
    const m = /^Bible\.\s*(?:O\.\s*T\.|N\.\s*T\.)?\s*([^-]+?)\s*(?:--|$)/.exec(s)
    if (m) { const k = BOOK_BY_SLUG.get(slug(m[1])); if (k) found.add(k) }
  }
  return [...found].sort((a, b) => CANON_RANK.get(a) - CANON_RANK.get(b))
}
export function bibleBooksInTitle(title) {
  const t = ` ${String(title || '').toLowerCase()} `
  return BOOK_NAMES.filter(([, name]) => new RegExp(`[^a-z]${name.toLowerCase().replace(/ /g, '\\s+')}[^a-z]`).test(t)).map(([key]) => key)
}

const GROUPS = [
  ['cor', ['1cor', '2cor']],
  ['phil_phlm', ['phil', 'col', '1thess', '2thess', '1tim', '2tim', 'titus', 'phlm']],
  ['nah_zeph', ['nah', 'hab', 'zeph']],
  ['postexilic', ['hag', 'zech', 'mal']],
]
// One commentary subcategory for a set of books: a single book, a known
// group (Corinthians, Nahum–Zephaniah…), the first of a short run, or the
// whole-Bible shelf when it spans more than three books.
export function commentarySubFor(books) {
  if (!books.length) return null
  if (books.length === 1) return books[0]
  for (const [key, members] of GROUPS) if (books.every(b => members.includes(b)) && (key !== 'phil_phlm' || books.includes('phil'))) return key
  return books.length > 3 ? 'whole' : books[0]
}

// ---------------------------------------------------------------- classification

const BIBLE_VERSIONS = [
  ['nkjv', /\bNKJV\b|New King James/i], ['kjv', /\bKJV\b|King James|Authori[sz]ed (?:English )?Version/i],
  ['nasb', /\bNASB\b|New American Standard/i], ['csb', /\b(?:H?CSB)\b|Christian Standard/i],
  ['esv', /\bESV\b|English Standard/i], ['niv', /\bNIV\b|New International Version/i],
  ['nlt', /\bNLT\b|New Living Translation/i], ['phillips', /Phillips/i],
]
const ORIGINAL = /\b(greek|hebrew|aramaic|latin|septuagint|lxx|vulgate|targum|syriac|coptic|peshitta|biblegreek|biblehebrew|biblearamaic|sblgnt|na28|bhs|textus receptus|morpholog|interlinear|manuscript)/i

// Topic rules for books whose resource type says little (monographs,
// collected works, studies). Checked against subjects, then Logos tags, then
// the title, so precise catalog subjects outrank loose tags.
const TOPICS = [
  [/\bfiction\b|\bnovels?\b|allegor|pilgrim'?s progress/, 'lit', 'fiction'],
  [/\bsermons?\b/, 'dev', 'sermons'],
  [/introduction to the (?:old|new) testament|introduction to the (?:general epistles|gospels|pentateuch|prophets|epistles|historical books)|(?:old|new) testament (?:introduction|survey)|survey of the (?:old|new) testament/, 'bib', 'intro'],
  [/sermon outlines?|sermonoutlines|illustrations|quotations/, 'dev', 'helps'],
  [/creation|evolution|darwin|intelligent design|young[- ]earth|old[- ]earth|origins|religion and science|\bscience\b|genesis flood/, 'sci', 'creation'],
  [/resurrection|historical jesus|historicity|reliability|jesus christ--historicity/, 'apol', 'evidence'],
  [/apologetic|skeptic|atheis|existence of god|worldview|unbelie/, 'apol', 'general'],
  [/islam|muslim|mormon|cults?\b|world religions|religions\b|evangelis|witnessing|soul[- ]winning/, 'apol', 'outreach'],
  [/textual criticism|criticism, textual|septuagint|transmission|canon\b|translating|translation/, 'bib', 'text_crit'],
  [/greek language|hebrew language|aramaic language|biblical greek|biblical hebrew|\bgrammar\b|lexicon|vocabulary/, 'bib', 'lang'],
  [/archaeolog|antiquities|ancient near east|middle east--|background|second temple|dead sea|qumran|josephus|philo\b|judaism|jews--history|manners and customs|roman empire|greco-roman/, 'bib', 'context'],
  [/missions?\b|missionar|persecution|martyr|unreached/, 'hist', 'missions'],
  [/biograph|church history|historychurch|history of|reformation|church fathers|churchfathers|church-fathers|patristic|early church|fathers of the church|puritans--|--history|autobiograph|memoir|diaries|correspondence|letters/, 'hist', 'history'],
  [/eschatolog|prophec|end times|millenni|heaven|\bhell\b|angels?\b|demon|satan|devil|spiritual warfare|second advent|second coming|rapture|antichrist|future life|death\b/, 'doct', 'last_things'],
  [/christolog|trinity|holy spirit|pneumatolog|jesus christ--person|incarnation|deity|doctrine of god|god--attributes|attributes of god|god \(christianity\)|providence|sovereignty/, 'doct', 'god_christ'],
  [/baptism|lord'?s supper|sacrament|eucharist/, 'church', 'ordinances'],
  [/preaching|homiletic|sermon preparation|pastoral|pastors?\b|clergy|counsel|elders|leadership|church officers|ministry/, 'church', 'preaching'],
  [/salvation|justification|soteriolog|atonement|predestination|election|regeneration|conversion|assurance|covenant|calvinis|arminian|reformed|confession|catechism|creeds|law and gospel|grace\b|\bsin\b|repentance/, 'doct', 'salvation'],
  [/systematic|dogmatic|theology, doctrinal|doctrinal theology|biblical theology|theologysystematic|systematic-theology|doctrine/, 'doct', 'systematic'],
  [/ecclesiolog|\bchurch\b|church--|worship|liturgy|hymn|church music|sabbath|lord'?s day/, 'church', 'church_life'],
  [/marriage|family|parent|child|youth|\bmen\b|manhood|women|womanhood|husband|wife|sexual|singleness|home\b/, 'life', 'family'],
  [/ethic|moral|culture|politic|social|abortion|justice|economics|bioethic|technology/, 'life', 'ethics'],
  [/hermeneutic|interpretation|understanding the bible|guide to the bible|bible handbook|the bible story|bible--study|study and teaching|bible study|biblestudy|bible-study|how to read|inductive/, 'ref', 'method'],
  [/prayer|devotion|meditation|spiritual life|spirituality|communion with god|contemplat|puritan|psalms--devotional/, 'dev', 'devotion'],
  [/christian life|christianliving|discipleship|sanctification|holiness|spiritual growth|spiritual formation|suffering|anxiety|joy|humility/, 'life', 'growth'],
  [/theology/, 'doct', 'systematic'],
]
function topicFor(texts) {
  for (const text of texts) {
    const t = text.toLowerCase()
    if (!t) continue
    for (const [re, category, subcategory] of TOPICS) if (re.test(t)) return { category, subcategory }
  }
  return null
}

const TYPE = {
  journal: ['Journal'], magazine: ['Magazine'],
  media: ['Media Collection'], courses: ['Courseware Media Collection', 'Courseware Textbook', 'Lecture'],
  software: ['Interactive'], lexicons: ['Lexicon', 'Grammar', 'Thesaurus', 'Clause Visualization'],
  dictionaries: ['Encyclopedia', 'Dictionary', 'Glossary', 'Handbook'], maps: ['Atlas', 'Biblical Places Maps', 'Biblical People Diagrams'],
  tools: ['Bible Concordance', 'Bible Harmony', 'Bible Cross-Reference Index', 'Lectionary'],
  bible: ['Bible'], studyBible: ['Study Bible', 'Bible Notes'], original: ['Ancient Manuscript', 'Bible Apparatus', 'Apparatus'],
  intro: ['New Testament Introduction', 'Old Testament Introduction', 'New Testament Survey', 'Old Testament Survey'],
  systematic: ['Systematic Theology', 'Biblical Theology'], confessional: ['Confessional Document', 'Catechism'],
  history: ['Church History', 'Biography', 'Autobiography', 'Letters'], devotional: ['Devotional', 'Calendar Devotional', 'Prayers', 'Poetry'],
  sermons: ['Sermons'], helps: ['Sermon Outlines', 'Illustrations', 'Quotations'],
  commentary: ['Bible Commentary', 'Commentary'], study: ['Bible Study', 'Study Guide', 'Workbook'],
}
const is = (type, group) => TYPE[group].includes(type)

// { category, subcategory } for one parsed export row.
export function classifyLogosResource(r) {
  const type = r['Resource Type'] || ''
  const tags = list(r['Community Tags']).map(t => t.toLowerCase())
  const subjects = list(r.Subjects)
  const title = r.Title || r['Logos Title'] || ''
  const tagText = tags.join(' ')
  const all = `${title} ${r['Abbreviated Title'] || ''} ${tagText} ${subjects.join(' ')} ${r.Languages || ''}`
  const books = bibleBooksFrom({ tags, subjects })
  const titleBooks = bibleBooksInTitle(title)
  const at = (category, subcategory) => ({ category, subcategory })
  const nonEnglish = r.Languages && !/english/i.test(r.Languages)

  if (is(type, 'journal')) return at('per', 'journals')
  if (is(type, 'magazine')) return at('per', 'magazines')
  if (is(type, 'courses')) return at('tools', 'courses')
  if (is(type, 'media')) return at('tools', 'media')
  if (is(type, 'software') || (type === 'Manual' && /documentation|dataset|logos/.test(tagText))) return at('tools', 'software')
  if (is(type, 'lexicons') || (is(type, 'dictionaries') && /lexicon|greek|hebrew|aramaic|grammar/.test(tagText))) return at('bib', 'lexicons')
  if (type === 'Handbook' && books.length) return at('comm', commentarySubFor(books))
  if (is(type, 'dictionaries')) return at('ref', 'dict')
  if (is(type, 'maps')) return at('ref', 'geog')
  if (is(type, 'tools')) return at('ref', 'tools')
  if (is(type, 'studyBible')) return at('bible', 'study')
  if (is(type, 'original') || (type === 'Ancient Manuscript Translation' && /targum|bible/.test(tagText))) return at('bible', 'original')
  if (type === 'Ancient Manuscript Translation') return at('bib', 'context')
  if (is(type, 'bible')) {
    if (nonEnglish || ORIGINAL.test(`${tagText} ${title}`)) return at('bible', 'original')
    const name = `${title} ${r['Abbreviated Title'] || ''} ${r['Logos Abbreviated Title'] || ''}`
    const version = BIBLE_VERSIONS.find(([, re]) => re.test(name))
    return at('bible', version ? version[0] : 'other')
  }
  if (is(type, 'intro')) return at('bib', 'intro')
  if (is(type, 'systematic')) return at('doct', 'systematic')
  if (is(type, 'confessional')) return at('doct', 'salvation')
  if (type === 'Hymnal') return at('church', 'church_life')
  if (is(type, 'history')) return at('hist', /missions?\b|missionar|martyr/.test(all.toLowerCase()) ? 'missions' : 'history')
  if (is(type, 'devotional')) return at('dev', 'devotion')
  if (is(type, 'sermons')) return at('dev', 'sermons')
  if (is(type, 'helps')) return at('dev', 'helps')
  if (is(type, 'commentary')) return at('comm', commentarySubFor(books.length ? books : titleBooks) || 'whole')
  if (is(type, 'study') && (books.length || titleBooks.length)) return at('comm', commentarySubFor(books.length ? books : titleBooks))
  // A monograph or collected work about a book of the Bible files with the
  // commentaries ("Commentaries & Bible-book studies"), but only when the
  // title names that book, since loose tags are common.
  // Collected works stay together as a set, filed by author.
  if (type === 'Collected Work') return at('lit', 'collected')
  const studyTitle = /\b(?:a study (?:in|of)|studies in|commentary|exposition|sermons on|notes on|lectures on|for you)\b/i.test(title)
  const named = titleBooks.filter(b => studyTitle || books.includes(b) || subjects.some(s => /^Bible\./.test(s)))
  if (named.length && named.length <= 3) return at('comm', commentarySubFor(named))
  const topic = topicFor([subjects.join(' | '), tagText, title])
  if (topic) return topic
  if (is(type, 'study')) return at('ref', 'method')
  return at('life', 'growth')
}

// ---------------------------------------------------------------- rows

// "MacArthur, John F., Jr." -> "John F. MacArthur Jr."
export function naturalName(name) {
  const parts = String(name || '').split(',').map(s => s.trim()).filter(Boolean)
  if (parts.length < 2) return parts[0] || ''
  const [last, first, ...rest] = parts
  return [first, last, ...rest].join(' ')
}
const PUBLISHER_NOISE = /\b(inc|llc|ltd|co|company|publishers?|publishing|publications|house|press|books|corporation|corp)\b\.?/gi
export function publisherFilingName(publisher) {
  const name = String(publisher || '').split(/[;:,]/)[0].replace(PUBLISHER_NOISE, '').replace(/\s+/g, ' ').trim()
  return normalizeFilingName(name).slice(0, 60)
}
// Corporate authors ("American Bible Society") file under their name, not
// their last word.
const CORPORATE = /\b(society|press|conference|institute|foundation|publishers?|publishing|church|assembly|committee|ministr(?:y|ies)|software|association|council|seminary|university|college|staff|team|editors|translators|project|bible)\b/i
export function logosFilingName(r) {
  const first = String(r.Authors || '').split(';')[0].trim()
  const fromAuthor = !first.includes(',') && CORPORATE.test(first) ? publisherFilingName(first) : suggestFilingName(first)
  return (fromAuthor || publisherFilingName(r.Publishers) || normalizeFilingName(r.Series) || 'LOGOS').slice(0, 60)
}

// Metadata that a re-import refreshes. Reading status, notes and any
// category the owner changed are left alone.
export function logosMetadata(r) {
  const authors = String(r.Authors || '').split(';').map(naturalName).filter(Boolean)
  const subjects = list(r.Subjects)
  return {
    title: (r.Title || r['Logos Title']).slice(0, 1000),
    author: authors.join('; ').slice(0, 1000) || null,
    publisher: r.Publishers?.slice(0, 500) || null,
    pub_date: r['Publication Date'] || null,
    subjects,
    logos: {
      type: r['Resource Type'] || null,
      series: r.Series || null,
      abbreviation: r['Abbreviated Title'] || r['Logos Abbreviated Title'] || null,
      edition: r.Edition || null,
      license: r.License || null,
      languages: list(r.Languages),
      community_tags: list(r['Community Tags']),
      my_tags: list(r['My Tags']),
      electronic_date: r['Electronic Publication Date'] || null,
    },
  }
}

// A new books row for one resource.
export function logosBookRow(r, userId) {
  const { category, subcategory } = classifyLogosResource(r)
  return {
    user_id: userId,
    format: 'logos',
    logos_resource_id: r['Resource ID'],
    ...logosMetadata(r),
    tags: [],
    reading_status: 'unread',
    shelf_category: category,
    shelf_subcategory: subcategory,
    shelf_author: logosFilingName(r),
    cover_url: logosCoverUrl(r['Resource ID']),
  }
}

export const isLogos = book => book?.format === 'logos'

// Opens the resource in the Logos app (or Logos on the web) via Faithlife's
// resource link service.
// Faithlife's public cover image for a resource: "LLS:EEC09SA" ->
// https://covers.logoscdn.com/lls_eec09sa/cover.jpg. BookCover falls back to
// the title card if an image fails to load.
export function logosCoverUrl(resourceId) {
  const id = String(resourceId || '').trim().toLowerCase().replace(':', '_')
  return id ? `https://covers.logoscdn.com/${encodeURIComponent(id)}/cover.jpg` : null
}

export function logosOpenUrl(book) {
  const id = String(book?.logos_resource_id || '').replace(/^LLS:/i, '').toLowerCase()
  return id ? `https://ref.ly/logosres/${encodeURIComponent(id)}` : null
}

// Logos-only resource kinds left out of the import by default.
export const TOOL_CATEGORY = 'tools'
