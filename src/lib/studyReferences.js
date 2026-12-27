// Links are derived at reading time. The imported/generated study, response
// keys, and original PDFs never need to be rewritten.
import { bookNamePatterns, CANONICAL_BOOKS, resolveBookName } from './bibleBookNames.js'
import { chapterCount, verseCount } from './verseCounts.js'

const extraBooks = [
  ['Song of Songs','Song of Solomon'], ['1 Chron','1 Chronicles'], ['2 Chron','2 Chronicles'],
  ['1 King','1 Kings'], ['2 King','2 Kings'], ['1 Thes','1 Thessalonians'], ['2 Thes','2 Thessalonians'],
  ['Mat','Matthew'], ['Philem','Philemon'], ['Oba','Obadiah'],
]
const normalize = t => t.toLowerCase().replace(/[^a-z0-9]/g,'')
const extras = new Map(extraBooks.map(([name,book])=>[normalize(name),book]))
const bookPatterns = [...bookNamePatterns(), ...extraBooks.map(([name])=>({pattern:name.replace(/\s+/g,'\\s+'),length:name.length}))].sort((a,b)=>b.length-a.length)
const number = '\\d{1,3}'
const specSource = `${number}(?:\\s*:\\s*${number}[a-c]?)?(?:\\s*[-–—]\\s*${number}(?:\\s*:\\s*${number}[a-c]?|[a-c])?)?`
const endBoundary = '(?![a-z0-9:]|\\s*[-–—]\\s*\\d|\\s*:\\s*\\d)'
const namedSource = `\\b(${bookPatterns.map(p=>p.pattern).join('|')})\\.?\\s+(${specSource})${endBoundary}`
const continuation = new RegExp(`^([,;]\\s*)(${specSource})${endBoundary}`,'i')

function parseSpec(book,spec,context=null,separator='') {
  const m=spec.replace(/[–—]/g,'-').replace(/(\d)[a-c](?=\s*(?:-|$))/gi,'$1').match(/^(\d{1,3})(?:\s*:\s*(\d{1,3}))?(?:\s*-\s*(\d{1,3})(?:\s*:\s*(\d{1,3}))?)?$/)
  if(!m)return null
  const [,a,b,c,d]=m, n=CANONICAL_BOOKS.indexOf(book)+1
  const singleChapter=chapterCount(n)===1
  const shorthand=!b&&((separator===','&&context?.verse)||singleChapter&&(Number(a)>1||!!c))
  let startChapter,endChapter,startVerse,endVerse,whole
  if(shorthand){
    startChapter=endChapter=singleChapter?1:context.chapter
    startVerse=Number(a);endVerse=Number(c||a);whole=false
    if(d)return null
  }else if(b){
    startChapter=Number(a);endChapter=d?Number(c):startChapter
    startVerse=Number(b);endVerse=Number(d||c||b);whole=false
  }else{
    if(d)return null
    startChapter=Number(a);endChapter=Number(c||a);whole=true
  }
  const firstCount=verseCount(n,startChapter),lastCount=verseCount(n,endChapter)
  if(!firstCount||!lastCount||endChapter<startChapter||(!whole&&(startVerse<1||startVerse>firstCount||endVerse<1||endVerse>lastCount||startChapter===endChapter&&endVerse<startVerse)))return null
  const segments=[]
  for(let chapter=startChapter;chapter<=endChapter;chapter++){
    segments.push({book,chapter,start:whole?1:chapter===startChapter?startVerse:1,end:whole?verseCount(n,chapter):chapter===endChapter?endVerse:verseCount(n,chapter),whole})
  }
  return {segments,chapter:endChapter,verse:!whole}
}

// Preserve the exact original text as the visible link, including punctuation,
// disjoint lists, abbreviated books and cross-chapter ranges. Reject invalid
// chapters/verses instead of silently turning them into a different reference.
function findNamedScripture(text) {
  const matches=[],regex=new RegExp(namedSource,'gi')
  let m
  while((m=regex.exec(text))){
    const book=extras.get(normalize(m[1]))||resolveBookName(m[1])
    if(!book)continue
    const parsed=parseSpec(book,m[2]);if(!parsed)continue
    const segments=[...parsed.segments];let cursor=regex.lastIndex,context=parsed
    while(true){
      const next=text.slice(cursor).match(continuation);if(!next)break
      const more=parseSpec(book,next[2],context,next[1][0]);if(!more)break
      // A bare number after a comma is ambiguous in prose; only consume it
      // if it looks like part of the citation rather than the next sentence.
      const tail=text.slice(cursor+next[0].length)
      if(!next[2].includes(':')&&!/^(?:\s*(?:[,;.)\]!?:"'”]|$)|\s+(?:ESV|BSB|KJV|NIV|NLT|CSB|NASB|NKJV)\b)/i.test(tail))break
      segments.push(...more.segments);context=more;cursor+=next[0].length
    }
    const raw=text.slice(m.index,cursor)
    matches.push({kind:'scripture',index:m.index,length:raw.length,raw,segments})
    regex.lastIndex=cursor
  }
  return matches.filter(r=>!urlTokens(text).some(u=>r.index<u.index+u.length&&r.index+r.length>u.index))
}

// Only inherit a book for a syntactically complete parenthetical citation.
// Keep the printed text intact and never borrow a book from a later reference.
const impliedSource = `${number}\\s*:\\s*${number}[a-c]?(?:\\s*[-–—]\\s*${number}(?:\\s*:\\s*${number}[a-c]?|[a-c])?)?`
export function findStudyScripture(text,initialBook=null) {
  const value=String(text??''), named=findNamedScripture(value), matches=[...named]
  const candidates=new RegExp(`\\(\\s*(?:(?:cf\\.?|see(?: also)?)\\s+)?(${impliedSource}(?:[,;]\\s*${specSource})*)\\s*\\)`,'gi')
  let book=initialBook, next=0
  for(const m of value.matchAll(candidates)){
    const index=m.index+m[0].indexOf(m[1])
    while(next<named.length&&named[next].index<index)book=named[next++].segments.at(-1).book
    if(!book||named.some(r=>r.index<index+m[1].length&&r.index+r.length>index))continue
    const pieces=m[1].split(/([,;])\s*/), first=parseSpec(book,pieces[0])
    if(!first)continue
    const segments=[...first.segments];let context=first, valid=true
    for(let i=1;i<pieces.length;i+=2){
      const more=parseSpec(book,pieces[i+1],context,pieces[i])
      if(!more){valid=false;break}
      segments.push(...more.segments);context=more
    }
    if(valid&&!urlTokens(value).some(u=>index<u.index+u.length&&index+m[1].length>u.index))
      matches.push({kind:'scripture',index,length:m[1].length,raw:m[1],label:book+' '+m[1],segments})
  }
  return matches.sort((a,b)=>a.index-b.index)
}
export function lastStudyBook(text,initialBook=null){
  return findNamedScripture(String(text??'').replace(/\*/g,'')).at(-1)?.segments.at(-1).book||initialBook
}
// Carry prose context from paragraph to paragraph within a section only.
// Bibliographies, tables and parallel comparison figures are independent.
export function studySectionBookContexts(section){
  let book=lastStudyBook(section.read,lastStudyBook(section.title,lastStudyBook(section.kicker)))
  return (section.blocks||[]).map(b=>{
    if(!['p','h','quote','callout','question','prompt'].includes(b.type)){book=null;return null}
    const before=book
    for(const text of [b.title,b.text,b.ref])book=lastStudyBook(text,book)
    return before
  })
}

// Group repeated, disjoint ranges within a chapter without inventing verses
// between them. This also gives longer reads a one-chapter-at-a-time page list.
export function scripturePages(segments) {
  const pages=new Map()
  for(const s of segments||[]){
    const key=s.book+' '+s.chapter
    if(!pages.has(key))pages.set(key,{book:s.book,chapter:s.chapter,whole:false,ranges:[]})
    const p=pages.get(key);p.whole ||= s.whole;p.ranges.push({start:s.start,end:s.end})
  }
  return [...pages.values()].map(p=>{
    const ranges=[]
    for(const r of [...p.ranges].sort((a,b)=>a.start-b.start)){
      const last=ranges.at(-1)
      if(last&&r.start<=last.end+1)last.end=Math.max(last.end,r.end)
      else ranges.push({...r})
    }
    return {...p,ranges}
  })
}
export function scriptureSize(segments) {
  const pages=scripturePages(segments)
  const count=pages.reduce((sum,p)=>sum+p.ranges.reduce((n,r)=>n+r.end-r.start+1,0),0)
  return {count,short:pages.length>0&&!pages.some(p=>p.whole)&&count<=5,pages}
}
export const pageHeading = p => p.book+' '+p.chapter+(p.whole?'':':'+p.ranges.map(r=>r.start===r.end?r.start:r.start+'–'+r.end).join(', '))
export function biblePageUrl(page,whole=false) {
  const params=new URLSearchParams({book:page.book,chapter:page.chapter})
  if(!whole&&!page.whole&&page.ranges.length===1){params.set('verse',page.ranges[0].start);params.set('verseEnd',page.ranges[0].end)}
  return '/bible?'+params.toString()
}

function citationNumbers(raw){
  const result=[]
  for(const token of raw.replace(/^\[|\]$/g,'').split(/[,;]\s*/)){
    const m=token.trim().match(/^(\d{1,4})(?:\s*[-–—]\s*(\d{1,4}))?$/)
    if(!m)return []
    const first=Number(m[1]),last=Number(m[2]||m[1])
    if(first<1||last<first||last-first>30)return []
    for(let n=first;n<=last;n++)result.push(n)
  }
  return [...new Set(result)]
}
function safeUrl(value){
  try{const url=new URL(value);if(['http:','https:'].includes(url.protocol)&&!url.username&&!url.password)return url.href}catch{/* Not a URL. */}
  return null
}
function urlTokens(text){
  const result=[]
  // Do not turn trailing sentence punctuation into part of a URL.
  for(const m of text.matchAll(/https?:\/\/[^\s<>"'\]]+/gi)){
    let raw=m[0].replace(/[.,;:!?]+$/,'')
    while(raw.endsWith(')')&&(raw.match(/\)/g)||[]).length>(raw.match(/\(/g)||[]).length)raw=raw.slice(0,-1)
    const href=safeUrl(raw)
    if(href)result.push({kind:'url',index:m.index,length:raw.length,raw,href})
  }
  return result
}
export function studyInlineTokens(text,{citations=true,initialBook=null}={}){
  const value=String(text??'')
  const urls=urlTokens(value)
  const refs=findStudyScripture(value,initialBook)
  const notes=citations?[...value.matchAll(/\[\d{1,4}(?:\s*[-–—]\s*\d{1,4})?(?:\s*[,;]\s*\d{1,4}(?:\s*[-–—]\s*\d{1,4})?)*\]/g)].flatMap(m=>{
    const numbers=citationNumbers(m[0]);return numbers.length?[{kind:'citation',index:m.index,length:m[0].length,raw:m[0],numbers}]:[]
  }):[]
  const sorted=[...urls,...refs,...notes].filter(r=>r.kind==='url'||!urls.some(u=>r.index<u.index+u.length&&r.index+r.length>u.index)).sort((a,b)=>a.index-b.index||b.length-a.length)
  let cursor=0;const tokens=[]
  for(const t of sorted){
    if(t.index<cursor)continue
    if(t.index>cursor)tokens.push({kind:'text',raw:value.slice(cursor,t.index)})
    tokens.push(t);cursor=t.index+t.length
  }
  if(cursor<value.length)tokens.push({kind:'text',raw:value.slice(cursor)})
  return tokens
}

const definition = text => String(text??'').trim().match(/^(?:\*{1,2})?(?:\[(\d{1,4})\]|(\d{1,4})[.)])(?:\*{1,2})?\s*(.+)$/s)
// Existing imported and generated reference lists preserve their original
// numbering. Only explicitly numbered definitions are indexed; no guessing.
export function studyFootnotes(content) {
  const notes=new Map(), seen=new Set()
  for(const section of content?.sections||[]){
    const heading=[section.title,section.kicker,section.part].filter(Boolean).join(' · ')
    const citationSection=/\b(?:bibliography|footnotes|endnotes|references|sources consulted|reference library|study notes|sources and further reading)\b/i.test([section.title,section.kicker].join(' '))
    for(const [index,b] of (section.blocks||[]).entries()){
      const lines=b.type==='refs'?(b.items||[]):b.type==='ref'||(citationSection&&b.type==='p'&&/^\s*(?:\*+)?\[\d+\]/.test(b.text||''))?[b.text]:[]
      for(const [i,line] of lines.entries()){
        const m=definition(line);if(!m)continue
        const number=Number(m[1]||m[2]), body=m[3].trim()
        if(!number||!body)continue
        const dedupe=section.id+'\0'+number+'\0'+body
        if(seen.has(dedupe))continue
        seen.add(dedupe)
        if(!notes.has(number))notes.set(number,[])
        notes.get(number).push({number,body,sectionId:section.id,heading,key:section.id+'-'+index+'-'+i})
      }
    }
  }
  return notes
}
export function findFootnotes(index,numbers,sectionId){
  return numbers.map(number=>{
    const all=index.get(number)||[]
    const local=all.filter(n=>n.sectionId===sectionId)
    const entries=local.length?local:all
    return {number,entries:[...new Map(entries.map(entry=>[entry.body,entry])).values()]}
  })
}
