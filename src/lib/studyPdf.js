// Builds a study's two PDF editions in the browser from its structured content:
// the Reading Edition (5.5 × 8.5 in, sequential pages, contents page, bookmarks) and the Booklet
// Printing Edition (the reading pages imposed two-up on US Letter landscape for saddle stitching,
// printed double-sided with short-edge flipping).
//
// Two designs follow Brian's existing studies: "character" (The Heart of a King: Playfair Display,
// Lora and Lato in muted green and gold, a chapter per page run, contents page) and "workbook"
// (Rival Gods: Playfair Display, Merriweather and Raleway in olive and bronze, one subject a page).
import { PDFDocument, PDFName, PDFHexString, PDFNumber, rgb } from 'pdf-lib'
import { bookletOrder } from './studyModel.js'

const W = 396, H = 612
const hex = h => { const n = parseInt(h.replace('#', ''), 16); return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255) }

export const DESIGNS = {
  character: {
    fonts: { display: 'PlayfairDisplay-Bold', displayLight: 'PlayfairDisplay-Regular', body: 'Lora-Regular', bodyBold: 'Lora-Bold', bodyItalic: 'Lora-Italic', sans: 'Lato-Regular', sansBold: 'Lato-Bold', sansItalic: 'Lato-Italic' },
    colors: { ink: hex('#24302A'), muted: hex('#6B7268'), accent: hex('#2F4A3A'), gold: hex('#A88B52'), tint: hex('#EEF1EA'), rule: hex('#C9CEC4'), paper: hex('#FFFFFF') },
    margin: { left: 32, right: 32, top: 56, bottom: 44 }, body: { size: 10.5, leading: 15 },
    headerY: 25, footerY: 593, contents: true, sectionNewPage: true,
  },
  workbook: {
    fonts: { display: 'PlayfairDisplay-Bold', displayLight: 'PlayfairDisplay-Regular', body: 'Merriweather-Regular', bodyBold: 'Merriweather-Bold', bodyItalic: 'Merriweather-Italic', sans: 'Raleway-Regular', sansBold: 'Raleway-Bold', sansItalic: 'Raleway-Regular' },
    colors: { ink: hex('#2A2A26'), muted: hex('#6E6A60'), accent: hex('#2E3B30'), gold: hex('#8A6A3B'), tint: hex('#F2EEE4'), rule: hex('#D6CFBF'), paper: hex('#FFFFFF') },
    margin: { left: 39, right: 39, top: 67, bottom: 40 }, body: { size: 10.3, leading: 13.2 },
    headerY: 32, footerY: 589, contents: false, sectionNewPage: true,
  },
}

const FALLBACK = { 'ʿ': '‘', 'ʾ': '’', '\u02BB': '‘', '\u02BC': '’', '\u2009': ' ', '\u200A': ' ', '\u00AD': '' }

async function loadFonts(doc, design) {
  const fontkit = (await import('@pdf-lib/fontkit')).default
  doc.registerFontkit(fontkit)
  const out = {}
  for (const [role, name] of Object.entries(design.fonts)) {
    if (Object.values(out).find(f => f.name === name)) { out[role] = Object.values(out).find(f => f.name === name); continue }
    const res = await fetch(`/fonts/study/${name}.ttf`)
    if (!res.ok) throw new Error(`The ${name} font could not load.`)
    const font = await doc.embedFont(await res.arrayBuffer(), { subset: true })
    out[role] = { name, font, chars: new Set(font.getCharacterSet()) }
  }
  return out
}

// Text a font can draw: unknown characters become their nearest stand-in.
function safe(f, text) {
  let out = ''
  for (const ch of String(text ?? '')) {
    if (ch === '\n' || f.chars.has(ch.codePointAt(0))) { out += ch; continue }
    const base = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    out += FALLBACK[ch] ?? (base && [...base].every(c => f.chars.has(c.codePointAt(0))) ? base : '')
  }
  return out
}

// "*italic* and **bold**" → runs
export function inlineRuns(text) {
  const runs = [], re = /(\*\*[^*]+\*\*|\*[^*]+\*)/g
  let last = 0, m
  const s = String(text ?? '')
  while ((m = re.exec(s))) {
    if (m.index > last) runs.push({ text: s.slice(last, m.index), style: '' })
    runs.push(m[0].startsWith('**') ? { text: m[0].slice(2, -2), style: 'bold' } : { text: m[0].slice(1, -1), style: 'italic' })
    last = m.index + m[0].length
  }
  if (last < s.length) runs.push({ text: s.slice(last), style: '' })
  return runs
}

class Layout {
  constructor(doc, fonts, design, study, width = W, height = H) {
    this.W = width; this.H = height
    Object.assign(this, { doc, fonts, design, study, page: null, y: 0, pages: [], marks: [], sectionPage: null })
    this.c = design.colors; this.m = design.margin
    this.width = this.W - this.m.left - this.m.right
  }
  fontFor(base, style) {
    const F = this.fonts
    if (base === 'sans') return style === 'bold' ? F.sansBold : style === 'italic' ? F.sansItalic : F.sans
    if (base === 'sansBold') return F.sansBold
    if (base === 'display') return F.display
    if (base === 'displayLight') return F.displayLight
    return style === 'bold' ? F.bodyBold : style === 'italic' ? F.bodyItalic : F.body
  }
  newPage({ plain = false } = {}) {
    this.page = this.doc.addPage([this.W, this.H]); this.pages.push({ page: this.page, plain, section: this.currentSection })
    this.y = this.m.top
    return this.page
  }
  ensure(h) { if (!this.page || this.y + h > this.H - this.m.bottom) { this.newPage(); this.onContinue?.(); return true } return false }
  // Wraps styled runs to the width; returns lines of [{ text, f }].
  wrap(runs, size, width, base = 'body') {
    const words = []
    for (const run of runs) {
      const f = this.fontFor(base, run.style)
      const parts = safe(f, run.text).split(/(\s+)/)
      for (const p of parts) {
        if (p === '') continue
        if(this.design.studio&&!/^\s+$/.test(p)&&f.font.widthOfTextAtSize(p,size)>width) {
          let chunk=''
          for(const ch of p){if(chunk&&f.font.widthOfTextAtSize(chunk+ch,size)>width){words.push({text:chunk,f,space:false});chunk=''}chunk+=ch}
          if(chunk)words.push({text:chunk,f,space:false})
        } else words.push({ text: p, f, space: /^\s+$/.test(p) })
      }
    }
    const lines = []; let line = [], w = 0
    for (const word of words) {
      if (word.text.includes('\n')) { lines.push(line); line = []; w = 0; continue }
      const ww = word.f.font.widthOfTextAtSize(word.space ? ' ' : word.text, size)
      if (!word.space && w + ww > width && line.length) { while (line.length && line[line.length - 1].space) line.pop(); lines.push(line); line = []; w = 0 }
      if (word.space && !line.length) continue
      line.push({ ...word, text: word.space ? ' ' : word.text, w: ww }); w += ww
    }
    while (line.length && line[line.length - 1].space) line.pop()
    if (line.length) lines.push(line)
    return lines
  }
  drawLine(line, x, y, size, color, align = 'left', width = this.width) {
    const total = line.reduce((s, t) => s + t.w, 0)
    let cx = align === 'center' ? x + (width - total) / 2 : align === 'right' ? x + width - total : x
    // Merge adjacent tokens of one font so the PDF holds whole strings.
    let buf = '', bf = null, bx = cx
    const flush = () => { if (buf && bf) this.page.drawText(buf, { x: bx, y: this.H - y, size, font: bf.font, color }); buf = '' }
    for (const t of line) { if (t.f !== bf) { flush(); bf = t.f; bx = cx } buf += t.text; cx += t.w }
    flush()
  }
  text(content, { size = this.design.body.size, leading = this.design.body.leading, base = 'body', color = this.c.ink, x = this.m.left, width = this.width, align = 'left', after = leading * 0.55, keep = 2 } = {}) {
    const lines = this.wrap(typeof content === 'string' ? inlineRuns(content) : content, size, width, base)
    if (!lines.length) return
    this.ensure(leading * Math.min(keep, lines.length))
    for (const line of lines) {
      if (this.ensure(leading)) { /* continued on a new page */ }
      this.y += leading
      this.drawLine(line, x, this.y - (leading - size) * 0.35, size, color, align, width)
    }
    this.y += after
  }
  measure(content, size, leading, width, base = 'body') { return this.wrap(typeof content === 'string' ? inlineRuns(content) : content, size, width, base).length * leading }
  rule(y = this.y, color = this.c.rule, thickness = 0.6, x1 = this.m.left, x2 = this.W - this.m.right) { this.page.drawLine({ start: { x: x1, y: this.H - y }, end: { x: x2, y: this.H - y }, thickness, color }) }
  writingLines(count, gap = 18) {
    for (let i = 0; i < count; i++) { if (this.ensure(gap)) { /* lines continue */ } this.y += gap; this.rule(this.y, this.c.rule, 0.5) }
    this.y += 8
  }
  // Fills the rest of the page with writing lines (at least min).
  fillLines(min = 4, gap = 18) {
    const room = Math.floor((this.H - this.m.bottom - this.y - 4) / gap)
    this.writingLines(Math.max(min, room), gap)
  }
  box({ title, body, items, tint = this.c.tint, bar = this.c.gold, padding = 9 }) {
    const d = this.design, inner = this.width - padding * 2 - 3
    const titleSize = d === DESIGNS.workbook ? 7.8 : 9.2, textSize = d === DESIGNS.workbook ? 10 : 9.5, lead = d === DESIGNS.workbook ? 12.6 : 13.2
    const parts = []
    if (title) parts.push({ kind: 'title', text: title.toUpperCase(), h: 14 })
    if (body) for (const para of String(body).split('\n')) parts.push({ kind: 'text', text: para, h: this.measure(para, textSize, lead, inner) + 3 })
    for (const it of items || []) {
      if (it.label) parts.push({ kind: 'label', text: it.label.toUpperCase(), h: 13 })
      if (it.text) parts.push({ kind: 'text', text: it.text, h: this.measure(it.text, textSize, lead, inner) + 6 })
    }
    const total = parts.reduce((s, p) => s + p.h, 0) + padding * 2
    if (total < this.H - this.m.top - this.m.bottom) this.ensure(total + 6)
    const top = this.y + 4
    const height = Math.min(total, this.H - this.m.bottom - top)
    this.page.drawRectangle({ x: this.m.left, y: this.H - top - height, width: this.width, height, color: tint })
    this.page.drawRectangle({ x: this.m.left, y: this.H - top - height, width: 2.5, height, color: bar })
    this.y = top + padding - 2
    const x = this.m.left + padding + 3
    for (const p of parts) {
      if (p.kind === 'title' || p.kind === 'label') this.text(p.text, { base: 'sansBold', size: p.kind === 'title' ? titleSize : titleSize - 0.4, leading: 12, color: this.c.gold, x, width: inner, after: 1 })
      else this.text(p.text, { size: textSize, leading: lead, x, width: inner, after: 3 })
    }
    this.y = Math.max(this.y, top + height) + 10
  }
  table({ title, header, rows, caption }) {
    if(this.design.studio) return this.studioTable({title,header,rows,caption})
    const cols = Math.max(header?.length || 0, ...rows.map(r => r.length))
    if (!cols) return
    const first = cols === 2 ? 0.36 : 1 / cols
    const widths = Array.from({ length: cols }, (_, i) => (i === 0 ? first : (1 - first) / (cols - 1)) * (this.width - 8))
    const size = 8.8, lead = 11.4, pad = 4
    if (title) this.text(title, { base: 'sansBold', size: 10, leading: 13, color: this.c.accent, after: 4, keep: 3 })
    const drawRow = (cells, head) => {
      const lines = cells.map((c, i) => this.wrap(inlineRuns(c || ''), size, widths[i] - pad * 2, head ? 'sansBold' : 'sans'))
      const h = Math.max(1, ...lines.map(l => l.length)) * lead + pad * 2
      if (this.ensure(h)) { if (header && !head) drawRow(header, true) }
      if (head) this.page.drawRectangle({ x: this.m.left, y: this.H - this.y - h, width: this.width, height: h, color: this.c.accent })
      let x = this.m.left + 4
      lines.forEach((ls, i) => { ls.forEach((ln, j) => this.drawLine(ln, x + pad, this.y + pad + (j + 1) * lead - 2.5, size, head ? this.c.paper : this.c.ink)); x += widths[i] })
      this.y += h
      if (!head) this.rule(this.y, this.c.rule, 0.4)
    }
    this.ensure(lead * 3)
    if (header) drawRow(header, true)
    rows.forEach(r => drawRow(r, false))
    if (caption) { this.y += 3; this.text(caption, { base: 'sans', size: 7.6, leading: 10, color: this.c.muted, after: 2 }) }
    this.y += 8
  }
  studioTable({title,header,rows=[],caption}){
    const cols=Math.max(header?.length||0,...rows.map(r=>r.length))
    if(!cols)return
    if(cols>8){this.text(title||'Table',{base:'sansBold'});for(const row of rows)this.text(row.map((c,i)=>[header?.[i],c].filter(Boolean).join(': ')).join(' · '));if(caption)this.text(caption,{base:'sans',size:8});return}
    const pad=4,size=8.8,lead=11.4,width=(this.width-4)/cols
    if(title)this.text(title,{base:'sansBold',size:11,leading:14,color:this.c.accent})
    const linesFor=(cells,head)=>Array.from({length:cols},(_,i)=>this.wrap(inlineRuns(String(cells?.[i]||'')),size,width-pad*2,head?'sansBold':'sans'))
    const headLines=header?.length?linesFor(header,true):null
    const draw=(lines,start,count,head)=>{
      const h=count*lead+pad*2
      if(head)this.page.drawRectangle({x:this.m.left,y:this.H-this.y-h,width:this.width,height:h,color:this.c.accent})
      lines.forEach((ls,i)=>ls.slice(start,start+count).forEach((line,j)=>this.drawLine(line,this.m.left+2+i*width+pad,this.y+pad+(j+1)*lead-2,size,head?this.c.paper:this.c.ink)))
      this.y+=h;if(!head)this.rule(this.y,this.c.rule,.4)
    }
    const maxLines=lines=>Math.max(1,...lines.map(l=>l.length))
    const available=()=>Math.floor((this.H-this.m.bottom-this.y-pad*2)/lead)
    const drawHeader=()=>{if(!headLines)return;const n=maxLines(headLines);if(n>8){this.text(header.join(' · '),{base:'sansBold',size:9,leading:12});return}if(available()<n+2)this.newPage();draw(headLines,0,n,true)}
    drawHeader()
    for(const row of rows){const lines=linesFor(row,false),n=maxLines(lines);let offset=0
      while(offset<n){if(available()<1){this.newPage();drawHeader()}const count=Math.min(n-offset,Math.max(1,available()));draw(lines,offset,count,false);offset+=count}
    }
    if(caption)this.text(caption,{base:'sans',size:8,leading:10,color:this.c.muted});this.y+=8
  }
  // A figure at its original size (narrowed to the text width), kept whole on one page.
  figure(b) {
    const img = b.image?.src && this.images?.get(b.image.src)
    if (!img) { if (b.alt) this.box({ title: '', body: b.alt }); return }
    const room = this.H - this.m.top - this.m.bottom - 30
    let w = Math.min(this.width, b.image.width || this.width) * (this.figureScale || 1), h = w * img.height / img.width
    if (h > room) { h = room; w = h * img.width / img.height }
    const capH = b.caption ? this.measure(b.caption, 7.6, 10, this.width, 'sans') + 4 : 0
    this.ensure(h + capH + 8)
    this.y += 4
    this.page.drawImage(img, { x: this.m.left + (this.width - w) / 2, y: this.H - this.y - h, width: w, height: h })
    this.y += h + 4
    if (b.caption) this.text(b.caption, { base: 'sans', size: 7.6, leading: 10, color: this.c.muted, after: 2 })
    this.y += 6
  }
  block(b, section) {
    const d = this.design, size = d.body.size, lead = d.body.leading
    switch (b.type) {
      case 'p': return this.text(b.italic ? `*${String(b.text).replace(/\*/g, '')}*` : b.text, b.small ? { size: size - 1.2, leading: lead - 2, color: this.c.muted } : {})
      case 'h': {
        this.ensure(lead * 3); this.y += 4
        this.text(b.text, { base: 'sansBold', size: d === DESIGNS.workbook ? 11.2 : 11.5, leading: 15, color: this.c.accent, after: 3, keep: 3 })
        if (b.write) {
          const blocks = section?.blocks || [], later = blocks.slice(blocks.indexOf(b) + 1)
          const writes = later.filter(x => x.write).length
          if (!later.length) this.fillLines(5)
          else if (writes === later.length) this.writingLines(Math.max(5, Math.floor((this.H - this.m.bottom - this.y) / 18 / (writes + 1)) - 2))
          else this.writingLines(6)
        }
        return
      }
      case 'quote': {
        const x = this.m.left + 12, width = this.width - 18
        const h = this.measure(`*${b.text}*`, size, lead, width) + (b.ref ? lead : 0)
        this.ensure(h + 6); const top = this.y + 3
        this.text(`*${b.text}*`, { x, width, after: 0 })
        if (b.ref) this.text(`— ${b.ref}`, { x, width, base: 'sans', size: 8.6, leading: 12, color: this.c.muted, after: 0 })
        this.page.drawLine({ start: { x: this.m.left + 3, y: this.H - top - 3 }, end: { x: this.m.left + 3, y: this.H - this.y - 2 }, thickness: 1.6, color: this.c.gold })
        this.y += lead * 0.6; return
      }
      case 'callout': return this.box({ title: b.title, body: b.text })
      case 'cards': {
        this.box({ title: b.title, items: b.items })
        if (b.caption) { this.y -= 6; this.text(b.caption, { base: 'sans', size: 7.6, leading: 10, color: this.c.muted, after: 8 }) }
        return
      }
      case 'table': return this.table(b)
      case 'figure': return this.figure(b)
      case 'question': {
        const label = `${b.n ? `${b.n}. ` : ''}${b.text}`
        this.ensure(this.measure(label, size, lead, this.width) + 18 * 4)
        this.text(label, { after: 2 })
        if (d === DESIGNS.workbook) this.writingLines(5, 17); else this.writingLines(3, 18)
        return
      }
      case 'prompt': {
        this.ensure(lead * 2 + 18 * 4)
        this.text(b.text, { base: 'sansBold', size: 10.5, leading: 14, color: this.c.accent, after: 1 })
        const rest = (section?.blocks || []).slice((section?.blocks || []).indexOf(b) + 1).filter(x => x.type === 'prompt').length
        if (rest) this.writingLines(Math.max(4, Math.floor((this.H - this.m.bottom - this.y) / 18 / (rest + 1)) - 1)); else this.fillLines(4)
        return
      }
      case 'refs': for (const r of b.items || []) this.text(r, { size: size - 1.1, leading: lead - 2.2, after: 4 }); return
      case 'glossary': for (const g of b.items || []) this.text(`**${g.term}.** ${g.def}`, { size: size - 0.8, leading: lead - 1.6, after: 3 }); return
      default: if (b.text) this.text(b.text)
    }
  }
}

function headerFooter(L, total) {
  const { study, design, c, m } = L
  const cover = study.content?.cover || {}
  const workbook = design === DESIGNS.workbook
  L.pages.forEach((p, i) => {
    if (p.plain) return
    const page = p.page, n = i + 1
    const put = (text, x, y, size, font, color, align = 'left') => {
      const t = safe(font, text), w = font.font.widthOfTextAtSize(t, size)
      page.drawText(t, { x: align === 'right' ? x - w : x, y: H - y, size, font: font.font, color })
    }
    if (workbook) {
      const kick = `${(cover.series || '').toUpperCase()}${study.number != null ? `  /  STUDY ${numberWord(study.number).toUpperCase()}` : ''}`
      put(kick, m.left, design.headerY, 8, L.fonts.sansBold, c.gold)
      page.drawLine({ start: { x: m.left, y: H - design.headerY - 7 }, end: { x: W - m.right, y: H - design.headerY - 7 }, thickness: 0.5, color: c.rule })
      put(String(study.title || '').toUpperCase(), m.left, design.footerY, 7, L.fonts.sansBold, c.muted)
      put(String(n).padStart(2, '0'), W - m.right, design.footerY, 7, L.fonts.sansBold, c.muted, 'right')
    } else {
      put(String(study.title || '').toUpperCase(), m.left, design.headerY, 8.4, L.fonts.sans, c.muted)
      const right = p.section?.read || study.passages?.split(';')[0] || ''
      if (right) put(String(right).toUpperCase().slice(0, 40), W - m.right, design.headerY, 8.4, L.fonts.sans, c.muted, 'right')
      page.drawLine({ start: { x: m.left, y: H - design.headerY - 6 }, end: { x: W - m.right, y: H - design.headerY - 6 }, thickness: 0.5, color: c.rule })
      const series = (cover.series || '').split('·')[0].trim()
      put(`${series}${series ? '  |  ' : ''}${shortName(study)}`, m.left, design.footerY, 8.4, L.fonts.sans, c.muted)
      put(String(n), W - m.right, design.footerY, 8.4, L.fonts.sans, c.muted, 'right')
    }
  })
  return total
}

const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty']
export const numberWord = n => WORDS[n] || String(n)
// "When the Word Is Rejected" with "… King Jehoiakim of Judah" → "Jehoiakim"
function shortName(study) {
  const desc = study.content?.cover?.description || ''
  const m = desc.match(/\bking\s+([A-Z][\w-]+(?:\s+I{1,3})?)/i) || desc.match(/study of\s+([A-Z][\w-]+)/)
  return m ? m[1] : study.title
}

function cover(L) {
  const { study, c, fonts } = L
  const cv = study.content?.cover || {}
  const page = L.newPage({ plain: true })
  const center = (text, y, size, font, color, width = W - 80) => {
    const lines = L.wrap(inlineRuns(text), size, width, font)
    lines.forEach((ln, i) => L.drawLine(ln, 40, y + i * size * 1.22, size, color, 'center', W - 80))
    return y + lines.length * size * 1.22
  }
  if (L.design === DESIGNS.workbook) {
    const left = (text, y, size, base, color, width = W - 78) => { const lines = L.wrap(inlineRuns(text), size, width, base); lines.forEach((ln, i) => L.drawLine(ln, 39, y + i * size * 1.12, size, color)); return y + lines.length * size * 1.12 }
    // Letter-spaced series name, drawn a character at a time.
    let sx = 39
    for (const ch of safe(fonts.sansBold, (cv.series || '').toUpperCase())) { page.drawText(ch, { x: sx, y: H - 58, size: 13, font: fonts.sansBold.font, color: c.gold }); sx += fonts.sansBold.font.widthOfTextAtSize(ch, 13) + (ch === ' ' ? 6 : 3.2) }
    let y = left(study.title || cv.title || '', 124, 39, 'display', c.accent)
    y = left(study.subtitle || cv.subtitle || '', y + 14, 15.5, 'body', c.ink)
    const art = cv.image?.src && L.images?.get(cv.image.src)
    if (art) {
      // The cover drawing from the original, fitted into the cover's picture panel.
      const bw = W - 78, bh = 162, scale = Math.min(bw / art.width, bh / art.height)
      const w = art.width * scale, h = art.height * scale
      page.drawImage(art, { x: 39 + (bw - w) / 2, y: H - 262 - (bh + h) / 2, width: w, height: h })
    } else {
      page.drawRectangle({ x: 39, y: H - 412, width: W - 78, height: 150, color: c.tint })
      page.drawLine({ start: { x: 120, y: H - 400 }, end: { x: W / 2, y: H - 330 }, thickness: 5, color: c.gold })
      page.drawLine({ start: { x: W - 120, y: H - 400 }, end: { x: W / 2, y: H - 330 }, thickness: 5, color: c.accent })
      page.drawLine({ start: { x: W / 2, y: H - 330 }, end: { x: W / 2, y: H - 280 }, thickness: 5, color: c.accent })
    }
    const kicker = cv.kicker || (study.number != null ? `Study ${numberWord(study.number)} · History, Scripture & Theology` : '')
    if (kicker) left(kicker.toUpperCase().replace(/ · /g, '  •  '), 456, 8.5, 'sansBold', c.gold)
    if (cv.key_verse?.text) { const yy = left(`*“${cv.key_verse.text}”*`, 489, 13, 'body', c.ink); left(cv.key_verse.ref || '', yy + 2, 7.5, 'sans', c.muted) }
    left((cv.tagline || 'A Personal Bible Study Workbook').toUpperCase(), 545, 8, 'sansBold', c.accent)
    return
  }
  page.drawRectangle({ x: 14, y: 14, width: W - 28, height: H - 28, borderColor: c.gold, borderWidth: 1.2 })
  page.drawRectangle({ x: 19, y: 19, width: W - 38, height: H - 38, borderColor: c.gold, borderWidth: 0.5 })
  center((cv.series || '').toUpperCase(), 98, 11, 'sansBold', c.accent)
  let y = center(study.title || cv.title || '', 151, 31, 'display', c.accent, W - 100)
  y = center(study.subtitle || cv.subtitle || '', y + 10, 18.5, 'displayLight', c.accent, W - 120)
  page.drawLine({ start: { x: W / 2 - 40, y: H - y - 14 }, end: { x: W / 2 + 40, y: H - y - 14 }, thickness: 0.8, color: c.gold })
  y = Math.max(y + 40, 319)
  if (cv.description) y = center(cv.description, y, 10.2, 'body', c.ink, W - 90) + 8
  for (const t of cv.texts || []) y = center(`**${t.label}:** ${t.refs}`, y + 6, 10.2, 'body', c.ink, W - 90)
  const themes = study.themes?.length ? study.themes : cv.themes || []
  if (themes.length) y = center(themes.join(' · '), y + 22, 10.2, 'body', c.gold)
  const nameY = Math.max(y + 34, 453)
  for (const [i, label] of ['Name', 'Date'].entries()) {
    const yy = nameY + i * 21
    page.drawText(label, { x: 66, y: H - yy, size: 10.2, font: fonts.body.font, color: c.ink })
    page.drawLine({ start: { x: 96, y: H - yy - 1 }, end: { x: W - 66, y: H - yy - 1 }, thickness: 0.5, color: c.ink })
  }
  void fonts
}

function setOutline(doc, entries) {
  if (!entries.length) return
  const ctx = doc.context, pages = doc.getPages()
  const root = ctx.nextRef()
  const nodes = []
  let part = null
  for (const e of entries) {
    const node = { ...e, ref: ctx.nextRef(), children: [] }
    if (e.level === 0) { nodes.push(node); part = node } else if (part) part.children.push(node); else nodes.push(node)
  }
  const write = (list, parentRef) => {
    list.forEach((n, i) => {
      const dict = { Title: PDFHexString.fromText(n.title.slice(0, 200)), Parent: parentRef, Dest: ctx.obj([pages[n.page].ref, PDFName.of('XYZ'), null, null, null]) }
      if (i > 0) dict.Prev = list[i - 1].ref
      if (i < list.length - 1) dict.Next = list[i + 1].ref
      if (n.children.length) { dict.First = n.children[0].ref; dict.Last = n.children[n.children.length - 1].ref; dict.Count = PDFNumber.of(-n.children.length) }
      ctx.assign(n.ref, ctx.obj(dict))
      write(n.children, n.ref)
    })
  }
  write(nodes, root)
  ctx.assign(root, ctx.obj({ Type: 'Outlines', First: nodes[0].ref, Last: nodes[nodes.length - 1].ref, Count: PDFNumber.of(nodes.length) }))
  doc.catalog.set(PDFName.of('Outlines'), root)
  doc.catalog.set(PDFName.of('PageMode'), PDFName.of('UseOutlines'))
}

export async function buildReadingEdition(study) {
  const template = study.content?.template || (study.content?.sections?.some(s => /^part /i.test(s.part || '')) ? 'character' : 'workbook')
  const design = DESIGNS[template] || DESIGNS.workbook
  const doc = await PDFDocument.create()
  doc.setTitle(study.title || 'Study'); doc.setSubject(study.subtitle || ''); doc.setCreator('Berean Study Desk'); doc.setProducer('Berean Study Desk')
  const fonts = await loadFonts(doc, design)
  const L = new Layout(doc, fonts, design, study)
  const sections = study.content?.sections || []
  // Illustrations are stored as PNG data URLs; embed each once before laying out.
  L.images = new Map()
  const srcs = [study.content?.cover?.image?.src, ...sections.flatMap(s => (s.blocks || []).filter(b => b.type === 'figure').map(b => b.image?.src))].filter(src => typeof src === 'string' && src.startsWith('data:image/png;base64,'))
  for (const src of new Set(srcs)) { try { L.images.set(src, await doc.embedPng(src)) } catch { /* a damaged picture falls back to its text */ } }
  cover(L)
  // Reserve the contents pages now; they are filled once the page numbers are known.
  const tocLines = sections.length + new Set(sections.map(s => s.part).filter(Boolean)).size
  const tocPages = design.contents ? Math.ceil((tocLines + 3) / 32) : 0
  const tocStart = L.pages.length
  for (let i = 0; i < tocPages; i++) L.newPage()
  const outline = [], toc = []
  let part = ''
  const drawSection = s => {
    const workbook = design === DESIGNS.workbook
    if (s.part && s.part !== part && !workbook) {
      part = s.part
      const partOnly = s.title === s.part
      L.newPage()
      outline.push({ title: s.part, page: L.pages.length - 1, level: 0 }); toc.push({ title: s.part, page: L.pages.length, part: true })
      L.y = 50; L.text(s.part, { base: 'display', size: 20.5, leading: 25, color: L.c.accent, after: partOnly ? 6 : 10 })
      if (partOnly) { renderSectionBody(L, s); return }
    } else if (design.sectionNewPage || !L.page) L.newPage()
    const label = `${s.number != null ? `${s.number}. ` : ''}${s.title}`
    if (!(s.part && s.title === s.part)) {
      outline.push({ title: label, page: L.pages.length - 1, level: s.part && !workbook ? 1 : 0 }); toc.push({ title: label, page: L.pages.length })
    }
    if (workbook) {
      L.y = 58
      if (s.kicker) L.text(s.kicker.toUpperCase(), { base: 'sansBold', size: 8, leading: 10, color: L.c.gold, after: 8 })
      L.text(s.title, { base: 'display', size: 23, leading: 27, color: L.c.accent, after: s.read ? 3 : 10 })
      if (s.read) L.text(`*Read ${s.read}*`, { size: 9.4, leading: 12, color: L.c.muted, after: 6 })
      L.onContinue = () => { L.y = 58 }
    } else {
      L.text(label, { base: 'display', size: 16, leading: 20, color: L.c.accent, after: s.read ? 2 : 6 })
      if (s.read) L.text(s.read, { base: 'sansBold', size: 10.5, leading: 14, color: L.c.gold, after: 8 })
      L.onContinue = null
    }
    renderSectionBody(L, s)
  }
  for (const s of sections) {
    L.currentSection = s
    const start = { pages: L.pages.length, outline: outline.length, toc: toc.length, part }
    drawSection(s)
    // A workbook section keeps to its own page where it can: if an illustration pushed a few lines
    // onto another page, the section is laid out again with the illustrations a little smaller.
    if (design !== DESIGNS.workbook || L.pages.length - start.pages < 2 || !(s.blocks || []).some(b => b.type === 'figure' && L.images.get(b.image?.src))) continue
    const undo = () => { while (L.pages.length > start.pages) { L.pages.pop(); doc.removePage(doc.getPageCount() - 1) } outline.length = start.outline; toc.length = start.toc; part = start.part }
    const best = { scale: 1, pages: L.pages.length - start.pages }
    for (const scale of [0.8, 0.65]) {
      undo(); L.figureScale = scale; drawSection(s)
      const n = L.pages.length - start.pages
      if (n < best.pages) { best.scale = scale; best.pages = n; break }
    }
    if (L.figureScale !== best.scale) { undo(); L.figureScale = best.scale; drawSection(s) }
    L.figureScale = 1
  }
  // Booklets fold in fours: pad with lined note pages.
  while (L.pages.length % 4 !== 0) { L.newPage(); L.y = design === DESIGNS.workbook ? 58 : 56; L.text('Notes', { base: 'display', size: design === DESIGNS.workbook ? 23 : 16, leading: 24, color: L.c.accent, after: 4 }); L.fillLines(8) }
  if (tocPages) fillContents(L, tocStart, tocPages, toc)
  headerFooter(L, L.pages.length)
  setOutline(doc, outline)
  return doc.save()
}

function renderSectionBody(L, s) {
  const blocks = s.blocks || []
  for (const b of blocks) L.block(b, s)
  if (!blocks.length && /notes|journal/i.test(`${s.title} ${s.part}`)) L.fillLines(10)
}

function fillContents(L, start, count, toc) {
  const { c, fonts, m, W, H } = L
  let i = 0
  for (let p = 0; p < count; p++) {
    L.page = L.pages[start + p].page
    L.y = 50
    if (p === 0) L.text('Contents', { base: 'display', size: 20.5, leading: 26, color: c.accent, after: 8 })
    while (i < toc.length && L.y < H - m.bottom - 16) {
      const e = toc[i++]
      const f = e.part ? fonts.sansBold : fonts.body
      const size = e.part ? 9.6 : 9.4
      const indent = e.part ? 0 : 10
      const num = String(e.page)
      const numW = f.font.widthOfTextAtSize(num, size)
      let title = safe(f, e.title)
      const maxW = L.width - indent - numW - 14
      while (f.font.widthOfTextAtSize(title, size) > maxW && title.length > 8) title = title.slice(0, -2)
      if (title !== safe(f, e.title)) title = (title.replace(/\s+\S*$/, '') || title) + '…'
      L.y += e.part ? 17 : 14.5
      L.page.drawText(title, { x: m.left + indent, y: H - L.y, size, font: f.font, color: e.part ? c.accent : c.ink })
      const tw = f.font.widthOfTextAtSize(title, size)
      const dotsX = m.left + indent + tw + 4, dotsEnd = W - m.right - numW - 4
      const dot = fonts.body.font.widthOfTextAtSize('. ', size)
      let dots = ''; for (let x = dotsX; x + dot < dotsEnd; x += dot) dots += '. '
      if (dots) L.page.drawText(dots, { x: dotsEnd - fonts.body.font.widthOfTextAtSize(dots, size), y: H - L.y, size, font: fonts.body.font, color: c.rule })
      L.page.drawText(num, { x: W - m.right - numW, y: H - L.y, size, font: f.font, color: c.ink })
    }
  }
}

// Two reading pages per side of a US Letter landscape sheet, in saddle-stitch order.
export async function imposeBooklet(readingBytes) {
  const src = await PDFDocument.load(readingBytes)
  const out = await PDFDocument.create()
  out.setTitle(`${src.getTitle() || 'Study'} (Booklet Printing Edition)`); out.setCreator('Berean Study Desk'); out.setProducer('Berean Study Desk')
  const count = src.getPageCount()
  const embedded = await out.embedPages(src.getPages())
  const { sides } = bookletOrder(count)
  for (const [left, right] of sides) {
    const sheet = out.addPage([792, 612])
    for (const [n, x] of [[left, 0], [right, 396]]) {
      if (!n) continue
      const pg = embedded[n - 1]
      const scale = Math.min(396 / pg.width, 612 / pg.height)
      sheet.drawPage(pg, { x: x + (396 - pg.width * scale) / 2, y: (612 - pg.height * scale) / 2, xScale: scale, yScale: scale })
    }
  }
  return out.save()
}


/** Studio edition: independent typesetting, adjustable trim, no mutation of the source Study. */
export async function buildStudioEdition(study, settings = {}, {dimensions=[396,612], padBooklet=false}={}) {
  const [w,h]=dimensions
  const base=DESIGNS[study.content?.template]||DESIGNS.character
  const margin=Math.max(36,Math.min(86,Number(settings.margin||0.65)*72))
  const size=Math.max(9,Math.min(14,Number(settings.fontSize||11)))
  const colors=settings.palette==='monochrome'?{...base.colors,accent:hex('#222222'),gold:hex('#555555'),tint:hex('#EEEEEE'),ink:hex('#222222'),muted:hex('#555555')}:settings.palette==='blue'?{...base.colors,accent:hex('#23516E'),gold:hex('#916B31'),tint:hex('#E8F0F4')}:base.colors
  const design={...base,studio:true,colors,margin:{left:margin,right:margin,top:margin,bottom:margin},body:{size,leading:size*1.43},contents:true}
  const doc=await PDFDocument.create()
  doc.setTitle(study.title||'Study');doc.setSubject(study.subtitle||'');doc.setCreator('Berean Study Desk')
  if(settings.author)doc.setAuthor(settings.author)
  const fonts=await loadFonts(doc,design),L=new Layout(doc,fonts,design,study,w,h)
  L.images=new Map()
  const cv=study.content?.cover||{},sections=study.content?.sections||[]
  for(const src of new Set([cv.image?.src,...sections.flatMap(s=>(s.blocks||[]).filter(b=>b.type==='figure').map(b=>b.image?.src))].filter(Boolean))) {
    try{if(src.startsWith('data:image/png;base64,'))L.images.set(src,await doc.embedPng(src));else if(src.startsWith('data:image/jpeg;base64,'))L.images.set(src,await doc.embedJpg(src))}catch{/* invalid image falls back to alt */}
  }
  L.newPage({plain:true})
  const titleSize=Math.min(30,Math.max(16,w/15)),center={align:'center',color:L.c.accent}
  if(cv.series)L.text(cv.series,{...center,base:'sansBold',size:11,leading:15,after:18})
  L.text(study.title,{...center,base:'display',size:titleSize,leading:titleSize*1.18,after:12})
  if(study.subtitle)L.text(study.subtitle,{...center,base:'displayLight',size:16,leading:20,after:18})
  if(cv.image?.src&&L.images.has(cv.image.src)){
    const img=L.images.get(cv.image.src),rest=h-margin-L.y-65,scale=Math.min(L.width/img.width,Math.max(0,Math.min(h*.28,rest))/img.height)
    if(scale>0){const iw=img.width*scale,ih=img.height*scale;L.page.drawImage(img,{x:(w-iw)/2,y:h-L.y-ih,width:iw,height:ih});L.y+=ih+16}
  }
  if(settings.author)L.text(settings.author,{...center,base:'sansBold',size:12,leading:17})
  if(cv.description)L.text(cv.description,{...center,size:10,leading:14})
  const rows=sections.length+sections.filter((s,i)=>s.part&&s.part!==sections[i-1]?.part).length
  const perPage=Math.max(10,Math.floor((h-margin-95)/17))
  const count=Math.max(1,Math.ceil((rows+2)/perPage)),start=L.pages.length
  for(let i=0;i<count;i++)L.newPage()
  const toc=[],outline=[]
  let part=''
  for(const s of sections){
    L.currentSection=s;L.newPage()
    if(s.part&&s.part!==part){part=s.part;toc.push({title:s.part,page:L.pages.length,part:true});outline.push({title:s.part,page:L.pages.length-1,level:0});L.text(s.part,{base:'sansBold',size:10,leading:14,color:L.c.gold,after:10})}
    const label=s.number!=null?s.number+'. '+s.title:s.title
    toc.push({title:label,page:L.pages.length});outline.push({title:label,page:L.pages.length-1,level:part?1:0})
    L.text(label,{base:'display',size:18,leading:22,color:L.c.accent,after:10})
    if(s.read)L.text(s.read,{base:'sansBold',size:10,leading:14,color:L.c.gold,after:10})
    renderSectionBody(L,s)
  }
  if(padBooklet)while(L.pages.length%4){L.newPage();L.text('Notes',{base:'display',size:16,leading:22,color:L.c.accent});L.fillLines(4)}
  fillContents(L,start,count,toc)
  for(const [i,p] of L.pages.entries()){
    if(p.plain)continue
    const f=fonts.sans.font,n=String(i+1),label=safe(fonts.sans,study.title||'Study')
    let bounded=label;while(bounded&&f.widthOfTextAtSize(bounded,8)>L.width-40)bounded=bounded.slice(0,-1)
    p.page.drawText(bounded,{x:margin,y:margin*.45,size:8,font:f,color:L.c.muted})
    p.page.drawText(n,{x:w-margin-f.widthOfTextAtSize(n,8),y:margin*.45,size:8,font:f,color:L.c.muted})
  }
  setOutline(doc,outline)
  return doc.save()
}
