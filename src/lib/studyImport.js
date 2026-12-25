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
    const cellTexts = cells.map(c => c.runs.map(r => r.text).join('').replace(/\s+/g, ' ').trim()).filter(t => t && t !== '›' && t !== '→')
    return {
      y: line.y, x: its[0].x, xEnd: Math.max(...its.map(i => i.x + i.w)), family, size: Number(size),
      bold: letters.length > 0 && letters.every(r => isBold(r.font)), italic: letters.length > 0 && letters.every(r => isItalic(r.font)),
      cells: cellTexts, cellX: cells.filter((c, i) => cellTexts[i] !== undefined).map(c => c.x), runs,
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

// Groups box lines (a callout, card list, table, figure or quotation) into one block.
function boxBlock(lines, body) {
  const multi = lines.filter(l => l.cells.length >= 2)
  if (multi.length >= 2) {
    const rows = [], title = []
    let header = null, caption = ''
    const cols = multi[0].cellX
    for (const l of lines) {
      if (l.cells.length >= 2) {
        const row = cols.map(() => '')
        l.cells.forEach((text, i) => { let col = cols.findIndex((x, ci) => Math.abs(x - l.cellX[i]) < 8 && ci >= i); if (col < 0) col = Math.min(i, cols.length - 1); row[col] = row[col] ? `${row[col]} ${text}` : text })
        if (!rows.length && !header && l.bold && !lines.slice(lines.indexOf(l) + 1).filter(x => x.cells.length >= 2).every(x => x.bold)) header = row
        else rows.push(row)
      } else if ((rows.length || header) && l.italic && l.cells.length === 1) {
        caption = caption ? `${caption} ${l.text}` : l.text
      } else if (rows.length || header) {
        const target = rows[rows.length - 1] || header
        const col = cols.findIndex(x => Math.abs(x - l.x) < 10)
        if (col >= 0 && rows.length) target[col] = target[col] ? `${target[col]} ${l.text}` : l.text
        else rows.push([l.text, ...cols.slice(1).map(() => '')])
      } else title.push(l.text)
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

  const cover = parseCover(allLines[0], body)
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
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i], next = lines[i + 1]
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
        if (target && ['table', 'cards', 'callout'].includes(target.type)) target.caption = caption.replace(/\s+/g, ' ').trim()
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
