import {inductiveUrl} from '../lib/inductiveModel'
import { atlasContextUrl } from '../lib/atlasModel'
import { Fragment,createContext,useCallback,useContext,useEffect,useMemo,useRef,useState } from 'react'
import { ArrowLeft,BookOpen,ChevronLeft,ChevronRight,ExternalLink,X } from 'lucide-react'
import { studyInlineTokens,studyFootnotes,findFootnotes,scriptureSize,pageHeading,biblePageUrl } from '../lib/studyReferences'
import { fetchStudyChapter,selectStudyVerses } from '../lib/studyScripture'
import { TRANSLATIONS } from '../lib/translationCatalog'
import { orderedTranslations } from '../lib/preferences'
import { passageCapture,footnoteCapture,studySource } from '../lib/studyCaptureModel'
import { canonicalIndex } from '../lib/bibleBookNames'
import { verseCount } from '../lib/verseCounts'
import StudyCaptureActions from './StudyCaptureActions'

const ReferencesContext=createContext(null)
const SectionContext=createContext(null)
export function StudyReferenceScope({sectionId,initialBook=null,children}){
  return <SectionContext.Provider value={{sectionId,initialBook}}>{children}</SectionContext.Provider>
}

export function StudyReferenceProvider({content,preferences,studyId,userId,studyTitle,sourceOverride,children}){
  const [stack,setStack]=useState([]),trigger=useRef(null),sequence=useRef(0)
  const footnotes=useMemo(()=>studyFootnotes(content),[content])
  const current=stack.at(-1)
  const open=useCallback((token,sectionId,element)=>{
    if(!trigger.current)trigger.current={element,top:document.scrollingElement?.scrollTop,left:document.scrollingElement?.scrollLeft}
    const key=++sequence.current
    setStack(old=>[...old,{...token,sectionId,key}])
  },[])
  const context=useMemo(()=>({open}),[open])
  function close(){
    setStack([])
    const origin=trigger.current
    trigger.current=null
    // Returning focus must not shift the document to a different position.
    requestAnimationFrame(()=>{
      if(!origin?.element?.isConnected)return
      if(document.scrollingElement&&origin.top!=null){
        document.scrollingElement.scrollTop=origin.top
        document.scrollingElement.scrollLeft=origin.left
      }
      origin.element.focus({preventScroll:true})
    })
  }
  useEffect(()=>{setStack([]);trigger.current=null},[studyId])
  return <ReferencesContext.Provider value={context}>{children}{current&&<ReferenceDialog current={current} footnotes={footnotes} preferences={preferences} userId={userId} source={sourceOverride||studySource(studyId,studyTitle,current.sectionId,window.location?.origin||"https://bereanstudydesk.app")} hasParent={stack.length>1} onBack={()=>setStack(old=>old.slice(0,-1))} onClose={close} onExpand={()=>setStack(old=>old.map((entry,i)=>i===old.length-1?{...entry,expanded:true}:entry))}/>}</ReferencesContext.Provider>
}

// Inline markup stays inline: no nested paragraphs, no rewriting the source,
// no links in text-entry fields. Existing *italic* and **bold** are retained.
export function StudyInline({text,citations=true}){
  const context=useContext(ReferencesContext),scope=useContext(SectionContext)
  // Parse the continuous plain text first, so formatting never interrupts
  // context or hides the parentheses surrounding an abbreviated citation.
  let value='',cursor=0
  const spans=String(text??'').split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map(part=>{
    const mark=part.startsWith('**')&&part.endsWith('**')&&part.length>4?'strong':part.startsWith('*')&&part.endsWith('*')&&part.length>2?'em':null
    const raw=mark?part.slice(mark==='strong'?2:1,mark==='strong'?-2:-1):part
    const start=value.length;value+=raw;return {start,end:value.length,mark}
  })
  const wrap=(mark,child,key)=>mark==='strong'?<strong key={key}>{child}</strong>:mark==='em'?<em key={key}>{child}</em>:<Fragment key={key}>{child}</Fragment>
  return studyInlineTokens(value,{citations,initialBook:scope?.initialBook}).map((token,i)=>{
    const start=cursor,end=cursor+=token.raw.length
    const relevant=spans.filter(s=>s.end>start&&s.start<end)
    const one=relevant.length===1?relevant[0]:null
    const content=one?token.raw:relevant.map((s,j)=>wrap(s.mark,value.slice(Math.max(start,s.start),Math.min(end,s.end)),j))
    let node=content
    if(token.kind==='url')node=<a className="sd-inline-url" href={token.href} target="_blank" rel="noopener noreferrer" title="Open source in a new tab">{content}</a>
    else if(token.kind!=='text'&&context)node=<button type="button" className={'sd-inline-link'+(token.kind==='citation'?' sd-citation-link':'')} aria-haspopup="dialog" title={token.kind==='citation'?'View citation '+token.raw:'Read '+(token.label||token.raw)} onClick={e=>context.open(token,scope?.sectionId,e.currentTarget)}>{content}</button>
    return wrap(one?.mark,node,i)
  })
}

function ReferenceDialog({current,footnotes,preferences,userId,source,hasParent,onBack,onClose,onExpand}){
  const dialog=useRef(null)
  const size=useMemo(()=>current.kind==='scripture'?scriptureSize(current.segments):null,[current.kind,current.segments])
  const drawer=!!size&&(!size.short||current.expanded)
  useEffect(()=>{
    const node=dialog.current
    if(node&&!node.open)node.showModal()
    return()=>{if(node?.open)node.close()}
  },[])
  const titleId='sd-reference-dialog-title'
  return <dialog ref={dialog} className={'sd-reference-dialog'+(drawer?' sd-reference-drawer':'')} aria-labelledby={titleId} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
    <div className="sd-reference-layout">
      <header className="sd-reference-header">
        <div className="sd-reference-top">
          {hasParent&&<button type="button" className="btn btn-ghost sd-reference-parent" onClick={onBack}><ChevronLeft size={16} aria-hidden="true"/>Back to reference</button>}
          <button type="button" className="btn btn-ghost sd-reference-return" onClick={onClose} autoFocus><ArrowLeft size={17} aria-hidden="true"/>{new URL(source.url).pathname.startsWith("/characters/")?"Back to character":"Back to study"}</button>
          <button type="button" className="btn btn-icon btn-ghost" aria-label="Close reference" onClick={onClose}><X size={20} aria-hidden="true"/></button>
        </div>
        <h2 id={titleId}>{current.kind==='citation'?('Source '+current.raw):(current.label||current.raw)}</h2>
      </header>
      {current.kind==='scripture'?<ScripturePreview key={current.key} current={current} size={size} drawer={drawer} preferences={preferences} onExpand={onExpand} userId={userId} source={source}/>:<div className="sd-reference-body"><FootnotePreview current={current} footnotes={footnotes} userId={userId} source={source}/></div>}
    </div>
  </dialog>
}

function FootnotePreview({current,footnotes,userId,source}){
  return <div className="sd-reference-notes">
    {findFootnotes(footnotes,current.numbers,current.sectionId).map(({number,entries})=><section className="sd-source-note" key={number}>
      {current.numbers.length>1&&<h3>[{number}]</h3>}
      {entries.length?entries.map(entry=><StudyReferenceScope key={entry.key} sectionId={entry.sectionId}>
        {entries.length>1&&<p className="sd-muted">{entry.heading||'Numbered source'}</p>}
        <p><StudyInline text={entry.body}/></p>
        <StudyCaptureActions key={current.key+entry.key} userId={userId} capture={footnoteCapture(entry,source)}/>
      </StudyReferenceScope>):<p role="status">The reference [{number}] wasn’t found in this study’s numbered sources. Check the original Reading Edition PDF; no citation has been guessed.</p>}
    </section>)}
    <p className="sd-muted">Source links open in a new tab, leaving your study here.</p>
  </div>
}

function ScripturePreview({current,size,drawer,preferences,onExpand,userId,source}){
  const [translation,setTranslation]=useState(preferences.translation)
  const [pageIndex,setPageIndex]=useState(0),[whole,setWhole]=useState(false),[result,setResult]=useState(null),[error,setError]=useState(''),[retry,setRetry]=useState(0)
  const body=useRef(null),cache=useRef(new Map())
  const pages=size.pages,active=pages[Math.min(pageIndex,pages.length-1)]
  const enabled=orderedTranslations(TRANSLATIONS,preferences),meta=TRANSLATIONS.find(t=>t.id===translation)
  // A short cross-chapter passage may require two lookups; longer readings
  // retrieve only the selected chapter. Cache only for this open reference.
  const visible=drawer?[active]:pages
  const key=translation+'|'+(drawer?pageIndex:'short')
  useEffect(()=>{
    let alive=true
    setResult(null);setError('')
    const chapters=drawer?[active]:pages
    async function load(page){
      const cacheKey=translation+'/'+page.book+'/'+page.chapter
      if(!cache.current.has(cacheKey)){
        const pending=fetchStudyChapter(translation,page.book,page.chapter).catch(e=>{cache.current.delete(cacheKey);throw e})
        cache.current.set(cacheKey,pending)
      }
      const loaded=await cache.current.get(cacheKey)
      return {page,...loaded}
    }
    Promise.all(chapters.map(load)).then(rows=>{if(alive)setResult({key,rows})}).catch(e=>{if(alive)setError(e.message||'This translation could not load.')})
    return()=>{alive=false}
  },[key,retry,translation,drawer,active,pages])
  useEffect(()=>{if(body.current)body.current.scrollTop=0},[key])
  const ready=result?.key===key
  const shown=ready?result.rows:[]
  const showWhole=whole||current.expanded
  const bibleLink=biblePageUrl(active,showWhole)
  const attribution=[...new Set(shown.map(r=>r.copyright).filter(Boolean))]
  const capturePages=visible.map(p=>drawer&&showWhole?{...p,whole:true,ranges:[{start:1,end:verseCount(canonicalIndex(p.book)+1,p.chapter)}]}:p)
  const capture=passageCapture({
    pages:capturePages,projectPages:drawer&&showWhole?capturePages:pages,
    rows:shown.map(({page,verses},i)=>({page:capturePages[i],verses:selectStudyVerses(verses,page,drawer&&showWhole)})),
    translation:meta?.short||translation,source,attribution,
  })
  const move=index=>{setPageIndex(Math.max(0,Math.min(pages.length-1,index)));setWhole(false)}
  return <>
    <div className="sd-reference-toolbar">
      <label>Translation <select aria-label="Scripture translation" value={translation} onChange={e=>{setTranslation(e.target.value);setError('')}}>{[...enabled,...(!enabled.some(t=>t.id===translation)&&meta?[meta]:[])].map(t=><option key={t.id} value={t.id}>{t.short}</option>)}</select></label>
      {drawer&&pages.length>1&&<nav className="sd-reference-nav" aria-label="Referenced chapters">
        <button type="button" className="btn btn-icon btn-ghost" aria-label="Previous chapter" disabled={pageIndex===0} onClick={()=>move(pageIndex-1)}><ChevronLeft size={18}/></button>
        <select aria-label="Select referenced chapter" value={pageIndex} onChange={e=>move(Number(e.target.value))}>{pages.map((p,i)=><option key={i} value={i}>{pageHeading(p)}</option>)}</select>
        <button type="button" className="btn btn-icon btn-ghost" aria-label="Next chapter" disabled={pageIndex===pages.length-1} onClick={()=>move(pageIndex+1)}><ChevronRight size={18}/></button>
      </nav>}
      {drawer&&!active.whole&&!current.expanded&&<button type="button" className="btn btn-ghost sd-reference-context" onClick={()=>setWhole(w=>!w)}>{whole?'Show cited verses':'Show whole chapter'}</button>}
    </div>
    <div ref={body} className="sd-reference-body" aria-live="polite">
      {!ready&&!error&&<p role="status" className="sd-muted">Loading {meta?.short||translation}…</p>}
      {error&&<div className="sd-reference-error"><p role="alert">Could not load {meta?.short||translation}. {error}</p><button type="button" className="btn btn-secondary" onClick={()=>{setError('');setRetry(n=>n+1)}}>Retry</button>{translation!=='BSB'&&<button type="button" className="btn btn-ghost" onClick={()=>{setTranslation('BSB');setError('')}}>Read in BSB instead</button>}</div>}
      {shown.map(({page,verses})=>{
        const selected=selectStudyVerses(verses,page,drawer&&showWhole)
        return <section className="sd-reference-verses" key={page.book+page.chapter}><h3>{drawer&&showWhole?page.book+' '+page.chapter:pageHeading(page)}{visible.length>1?' · '+(meta?.short||translation):''}</h3>{selected.length?selected.map(v=><p key={v.number}><sup>{v.number}</sup>{' '}{v.text}</p>):<p role="status">The requested verse numbers are not available in this translation.</p>}{!page.whole&&!showWhole&&selected.length<page.ranges.reduce((n,r)=>n+r.end-r.start+1,0)&&selected.length>0&&<p className="sd-muted">Some cited verse numbers are unavailable in this translation.</p>}</section>
      })}
      {attribution.map(a=><small className="sd-reference-attribution" key={a}>{a}</small>)}
    </div>
    <footer className="sd-reference-footer">
      <StudyCaptureActions key={translation+'|'+capture.label+'|'+capture.projectLabel} userId={userId} capture={capture}/>
      {!drawer&&<button type="button" className="btn btn-secondary" onClick={onExpand}><BookOpen size={16}/>Read whole chapter</button>}
      <a className="btn btn-ghost" href={inductiveUrl({ref:capture.fields.ref,...(new URL(source.url).pathname.startsWith("/characters/")?{character:new URL(source.url).pathname.split("/")[2]}:{study:new URL(source.url).pathname.split("/")[2],section:new URL(source.url).hash.slice(1)})})} target="_blank" rel="noopener noreferrer">Start inductive study</a>
      <a className="btn btn-ghost" href={atlasContextUrl(capture.fields.ref)} target="_blank" rel="noopener noreferrer">Atlas & Timeline (new tab)</a>
      <a className="btn btn-ghost" href={bibleLink} target="_blank" rel="noopener noreferrer"><ExternalLink size={16}/>Bible Study (new tab)</a>
    </footer>
  </>
}
