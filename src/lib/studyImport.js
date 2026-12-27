// Turns the text of a study guide PDF (its Reading Edition) into the structured content the
// Studies reader shows: a cover, then sections of paragraphs, sub-headings, boxes, tables,
// quotations, questions with writing space, references and a glossary.
//
// It reads layout, not words: the body font is the most common one, display-font lines start
// sections (the larger of two display sizes marks a part), small capitals above a heading are its
// kicker, indented or smaller text forms a box, and large vertical gaps mark writing space.
// Input is font-and-position text items per page, as pdf.js (studyPdfText.js) or any extractor
// gives them: { width, height, items: [{ str, font, size, x, y (baseline from top), w }] }.

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'in', 'nor', 'of', 'on', 'or', 'the', 'to', 'with'])

export const familyOf = font => String(font || '').replace(/^[A-Z]{6}\+/, '').split(/[-,]/)[0].replace(/(MT|PS)$/, '')
const isBold = font => /bold|black|heavy|semibold/i.test(font || '')
const isItalic = font => /italic|oblique/i.test(font || '')
const isDisplayFamily = family => /playfair|display|caprasimo|cinzel|garamond.?display/i.test(family)
const isSansFamily = family => /lato|raleway|inter|helvetica|arial|sans|roboto|figtree|montserrat|open/i.test(family)
const isUpper = text => /[A-Z]/.test(text) && text === text.toUpperCase()
const round = (n, step = 0.5) => Math.round(n / step) * step

// "R I V A L  G O D S" → "RIVAL GODS"
export function unspace(text) {
  const t = String(text || '').trim()
  if (/^(\S ){2,}\S$/.test(t.replace(/ {2,}/g, ' ')) && / {2,}/.test(t)) return t.split(/ {2,}/).map(w => w.replace(/ /g, '')).join(' ')
  if (/^(\S ){3,}\S$/.test(t)) return t.replace(/ /g, '')
  return t
}

// "THE HEART OF A KING · JUDAH" → "The Heart of a King · Judah"
export function titleCase(text) {
  return String(text || '').toLowerCase().split(/(\s+)/).map((word, i) => {
    if (/^\s+$/.test(word)) return word
    const bare = word.replace(/[^a-z]/g, '')
    if (i > 0 && SMALL_WORDS.has(bare)) return word
    return word.replace(/[a-z]/, c => c.toUpperCase())
  }).join('')
}

export function numberFromWords(text) {
  const m = String(text || '').match(/\bstudy\s+([a-z]+|\d+)\b/i)
  if (!m) return null
  if (/^\d+$/.test(m[1])) return Number(m[1])
  const n = NUMBER_WORDS.indexOf(m[1].toLowerCase())
  return n > 0 ? n : null
}

// Items on one baseline become a line; a wide horizontal gap splits it into cells.
export function linesOf(page) {
  const items = (page.items || []).filter(it => it.str && it.str.trim()).map(it => ({ ...it, family: familyOf(it.font) })).sort((a, b) => a.y - b.y || a.x - b.x)
  const lines = []
  for (const it of items) {
    const line = lines.find(l => Math.abs(l.y - it.y) <= Math.max(1.6, it.size * 0.25))
    if (line) line.items.push(it); else lines.push({ y: it.y, items: [it] })
  }
  return lines.sort((a, b) => a.y - b.y).map(line => {
    const its = line.items.sort((a, b) => a.x - b.x)
    const cells = []
    for (const it of its) {
      const cell = cells[cells.length - 1], prevEnd = cell ? cell.x + cell.w : 0
      if (cell && it.x - prevEnd < Math.max(9, it.size * 1.3)) {
        const gap = it.x - prevEnd
        const space = gap > it.size * 0.12 && !/\s$/.test(cell.runs[cell.runs.length - 1].text) && !/^\s/.test(it.str)
        cell.runs.push({ text: (space ? ' ' : '') + it.str, font: it.font })
        cell.w = Math.max(cell.w, it.x + it.w - cell.x)
      } else cells.push({ x: it.x, w: it.w, runs: [{ text: it.str, font: it.font }] })
    }
    const chars = new Map()
    for (const it of its) { const key = `${it.family}|${round(it.size)}`; chars.set(key, (chars.get(key) || 0) + it.str.length) }
    const [family, size] = [...chars.entries()].sort((a, b) => b[1] - a[1])[0][0].split('|')
    const runs = cells.flatMap(c => c.runs)
    const letters = runs.filter(r => /\w/.test(r.text))
    const textCells = cells.map(c => ({ x: c.x, text: c.runs.map(r => r.text).join('').replace(/\s+/g, ' ').trim() })).filter(c => c.text && c.text !== '›' && c.text !== '→')
    const cellTexts = textCells.map(c => c.text)
    return {
      y: line.y, x: its[0].x, xEnd: Math.max(...its.map(i => i.x + i.w)), family, size: Number(size),
      bold: letters.length > 0 && letters.every(r => isBold(r.font)), italic: letters.length > 0 && letters.every(r => isItalic(r.font)),
      cells: cellTexts, cellX: textCells.map(c => c.x), runs,
      text: cellTexts.join(' '),
      raw: its.map(i => i.str).join(' '),
    }
  })
}

// Inline emphasis for a line whose runs mix styles: *italic* and **bold**.
function marked(line) {
  if (line.italic || line.bold) return line.text
  let out = '', style = ''
  for (const run of line.runs) {
    const s = isBold(run.font) ? '**' : isItalic(run.font) ? '*' : ''
    const text = run.text
    if (!text.trim()) { out += text; continue }
    if (s !== style) {
      const lead = text.match(/^\s*/)[0]
      out = out.replace(/\s*$/, m => { const closing = style; return closing ? closing + m : m })
      out += lead + s; style = s; out += text.slice(lead.length)
    } else out += text
  }
  if (style) out = out.replace(/\s*$/, m => style + m)
  return out.replace(/\*\*\s*\*\*/g, ' ').replace(/(^|[^*])\*\s*\*(?!\*)/g, '$1 ').replace(/\s+/g, ' ').trim()
}

function mode(values) {
  const counts = new Map()
  for (const v of values) counts.set(v, (counts.get(v) || 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
}

const DOT_LEADER = /(\.\s?){5,}\s*\d+\s*$/

function parseCover(lines, body) {
  const cover = { lines: lines.map(l => l.text) }
  const display = lines.filter(l => isDisplayFamily(l.family) || l.size >= body.size * 2.2)
  const titleSize = Math.max(0, ...display.map(l => l.size))
  const titleLines = display.filter(l => Math.abs(l.size - titleSize) < 0.6)
  cover.title = titleLines.map(l => l.text).join(' ').replace(/\s+/g, ' ').trim()
  const afterTitle = lines.filter(l => l.y > (titleLines[titleLines.length - 1]?.y ?? 0))
  const subtitleLines = []
  for (const l of afterTitle) {
    const big = l.size >= body.size * 1.3 && l.size < titleSize && !l.italic && !(isSansFamily(l.family) && isUpper(l.text))
    if (big && (!subtitleLines.length || l.y - subtitleLines[subtitleLines.length - 1].y < l.size * 2.2)) subtitleLines.push(l)
    else if (subtitleLines.length) break
  }
  cover.subtitle = subtitleLines.map(l => l.text).join(' ').replace(/\s+/g, ' ').trim()
  const first = lines[0]
  if (first && first !== titleLines[0] && isSansFamily(first.family) && isUpper(first.text)) cover.series = titleCase(unspace(first.raw || first.text))
  const verse = lines.filter(l => l.italic && l.size > body.size * 1.1 && !titleLines.includes(l))
  if (verse.length) {
    const last = verse[verse.length - 1], ref = lines[lines.indexOf(last) + 1]
    cover.key_verse = { text: verse.map(l => l.text).join(' ').replace(/\s+/g, ' ').replace(/^[“"]|[”"]$/g, '').trim(), ref: ref && !ref.italic && ref.size < body.size ? ref.text : '' }
  }
  for (const l of lines) {
    const m = l.text.match(/^(primary texts?|prophetic texts?|key texts?|texts?)\s*:\s*(.+)$/i)
    if (m) (cover.texts ||= []).push({ label: m[1].replace(/^./, c => c.toUpperCase()), refs: m[2].trim() })
    else if (numberFromWords(l.text) && isUpper(l.text) && isSansFamily(l.family) && l !== first) {
      cover.kicker = titleCase(l.text.replace(/\s*•\s*/g, ' • ')).replace(/ • /g, ' · ')
      cover.number = numberFromWords(l.text)
    } else if ((l.text.match(/ · /g) || []).length >= 2 && !/:/.test(l.text) && !isUpper(l.text)) cover.themes = l.text.split(/\s*·\s*/).map(s => s.trim()).filter(Boolean)
    else if (/character study|bible study|study of/i.test(l.text) && !l.italic && l.size < body.size * 1.3) cover.description = [cover.description, l.text].filter(Boolean).join(' ')
  }
  const lastLine = lines[lines.length - 1]
  if (lastLine && isSansFamily(lastLine.family) && isUpper(lastLine.text) && !numberFromWords(lastLine.text)) cover.tagline = titleCase(lastLine.text)
  // A description split over two lines ("… King Jehoiakim of" / "Judah")
  const descIndex = lines.findIndex(l => cover.description && cover.description.startsWith(l.text))
  if (descIndex >= 0 && lines[descIndex + 1] && lines[descIndex + 1].family === lines[descIndex].family && !/:/.test(lines[descIndex + 1].text) && lines[descIndex + 1].text.split(' ').length <= 3) cover.description += ' ' + lines[descIndex + 1].text
  return cover
}

// PDF text extraction returns baselines, not logical table rows. The Reading Editions
// draw each row as a full-width band or separate it with a horizontal rule. Read
// those edges in the same coordinate system as the text; a wrapped line in either
// column belongs to the row between the same two edges.
function ruledTables(page, lines) {
  const W = page.width || 396
  const wide = (page.drawings || []).filter(d => !d.curved && [d.x0, d.x1, d.y0, d.y1].every(Number.isFinite) && d.x1 - d.x0 >= W * 0.45)
  const tables = []
  const headers = wide.filter(d => d.y1 - d.y0 >= 12 && d.y1 - d.y0 <= 55)
  // Some PDFs use only horizontal strokes, not filled bands.
  const rules = wide.filter(d => d.y1 - d.y0 < 1).sort((a, b) => a.y0 - b.y0)
  for (const rule of rules) {
    const next = rules.find(r => r.y0 - rule.y0 > 1 && Math.abs(r.x0 - rule.x0) <= 2 && Math.abs(r.x1 - rule.x1) <= 2)
    if (next && next.y0 - rule.y0 >= 12 && next.y0 - rule.y0 <= 55) headers.push({ ...rule, y1: next.y0 })
  }
  for (const head of headers.sort((a, b) => a.y0 - b.y0)) {
    if (tables.some(t => head.y0 < t.y1 - 1 && head.y1 > t.y0 + 1)) continue
    const within = l => l.x >= head.x0 - 2 && l.xEnd <= head.x1 + 2
    const bandLines = (top, bottom) => lines.filter(l => l.y > top && l.y <= bottom && within(l))
    const headings = bandLines(head.y0, head.y1)
    const headerLine = headings[0]
    // A bold, multi-column header inside its own band distinguishes tables from
    // callouts, diagrams and the horizontal rules used for writing space.
    if (!headerLine || headerLine.cells.length < 2 || !headings.every(l => l.bold) || headerLine.y - head.y0 > 25) continue
    const cols = headerLine.cellX
    const aligned = l => l.cellX.every(x => cols.some(c => Math.abs(x - c) <= 4))
    if (!headings.every(aligned)) continue
    const edges = []
    for (const y of wide.filter(d => Math.abs(d.x0 - head.x0) <= 2 && Math.abs(d.x1 - head.x1) <= 2)
      .flatMap(d => [d.y0, d.y1]).filter(y => y >= head.y1 - 0.5).sort((a, b) => a - b)) {
      if (!edges.length || y - edges[edges.length - 1] > 0.7) edges.push(y)
    }
    // Use raw items for columns, even if a narrow gap caused adjacent cell text
    // to be merged into one visual line. Reassemble each cell separately.
    const cellsFor = (top, bottom) => {
      const itemsByCol = cols.map(() => [])
      for (const it of page.items || []) {
        if (it.y <= top || it.y > bottom || it.x < head.x0 - 2 || it.x + it.w > head.x1 + 2) continue
        let col = 0
        while (col + 1 < cols.length && it.x >= cols[col + 1] - 2) col++
        itemsByCol[col].push(it)
      }
      return itemsByCol.map(items => linesOf({ items }).map(l => l.text).join(' ').trim())
    }
    const rows = [], used = [...headings]
    let bottom = head.y1
    for (const edge of edges) {
      if (edge - bottom < 10) continue
      if (edge - bottom > 160) break
      const rowLines = bandLines(bottom, edge)
      if (!rowLines.length || rowLines[0].y - bottom > 25 || edge - rowLines[rowLines.length - 1].y > 25 || !rowLines.every(aligned)) break
      // Do not swallow a nearby heading or differently styled prose.
      if (rowLines.some(l => Math.abs(l.size - headerLine.size) > 2 || l.family !== headerLine.family)) break
      const row = cellsFor(bottom, edge)
      if (!row.some(Boolean)) break
      rows.push(row); used.push(...rowLines); bottom = edge
    }
    if (rows.length) tables.push({ y0: head.y0, y1: bottom, lines: used, block: { type: 'table', header: cellsFor(head.y0, head.y1), rows } })
  }
  return tables
}

// Groups box lines (a callout, card list, table, figure or quotation) into one block.
function boxBlock(lines, body) {
  const multi = lines.filter(l => l.cells.length >= 2)
  if (multi.length >= 2) {
    const rows = [], title = []
    let header = null, caption = ''
    const cols = multi[0].cellX
    const gapIsWrapped = (l, prev) => prev && l.y - prev.y <= Math.max(l.size, prev.size) * 1.45
    const separated = multi.slice(2).some((l, i) => l.y - multi[i + 1].y >= l.size * 1.7)
    let previous = null
    for (const l of lines) {
      if (l.cells.length >= 2) {
        const row = cols.map(() => '')
        l.cells.forEach((text, i) => { let col = cols.findIndex((x, ci) => Math.abs(x - l.cellX[i]) < 8 && ci >= i); if (col < 0) col = Math.min(i, cols.length - 1); row[col] = row[col] ? `${row[col]} ${text}` : text })
        if (!rows.length && !header && l.bold && !lines.slice(lines.indexOf(l) + 1).filter(x => x.cells.length >= 2).every(x => x.bold)) header = row
        else if (separated && rows.length && gapIsWrapped(l, previous)) {
          const target = rows[rows.length - 1]
          row.forEach((cell, i) => { if (cell) target[i] = [target[i], cell].filter(Boolean).join(' ') })
        } else rows.push(row)
      } else if ((rows.length || header) && l.italic && l.cells.length === 1) {
        caption = caption ? `${caption} ${l.text}` : l.text
      } else if (rows.length || header) {
        const target = rows[rows.length - 1] || header
        const col = cols.findIndex(x => Math.abs(x - l.x) < 10)
        if (col >= 0 && rows.length && (!separated || gapIsWrapped(l, previous))) target[col] = target[col] ? `${target[col]} ${l.text}` : l.text
        else { const row = cols.map(() => ''); row[Math.max(col, 0)] = l.text; rows.push(row) }
      } else title.push(l.text)
      previous = l
    }
    return { type: 'table', ...(title.length ? { title: title.join(' ') } : {}), ...(header ? { header } : {}), rows: rows.map(r => r.map(c => c.trim())), ...(caption ? { caption } : {}) }
  }
  if (lines.every(l => l.italic && !isSansFamily(l.family))) {
    const text = lines.map(l => l.text).join(' ').replace(/\s+/g, ' ').trim()
    const m = text.match(/^(.*?)\s+[—–-]\s+([^—–]+?)$/)
    return m && /\d|KJV|ESV/.test(m[2]) ? { type: 'quote', text: m[1].replace(/^[“"]|[”"]$/g, ''), ref: m[2] } : { type: 'quote', text }
  }
  const items = []
  let title = '', current = null, prev = null
  const isLabel = l => isSansFamily(l.family) && l.bold && isUpper(l.text) && l.size < body.size
  for (const l of lines) {
    if (isLabel(l)) { current = { label: titleCase(l.text), text: '' }; items.push(current) }
    else if (!items.length && !title && isSansFamily(l.family) && l.bold && l.size >= body.size * 0.95 && !isUpper(l.text)) title = l.text
    else {
      if (!current) { current = { label: '', text: '' }; items.push(current) }
      const leadBold = l.runs[0] && isBold(l.runs[0].font) && /:\s*$/.test(l.runs[0].text) && !l.bold
      const newPara = prev && !isLabel(prev) && current.text && (leadBold || l.y - prev.y > body.leading * 1.5)
      const text = marked(l)
      current.text = current.text ? current.text + (newPara ? '\n' : ' ') + text : text
    }
    prev = l
  }
  const clean = items.map(i => ({ ...i, text: i.text.replace(/[ \t]+/g, ' ').trim() })).filter(i => i.label || i.text)
  if (clean.length === 1) return { type: 'callout', title: clean[0].label || title, text: clean[0].text }
  return { type: 'cards', ...(title ? { title } : {}), items: clean }
}

// Illustrations: the studies draw them as vector art inside a framed box (a map, a timeline, a
// schematic), so a figure is a large frame holding small marks (dots, arrows, short rules), or a
// frame with a "Fig. N" caption under it. A callout box (a frame with at most an accent bar) and a
// plain table (full-width row bands with no frame) are not figures and stay text.
const boxArea = d => Math.max(d.x1 - d.x0, 0.5) * Math.max(d.y1 - d.y0, 0.5)
const holds = (outer, inner, slack = 1) => inner.x0 >= outer.x0 - slack && inner.y0 >= outer.y0 - slack && inner.x1 <= outer.x1 + slack && inner.y1 <= outer.y1 + slack
const sameBox = (a, b) => Math.abs(a.x0 - b.x0) < 2 && Math.abs(a.y0 - b.y0) < 2 && Math.abs(a.x1 - b.x1) < 2 && Math.abs(a.y1 - b.y1) < 2

export function figureFrames(page) {
  const W = page.width || 396, H = page.height || 612
  const drawings = (page.drawings || []).filter(d => [d.x0, d.y0, d.x1, d.y1].every(Number.isFinite))
  const frames = drawings.filter(d => d.x1 - d.x0 >= W * 0.5 && d.y1 - d.y0 >= 36 && !(d.x1 - d.x0 > W * 0.85 && d.y1 - d.y0 > H * 0.85))
  const outer = []
  for (const f of frames) if (!frames.some(g => g !== f && holds(g, f) && boxArea(g) > boxArea(f) * 1.02) && !outer.some(o => sameBox(o, f))) outer.push(f)
  return outer.map(f => {
    const inner = drawings.filter(d => d !== f && !sameBox(d, f) && holds(f, d))
    const detail = inner.filter(d => boxArea(d) < boxArea(f) * 0.02).length
    return { x0: f.x0, y0: f.y0, x1: f.x1, y1: f.y1, detail, inner: inner.length }
  }).sort((a, b) => a.y0 - b.y0)
}

const lineIn = (l, f) => l.y - l.size * 0.8 >= f.y0 - 1 && l.y <= f.y1 + 1 && l.x >= f.x0 - 1 && l.xEnd <= f.x1 + 1
const padded = (f, page, pad = 3) => ({ x0: Math.max(0, f.x0 - pad), y0: Math.max(0, f.y0 - pad), x1: Math.min(page.width || 396, f.x1 + pad), y1: Math.min(page.height || 612, f.y1 + pad) })

// Frames on a page that are figures, with the text lines drawn inside them.
function pageFigures(page, lines) {
  return figureFrames(page).filter(f => f.detail >= 2 || f.inner >= 2 && lines.some(l => /^Fig\.\s*\d+/i.test(l.text) && l.y > f.y1 && l.y - f.y1 < 34)).map(f => ({ ...f, lines: lines.filter(l => lineIn(l, f)) }))
}

function figureBlock(f, p, page) {
  // The words drawn in the figure stay with it as its text description (alt text and search).
  const alt = f.lines.map(l => l.text).join(' ').replace(/\s+/g, ' ').trim().slice(0, 600)
  return { type: 'figure', alt: alt || 'Illustration', region: { page: p, ...padded(f, page) } }
}

// The page regions still to be copied as pictures (the importer renders them, then calls applyFigureImages).
export function figureRegions(content) {
  const out = []
  if (content?.cover?.region) out.push({ target: content.cover, region: content.cover.region })
  for (const s of content?.sections || []) for (const b of s.blocks || []) if (b.type === 'figure' && b.region) out.push({ target: b, region: b.region })
  return out
}

// Puts rendered pictures in place; a figure whose picture failed falls back to its text.
export function applyFigureImages(content, list, images) {
  list.forEach(({ target }, i) => {
    const img = images[i]
    delete target.region
    if (target === content.cover) { if (img) target.image = img; return }
    if (img) target.image = img
    else { const text = target.alt || ''; for (const k of Object.keys(target)) delete target[k]; Object.assign(target, { type: 'callout', title: '', text }) }
  })
  return content
}

export function parseStudyPages(pages, { filename = '' } = {}) {
  if (!pages?.length) throw new Error('This PDF has no pages.')
  const allLines = pages.map(linesOf)
  // The body style: the font and size that carries the most text after the cover.
  const styleChars = new Map()
  allLines.slice(1).flat().forEach(l => { const key = `${l.family}|${l.size}`; styleChars.set(key, (styleChars.get(key) || 0) + l.text.length) })
  const top = [...styleChars.entries()].sort((a, b) => b[1] - a[1])[0]
  if (!top) throw new Error('No readable text found. Use the Reading Edition PDF, not a scan.')
  const [bodyFamily, bodySizeText] = top[0].split('|')
  const body = { family: bodyFamily, size: Number(bodySizeText) }
  const isBodyStyle = l => l.family === body.family && Math.abs(l.size - body.size) <= 0.75 && !l.italic
  const gaps = []
  for (const lines of allLines.slice(1)) for (let i = 1; i < lines.length; i++) if (isBodyStyle(lines[i]) && isBodyStyle(lines[i - 1])) gaps.push(round(lines[i].y - lines[i - 1].y, 0.5))
  body.leading = mode(gaps) || body.size * 1.4

  // Display sizes after the cover. The most used size starts sections; a larger, rarer size
  // starts parts; smaller display text (figure labels) is not a heading.
  const displayLines = allLines.slice(1).flat().filter(l => isDisplayFamily(l.family) && l.size >= body.size * 1.3)
  const clusters = []
  for (const s of [...new Set(displayLines.map(l => round(l.size, 0.5)))].sort((a, b) => a - b)) { const c = clusters[clusters.length - 1]; if (c && s - c.sizes[c.sizes.length - 1] <= 1.6) c.sizes.push(s); else clusters.push({ sizes: [s] }) }
  for (const c of clusters) c.count = displayLines.filter(l => c.sizes.includes(round(l.size, 0.5))).length
  const main = [...clusters].sort((a, b) => b.count - a.count)[0]
  const sectionMin = main ? main.sizes[0] - 0.3 : Infinity
  const partCluster = clusters.filter(c => main && c.sizes[0] > main.sizes[main.sizes.length - 1]).sort((a, b) => b.sizes[0] - a.sizes[0])[0]
  const partMin = partCluster ? partCluster.sizes[0] - 0.3 : Infinity

  // The cover's picture panel: its largest frame that holds a drawing (some cover art is
  // a few large shapes, with no small marks).
  const coverFig = pages[0] ? figureFrames(pages[0]).filter(f => f.detail >= 2 || f.inner >= 1).sort((a, b) => boxArea(b) - boxArea(a))[0] : null
  const cover = parseCover(coverFig ? allLines[0].filter(l => !lineIn(l, coverFig)) : allLines[0], body)
  if (coverFig) cover.region = { page: 0, ...padded(coverFig, pages[0]) }
  const sections = []
  let section = null, part = '', pendingKicker = '', block = null, box = [], lastLine = null, lastWasShortEnd = true
  const pageMargin = lines => mode(lines.filter(isBodyStyle).map(l => Math.round(l.x))) ?? Math.min(...lines.map(l => Math.round(l.x)))
  const newSection = (title, size, kicker = '') => {
    const m = title.match(/^(\d{1,3})\.\s+(.+)$/)
    section = { id: `s${sections.length + 1}`, part, kicker, number: m ? Number(m[1]) : null, title: m ? m[2] : title, read: '', blocks: [], status: 'done' }
    sections.push(section); block = null
  }
  const ensureSection = () => { if (!section) newSection(cover.title || 'Introduction') }
  const flushBox = () => {
    if (!box.length) return
    ensureSection(); section.blocks.push(boxBlock(box, body)); box = []; block = null
  }
  const writeAfter = b => {
    if (b.type === 'h' || b.type === 'question' || b.type === 'prompt') b.write = true
    else if (b.type === 'p' && b.text.length < 90 && !/[.:;]$/.test(b.text)) { b.type = 'prompt'; b.write = true; delete b.small; delete b.italic }
  }
  const push = b => { ensureSection(); flushBox(); section.blocks.push(b); block = b; return b }

  for (let p = 1; p < allLines.length; p++) {
    const page = pages[p], H = page.height || 612
    const lines = allLines[p].filter(l => l.y > H * 0.072 && l.y < H * 0.94)
    const leaders = lines.filter(l => DOT_LEADER.test(l.text)).length
    if (leaders >= 3 || (leaders >= 1 && leaders * 2 >= lines.filter(l => !isDisplayFamily(l.family)).length) || (p <= 3 && lines.some(l => /^contents$/i.test(l.text) && isDisplayFamily(l.family)) )) continue
    const margin = pageMargin(lines)
    const right = Math.max(...lines.filter(isBodyStyle).map(l => l.xEnd), 0)
    let pageFirst = true
    const figs = pageFigures(page, lines)
    const tables = ruledTables(page, lines).filter(t => !figs.some(f => f.lines.some(l => t.lines.includes(l))))
    const emitFigure = f => {
      flushBox(); ensureSection(); section.blocks.push(figureBlock(f, p, page)); f.done = true
      block = null; lastLine = { ...(lastLine || lines[0]), y: f.y1 }; pageFirst = false; lastWasShortEnd = true
    }
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i], next = lines[i + 1]
      const inFig = figs.find(f => f.lines.includes(l))
      const inTable = tables.find(t => t.lines.includes(l))
      for (const f of figs) if (!f.done && f !== inFig && f.y0 < l.y - l.size) emitFigure(f)
      if (inFig) { if (!inFig.done) emitFigure(inFig); continue }
      if (inTable) {
        if (!inTable.done) {
          push(inTable.block); inTable.done = true
          // A table, like a figure, is not a writing prompt.
          lastLine = inTable.lines[inTable.lines.length - 1]
          pageFirst = false; lastWasShortEnd = true
        }
        continue
      }
      const gapBefore = lastLine && !pageFirst ? l.y - lastLine.y : body.leading
      // Writing space: a big empty gap after a heading, question or prompt.
      if (gapBefore > body.leading * 3.2 && block) writeAfter(block)
      const display = isDisplayFamily(l.family) && l.size >= sectionMin
      if (display) {
        flushBox()
        const sameSize = []
        let j = i
        while (lines[j + 1] && isDisplayFamily(lines[j + 1].family) && lines[j + 1].size >= sectionMin && Math.abs(lines[j + 1].size - l.size) < 0.6 && lines[j + 1].y - lines[j].y < l.size * 1.8) { sameSize.push(lines[j + 1].text); j++ }
        const title = [l.text, ...sameSize].join(' ').replace(/\s+/g, ' ').trim()
        if (l.size >= partMin) {
          part = title
          newSection(title, l.size, pendingKicker); section.isPart = true
        } else if (section?.isPart && !section.blocks.length && !section.read) {
          const m = title.match(/^(\d{1,3})\.\s+(.+)$/)
          Object.assign(section, { number: m ? Number(m[1]) : null, title: m ? m[2] : title, isPart: false, kicker: section.kicker || pendingKicker })
        } else newSection(title, l.size, pendingKicker)
        pendingKicker = ''; lastLine = lines[j]; i = j; pageFirst = false; lastWasShortEnd = true
        // The passage line right under a heading.
        const r = lines[i + 1]
        if (r && (r.italic || (isSansFamily(r.family) && r.bold && !isUpper(r.text))) && /\d+:\d+|^Read\s/.test(r.text) && r.size <= body.size * 1.1) {
          section.read = r.text.replace(/^Read\s+/, ''); lastLine = r; i++
        }
        continue
      }
      const sans = isSansFamily(l.family)
      if (sans && l.bold && isUpper(l.text) && l.size < body.size && Math.abs(l.x - margin) < 4 && next && isDisplayFamily(next.family) && next.size >= sectionMin) { flushBox(); pendingKicker = titleCase(l.text.replace(/\s*•\s*/g, ' · ')); lastLine = l; pageFirst = false; continue }
      if (/^Fig\.\s*\d+/i.test(l.text) || (l.italic && sans && box.length === 0 && block?.type && ['table', 'cards', 'callout'].includes(block.type) && gapBefore < body.leading * 3)) {
        let caption = l.text
        while (lines[i + 1] && lines[i + 1].family === l.family && Math.abs(lines[i + 1].size - l.size) < 0.4 && lines[i + 1].y - lines[i].y < l.size * 2) { caption += ' ' + lines[++i].text }
        flushBox(); ensureSection()
        const target = section.blocks[section.blocks.length - 1]
        if (target && ['table', 'cards', 'callout', 'figure'].includes(target.type)) target.caption = caption.replace(/\s+/g, ' ').trim()
        else section.blocks.push({ type: 'p', text: caption, small: true })
        block = null; lastLine = lines[i]; pageFirst = false; continue
      }
      const indented = l.x > margin + 4.5
      const bodyLike = isBodyStyle(l) || (l.family === body.family && !indented && l.size >= body.size * 0.85 && l.size <= body.size * 1.1 && l.cells.length === 1)
      if (sans && l.bold && !isUpper(l.text) && l.size >= body.size * 0.97 && !indented && l.cells.length === 1) {
        push({ type: 'h', text: l.text }); lastLine = l; pageFirst = false; lastWasShortEnd = true; continue
      }
      if (!bodyLike && sans && !l.bold && !indented && box.length === 0 && l.size < body.size) { push({ type: 'p', text: marked(l), small: true }); lastLine = l; pageFirst = false; continue }
      if (indented || !bodyLike) {
        if (box.length && (l.y - box[box.length - 1].y > 48 || (!indented && bodyLike))) flushBox()
        box.push(l); lastLine = l; pageFirst = false; continue
      }
      flushBox()
      const text = marked(l)
      const small = l.size < body.size - 0.75, italic = l.italic
      const refStart = /^\[\d+\]/.test(text)
      const qStart = text.match(/^(\d{1,2})\.\s+(.*)$/)
      const continuing = block && (block.type === 'p' || block.type === 'question' || block.type === 'ref') && !refStart && !(qStart && block.type === 'question') && (block.type !== 'p' || (!!block.small === small && !!block.italic === italic)) &&
        (pageFirst ? (!lastWasShortEnd || !/[.?!:”"’)\]]$/.test(block.text)) && !qStart : gapBefore <= body.leading * 1.25)
      if (continuing) {
        const prevText = block.text
        const urlJoin = /https?:\/\/\S*$/.test(prevText) && !/[.,;)]$/.test(prevText) && !/^[A-Z]/.test(text)
        block.text = prevText + (urlJoin ? '' : ' ') + text
      } else if (refStart) push({ type: 'ref', text })
      else if (qStart && (/workbook|question|inductive|examination|reflection|discussion/i.test(`${section?.kicker} ${section?.title} ${section?.part}`) || (next && next.y - l.y > body.leading * 2.5 && !isBodyStyle(next)))) push({ type: 'question', n: Number(qStart[1]), text: qStart[2] })
      else push({ type: 'p', text, ...(small ? { small: true } : {}), ...(italic ? { italic: true } : {}) })
      lastWasShortEnd = l.xEnd < right - Math.max(24, body.size * 2.5) || /[.?!:”"]$/.test(l.text) && l.xEnd < right - body.size
      lastLine = l; pageFirst = false
    }
    for (const f of figs) if (!f.done) emitFigure(f)
    flushBox()
    if (lastLine && block?.type === 'question') { /* a question at the foot of a page keeps its writing space */ }
    if (block && lastLine && H * 0.9 - lastLine.y > body.leading * 3.2) writeAfter(block)
  }

  // Questions after a big gap get writing space; glossary and reference sections get their own shapes.
  for (const s of sections) {
    delete s.isPart
    s.blocks = s.blocks.map(b => b.type === 'question' ? { ...b, write: true } : b)
    if (/glossary/i.test(`${s.title} ${s.kicker}`)) {
      const items = [], rest = []
      for (const b of s.blocks) {
        const m = b.type === 'p' && !b.italic && b.text.match(/^([^.]{1,60}?)\.\s+(.+)$/)
        if (m) items.push({ term: m[1].replace(/\*/g, ''), def: m[2] }); else rest.push(b)
      }
      if (items.length >= 3) s.blocks = [...rest, { type: 'glossary', items }]
    }
    const refs = s.blocks.filter(b => b.type === 'ref')
    if (refs.length) {
      const out = []
      for (const b of s.blocks) {
        if (b.type !== 'ref') { out.push(b); continue }
        const last = out[out.length - 1]
        if (last?.type === 'refs') last.items.push(b.text); else out.push({ type: 'refs', items: [b.text] })
      }
      s.blocks = out
    }
  }
  // A section that runs over several pages repeats its heading; fold the repeats together.
  const merged = []
  for (const s of sections) {
    const prev = merged[merged.length - 1]
    if (prev && prev.title === s.title && prev.kicker === s.kicker && prev.part === s.part && !s.read && s.number === prev.number) prev.blocks.push(...s.blocks)
    else merged.push(s)
  }
  merged.forEach((s, i) => { s.id = `s${i + 1}`; s.blocks.forEach(tidyBlock) })
  const content = { cover, sections: merged.filter(s => s.blocks.length || s.read || s.title) }
  return { content, meta: studyMeta(content, filename) }
}

const tidy = t => typeof t === 'string' ? t.replace(/([^*])\* +\*([^*])/g, '$1 $2').replace(/[ \t]{2,}/g, ' ').trim() : t
function tidyBlock(b) {
  for (const k of ['text', 'title', 'caption']) if (b[k]) b[k] = tidy(b[k])
  if (b.items) b.items = b.items.map(i => typeof i === 'string' ? tidy(i) : Object.fromEntries(Object.entries(i).map(([k, v]) => [k, tidy(v)])))
  if (b.rows) b.rows = b.rows.map(r => r.map(tidy))
}

// What the Studies page files a parsed study under.
export function studyMeta(content, filename = '') {
  const cover = content.cover || {}
  const character = /character study/i.test(cover.description || '') || content.sections.some(s => /part [ivx]+/i.test(s.part || ''))
  // Letter-spaced cover lines can lose their word breaks ("RIVALGODS"); the file name keeps them.
  const fromFile = (filename.replace(/^[0-9a-f]{8}-/i, '').match(/^(.*?)_\d{2}_/)?.[1] || '').replace(/_/g, ' ')
  const squash = t => t.toLowerCase().replace(/[^a-z]/g, '')
  if (cover.series && fromFile && squash(cover.series) === squash(fromFile)) cover.series = titleCase(fromFile)
  const seriesText = cover.series || fromFile
  const [family, sub] = seriesText.split(/\s*[·|–—]\s*/)
  const passages = (cover.texts || []).map(t => t.refs).join('; ')
  return {
    title: cover.title || filename.replace(/_(Reading|Booklet)_.*$/i, '').replace(/_/g, ' '),
    subtitle: cover.subtitle || '',
    family: titleCase(family || ''),
    series: seriesText ? titleCase(sub ? `${family} · ${sub}` : family) : '',
    number: cover.number ?? (filename.match(/_(\d{2})_/) ? Number(filename.match(/_(\d{2})_/)[1]) : null),
    themes: cover.themes || [],
    passages,
    template: character ? 'character' : 'workbook',
    category: character ? 'Character Studies' : 'Ancient Near East & Idolatry',
  }
}
