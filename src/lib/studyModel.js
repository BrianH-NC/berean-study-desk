// Pure helpers for the Studies section: how studies are filed (category, then series family,
// then series), theme filters, the reader's table of contents, and booklet page order.

export const DEFAULT_CATEGORIES = ['Character Studies', 'Ancient Near East & Idolatry', 'Book Studies', 'Topical Studies']
export const EDITIONS = [
  { id: 'reading', label: 'Reading Edition', sub: '5.5 × 8.5 in · sequential pages' },
  { id: 'booklet', label: 'Booklet Printing Edition', sub: 'US Letter landscape · print double-sided, flip on short edge' },
]

const byNumberThenTitle = (a, b) => (a.number ?? 9999) - (b.number ?? 9999) || String(a.title).localeCompare(String(b.title))

// [{ category, families: [{ family, series: [{ series, studies }] }], loose: [studies without a series] }]
export function fileStudies(studies = [], seriesList = []) {
  const seriesById = new Map(seriesList.map(s => [s.id, s]))
  const categories = new Map()
  const category = name => { if (!categories.has(name)) categories.set(name, { category: name, families: new Map(), loose: [] }); return categories.get(name) }
  for (const s of seriesList) {
    const c = category(s.category || 'Topical Studies'), fam = s.family || s.title
    if (!c.families.has(fam)) c.families.set(fam, { family: fam, series: [] })
    c.families.get(fam).series.push({ series: s, studies: [] })
  }
  for (const study of studies) {
    const s = seriesById.get(study.series_id)
    if (s) {
      const c = category(s.category || 'Topical Studies')
      const fam = c.families.get(s.family || s.title)
      fam.series.find(x => x.series.id === s.id).studies.push(study)
    } else category(study.category || 'Topical Studies').loose.push(study)
  }
  const order = name => { const i = DEFAULT_CATEGORIES.indexOf(name); return i < 0 ? 99 : i }
  return [...categories.values()].sort((a, b) => order(a.category) - order(b.category) || a.category.localeCompare(b.category)).map(c => ({
    category: c.category,
    families: [...c.families.values()].sort((a, b) => a.family.localeCompare(b.family)).map(f => ({ ...f, series: f.series.sort((a, b) => (a.series.position || 0) - (b.series.position || 0) || a.series.title.localeCompare(b.series.title)).map(x => ({ ...x, studies: x.studies.sort(byNumberThenTitle) })) })),
    loose: c.loose.sort(byNumberThenTitle),
  }))
}

// Every theme used, most used first, for the filter chips.
export function themeCounts(studies = []) {
  const counts = new Map()
  for (const s of studies) for (const t of s.themes || []) { const key = t.trim(); if (key) counts.set(key, (counts.get(key) || 0) + 1) }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([theme, count]) => ({ theme, count }))
}

export function matchesFilter(study, { themes = [], query = '' } = {}) {
  const has = new Set((study.themes || []).map(t => t.toLowerCase()))
  if (themes.length && !themes.every(t => has.has(t.toLowerCase()))) return false
  const q = query.trim().toLowerCase()
  if (!q) return true
  return [study.title, study.subtitle, study.passages, ...(study.themes || [])].some(v => String(v || '').toLowerCase().includes(q))
}

// The reader's contents: parts with their sections, in order.
export function tableOfContents(content) {
  const groups = []
  for (const s of content?.sections || []) {
    const last = groups[groups.length - 1]
    if (!last || last.part !== (s.part || '')) groups.push({ part: s.part || '', sections: [s] })
    else last.sections.push(s)
  }
  return groups
}

export const sectionLabel = s => `${s.number != null ? `${s.number}. ` : ''}${s.title || 'Untitled section'}`

// Stable keys for written answers: section id plus block position.
export const responseKey = (sectionId, index) => `${sectionId}:${index}`

export function wordCount(content) {
  let n = 0
  const add = t => { if (typeof t === 'string') n += t.split(/\s+/).filter(Boolean).length }
  for (const s of content?.sections || []) for (const b of s.blocks || []) {
    add(b.text); add(b.title); add(b.caption)
    for (const i of b.items || []) { if (typeof i === 'string') add(i); else { add(i.text); add(i.def); add(i.term); add(i.label) } }
    for (const r of b.rows || []) r.forEach(add)
  }
  return n
}

export function generationProgress(content) {
  const sections = content?.sections || []
  const done = sections.filter(s => s.status === 'done').length
  return { done, total: sections.length, complete: sections.length > 0 && done === sections.length }
}

// Saddle-stitch imposition for a booklet: pages padded to a multiple of four, then each sheet side
// holds two pages side by side. Side 1 of the outer sheet is [last, 1], side 2 is [2, last-1], and so
// on inward. Printed double-sided with short-edge flipping, the stack folds into reading order.
export function bookletOrder(pageCount) {
  const total = Math.max(4, Math.ceil(pageCount / 4) * 4)
  const sides = []
  for (let i = 0; i < total / 2; i++) {
    const left = i % 2 === 0 ? total - i : i + 1
    const right = i % 2 === 0 ? i + 1 : total - i
    sides.push([left <= pageCount ? left : null, right <= pageCount ? right : null])
  }
  return { total, sheets: total / 4, sides }
}

// "When_the_Word_Is_Rejected_-_Jehoiakim_Reading_Edition.pdf" → "When the Word Is Rejected - Jehoiakim"
export function baseTitleFromFilename(name = '') {
  return name.replace(/\.pdf$/i, '').replace(/^[0-9a-f]{8}-/i, '').replace(/[_ ](Reading|Booklet)([_ ]Printing)?[_ ]Edition$/i, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim()
}

// Pairs a set of chosen PDFs into studies: each base title gets its reading and booklet editions.
export function pairStudyFiles(files = []) {
  const groups = new Map()
  for (const file of files) {
    const base = baseTitleFromFilename(file.name)
    const edition = /booklet|printing|imposed/i.test(file.name) ? 'booklet' : 'reading'
    if (!groups.has(base)) groups.set(base, { base, reading: null, booklet: null })
    const g = groups.get(base)
    if (g[edition]) g.extra = [...(g.extra || []), file]; else g[edition] = file
  }
  return [...groups.values()]
}

export const fileSlug = text => String(text || 'Study').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '_').slice(0, 120) || 'Study'
export const editionFilename = (study, edition) => `${fileSlug(study.title)}_${edition === 'booklet' ? 'Booklet_Printing_Edition' : 'Reading_Edition'}.pdf`

// When a study is read again from its PDF, block positions can shift (an illustration replaces the
// boxes it was drawn with), so written answers move to the block with the same words.
export function remapResponses(oldContent, newContent, responses = {}) {
  const sig = b => b ? `${b.type}|${String(b.text || '').replace(/\s+/g, ' ').trim().toLowerCase()}` : ''
  const blockAt = (content, key) => {
    const [sid, idx] = String(key).split(':')
    return content?.sections?.find(s => s.id === sid)?.blocks?.[Number(idx)]
  }
  const fresh = new Map()
  for (const s of newContent?.sections || []) s.blocks.forEach((b, i) => { const k = sig(b); if (!fresh.has(k)) fresh.set(k, []); fresh.get(k).push(responseKey(s.id, i)) })
  const out = {}, moved = new Set()
  for (const [key, value] of Object.entries(responses || {})) {
    if (!value) continue
    const old = blockAt(oldContent, key)
    const candidates = old ? (fresh.get(sig(old)) || []).filter(k => !moved.has(k)) : []
    const target = candidates.includes(key) ? key : candidates[0] || key
    if (out[target]) { out[key] = value; continue }
    out[target] = value; moved.add(target)
  }
  return out
}
