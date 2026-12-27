import {useEffect,useMemo,useState} from 'react'
import {BookOpen,ChevronLeft,ChevronRight,ExternalLink,Highlighter,Languages,Plus} from 'lucide-react'
import {TRANSLATIONS} from '../lib/translationCatalog'
import {orderedTranslations} from '../lib/preferences'
import {fetchStudyChapter,selectStudyVerses} from '../lib/studyScripture'
import {pageHeading,biblePageUrl} from '../lib/studyReferences'
import {selectedVerseReference} from '../lib/inductiveModel'
import {loadChapterHighlights,highlightVerses,clearVerseHighlights} from '../lib/verseHighlights'
import {HIGHLIGHT_PALETTE,paletteColor} from '../lib/highlightPalette'
import {repeatedWords} from '../lib/studyHighlights'
import WordStudy,{StudyWords} from './WordStudy'
import {CANONICAL_BOOKS} from '../lib/bibleBookNames'
function translationOptions(prefs,selected){const items=orderedTranslations(TRANSLATIONS,prefs);return [...items,...TRANSLATIONS.filter(t=>selected.includes(t.id)&&!items.some(m=>m.id===t.id))]}
export default function InductiveReader({userId,state,prefs,pages,change,onSelection,onEvidence}){
 const page=pages[state.page]||pages[0],meta=translationOptions(prefs,[state.translation,state.comparison])
 const [primary,setPrimary]=useState(null),[parallel,setParallel]=useState(null),[error,setError]=useState(''),[compareError,setCompareError]=useState(''),[retry,setRetry]=useState(0),[selected,setSelected]=useState([]),[colors,setColors]=useState({}),[highlightError,setHighlightError]=useState(''),[busy,setBusy]=useState(false),[word,setWord]=useState(null),[showRepeated,setShowRepeated]=useState(false)
 useEffect(()=>{let live=true;setPrimary(null);setError('');fetchStudyChapter(state.translation,page.book,page.chapter).then(r=>{if(live)setPrimary(r)}).catch(e=>{if(live)setError(e.message||'Passage unavailable.')});return()=>{live=false}},[page.book,page.chapter,state.translation,retry])
 useEffect(()=>{let live=true;setParallel(null);setCompareError('');if(state.comparison)fetchStudyChapter(state.comparison,page.book,page.chapter).then(r=>{if(live)setParallel(r)}).catch(e=>{if(live)setCompareError(e.message||'Comparison unavailable.')});return()=>{live=false}},[page.book,page.chapter,state.comparison,retry])
 useEffect(()=>{let live=true;setSelected([]);setColors({});setWord(null);setHighlightError('');onSelection(pageHeading(page));loadChapterHighlights(page.book,page.chapter).then(c=>{if(live)setColors(c)}).catch(()=>{if(live)setHighlightError('Existing verse highlights could not load.')});return()=>{live=false}},[page,onSelection])
 const verses=useMemo(()=>primary?selectStudyVerses(primary.verses,page):[],[primary,page])
 const compare=useMemo(()=>new Map((parallel?.verses||[]).map(v=>[v.number,v.text])),[parallel])
 const words=useMemo(()=>repeatedWords(verses),[verses])
 const ref=selectedVerseReference(page,selected)
 function toggle(v){const next=selected.includes(v)?selected.filter(n=>n!==v):[...selected,v];setSelected(next);onSelection(selectedVerseReference(page,next))}
 function move(n){change(s=>({...s,page:n}));setSelected([]);onSelection(pageHeading(pages[n]))}
 async function color(key){
  if(!selected.length||busy)return
  setBusy(true);setHighlightError('')
  try{if(key)await highlightVerses(userId,page.book,page.chapter,selected,key);else await clearVerseHighlights(page.book,page.chapter,selected);setColors(c=>{const next={...c};for(const n of selected)if(key)next[n]=key;else delete next[n];return next})}
  catch(e){setHighlightError(e.message||'Could not save highlight.')}finally{setBusy(false)}
 }
 function openWord(v,w='',index=-1){setWord({book:page.book,bookNumber:CANONICAL_BOOKS.indexOf(page.book)+1,chapter:page.chapter,verse:v.number,text:v.text,word:w,index,translation:state.translation})}
 const selectedVerse=verses.find(v=>v.number===selected[0])||verses[0]
 return <section className="card inductive-reader" aria-label="Scripture reader">
   <header className="inductive-card-head"><div><h2><BookOpen size={19}/> Scripture</h2><p>{pageHeading(page)}</p></div><a className="btn btn-ghost" href={biblePageUrl(page)} target="_blank" rel="noreferrer">Full Bible <ExternalLink size={15}/></a></header>
   <div className="inductive-reader-tools inductive-no-print">
     <label>Translation<select className="input" aria-label="Reading translation" value={state.translation} onChange={e=>change(s=>({...s,translation:e.target.value,comparison:s.comparison===e.target.value?'':s.comparison}))}>{meta.map(t=><option key={t.id} value={t.id}>{t.short||t.name}</option>)}</select></label>
     <label>Compare<select className="input" aria-label="Compare translation" value={state.comparison} onChange={e=>change(s=>({...s,comparison:e.target.value}))}><option value="">None</option>{meta.filter(t=>t.id!==state.translation).map(t=><option key={t.id} value={t.id}>{t.short||t.name}</option>)}</select></label>
     {pages.length>1&&<div className="inductive-page-nav"><button className="btn btn-icon" aria-label="Previous chapter" disabled={state.page===0} onClick={()=>move(state.page-1)}><ChevronLeft size={18}/></button><select aria-label="Study chapter" value={state.page} onChange={e=>move(Number(e.target.value))}>{pages.map((p,i)=><option key={i} value={i}>{pageHeading(p)}</option>)}</select><button className="btn btn-icon" aria-label="Next chapter" disabled={state.page===pages.length-1} onClick={()=>move(state.page+1)}><ChevronRight size={18}/></button></div>}
   </div>
   <div className="inductive-reader-status"><span>{selected.length?ref:'Select verses using their numbers; right-click or long-press words for Word Study.'}</span>{selected.length>0&&<button className="btn btn-ghost" onClick={()=>{setSelected([]);onSelection(pageHeading(page))}}>Clear selection</button>}</div>
   <div className="inductive-selection-actions inductive-no-print"><button className="btn btn-secondary" disabled={!selected.length} onClick={()=>onEvidence({type:'scripture',title:ref,ref,citation:ref+' · '+state.translation,url:biblePageUrl(page),body:''})}><Plus size={16}/> Add selection to evidence</button><button className="btn btn-secondary" disabled={!selectedVerse} onClick={()=>openWord(selectedVerse)}><Languages size={16}/> Word Study</button><button className="btn btn-ghost" aria-pressed={showRepeated} onClick={()=>setShowRepeated(v=>!v)}>Repeated words</button></div>
   {selected.length>0&&<div className="inductive-highlights inductive-no-print"><Highlighter size={16}/>{HIGHLIGHT_PALETTE.map(c=><button key={c.key} type="button" className="inductive-swatch" style={{background:c.tint,borderColor:c.ink,color:'#24312d'}} disabled={busy} title={prefs.highlightLabels[c.key]} aria-label={'Highlight '+prefs.highlightLabels[c.key]} onClick={()=>color(c.key)}>{prefs.highlightLabels[c.key]}</button>)}<button className="btn btn-ghost" disabled={busy} onClick={()=>color('')}>Remove</button></div>}
   {highlightError&&<p role="alert">{highlightError}</p>}
   {showRepeated&&<div className="inductive-repeats">{words.length?words.map(r=><span key={r.word}>{r.word} ×{r.count}</span>):'No frequently repeated words in the displayed passage.'}<small>Word counts in the displayed translation are observation aids, not interpretation.</small></div>}
   {error?<p role="alert">{error} <button className="btn btn-secondary" onClick={()=>setRetry(n=>n+1)}>Retry</button></p>:!primary?<p role="status">Loading Scripture…</p>:!verses.length?<p>No verse text was returned for the selected range.</p>:<div className={'inductive-scripture'+(state.comparison?' has-compare':'')} style={{'--ind-reading-size':prefs.fontSize+'px','--ind-reading-line':prefs.lineHeight}}>
    {state.comparison&&<div className="inductive-parallel-head"><strong>{state.translation}</strong><strong>{state.comparison}</strong></div>}
    {verses.map(v=><div className="inductive-verse-row" key={v.number}><div className={'inductive-verse'+(selected.includes(v.number)?' selected':'')} style={colors[v.number]?{background:paletteColor(colors[v.number])?.tint,color:'#202b28'}:undefined}><button type="button" className="inductive-verse-number" aria-pressed={selected.includes(v.number)} aria-label={'Select verse '+v.number} onClick={()=>toggle(v.number)}>{v.number}</button> <StudyWords text={v.text} onStudy={(w,i)=>openWord(v,w,i)}/></div>{state.comparison&&<div className="inductive-verse comparison">{compare.has(v.number)?<><sup>{v.number}</sup> {compare.get(v.number)}</>:compareError?'Unavailable':parallel?'Verse unavailable':'Loading…'}</div>}</div>)}
   </div>}
   {compareError&&<p role="alert">{compareError} <button className="btn btn-secondary" onClick={()=>setRetry(n=>n+1)}>Retry</button></p>}
   {primary?.copyright&&<small className="inductive-attribution">{primary.copyright}</small>}{parallel?.copyright&&<small className="inductive-attribution">{parallel.copyright}</small>}
   {word&&<WordStudy request={word} onClose={()=>setWord(null)} onCapture={({id,entry,word:kjvWord,request})=>{const reference=request.book+' '+request.chapter+':'+request.verse;const body=[entry.o,entry.tr,entry.pos,entry.str].filter(v=>typeof v==='string'&&v).join(' · ');if(onEvidence({type:'language',title:id+' — '+kjvWord,body:body.slice(0,6000),ref:reference,citation:'BibleEngine KJV / Strong’s dictionary; lexical entry, not a contextual interpretation',url:'https://biblehub.com/'+(id[0]==='H'?'hebrew':'greek')+'/'+id.slice(1)+'.htm',stage:'interpretation'}))setWord(null)}}/>}
 </section>
}
