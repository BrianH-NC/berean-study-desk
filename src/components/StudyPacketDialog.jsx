import { readRecovery, useFormRecovery } from '../lib/useFormRecovery'
import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { useAuth } from '../App'
import { ownedRows } from '../lib/dailyStudyData'
import { guideText, sermonTitle } from '../lib/sermonModel'
import { studyPassage } from '../lib/studyPassage'
import { downloadStudyFile, packetHtml, packetText } from '../lib/studyToolsModel'
import '../screens/DailyStudy.css'

const noteItem=n=>({id:`note:${n.id}`,kind:n.note_type==='quotation'?'Quotations':'Notes',title:n.title||'Untitled note',citation:n.ref||(n.page?`p. ${n.page}`:''),body:n.body||''})

// Gather notes, quotations, sermons and BSB passages into one printable packet.
// Opened from a note's menu in Notes, starting with that note.

export default function StudyPacketDialog({startNote,projectSeed,onClose}){
 const dialog=useRef(null)
 useEffect(()=>{dialog.current?.showModal()},[])
 const user=useAuth(),[sources,setSources]=useState([]),[selected,setSelected]=useState([]),[title,setTitle]=useState(projectSeed?.title||'My study packet'),[query,setQuery]=useState(''),[type,setType]=useState('all'),[ref,setRef]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(true),[working,setWorking]=useState(false),[retry,setRetry]=useState(0)
 useEffect(()=>{let live=true;setLoading(true);Promise.all([ownedRows('entries',user.id,'id,title,body,ref,note_type,page'),ownedRows('sermons',user.id,'id,title,speaker,sermon_date,source_url,description,notes,study_guide')]).then(([notes,sermons])=>{if(!live)return;setSources([...notes.map(noteItem),...sermons.map(s=>({id:`sermon:${s.id}`,kind:'Sermons',title:sermonTitle(s),citation:[s.speaker,s.sermon_date,s.source_url].filter(Boolean).join(' · '),body:[s.description,s.notes,s.study_guide?`AI-assisted study guide — a study aid, not an authoritative conclusion.\n\n${guideText(s)}`:''].filter(Boolean).join('\n\n')}))]);setError('')}).catch(e=>{if(live)setError(e.message)}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[user.id,retry])
 const project=useRef(projectSeed).current
 const recoveryKey=`${user.id}:packet${project?':project:'+project.id:''}`
 const hadDraft=useRef(!!readRecovery(recoveryKey)).current
 const recovery=useFormRecovery(recoveryKey,{title,selected,ref},saved=>{setTitle(saved.title||'My study packet');setSelected(Array.isArray(saved.selected)?saved.selected:[]);setRef(saved.ref||'')})
 const started=useRef(false)
 useEffect(()=>{if(started.current||!startNote)return;started.current=true;const item=noteItem(startNote);setSelected(old=>old.some(x=>x.id===item.id)?old:[...old,item])},[startNote])
 const [seeding,setSeeding]=useState(!!project&&!hadDraft),[seedNotice,setSeedNotice]=useState('')
 const seeded=useRef(false)
 useEffect(()=>{
   if(!project||hadDraft||loading||seeded.current)return
   let live=true
   const entries=project.items.slice(0,100)
   Promise.allSettled(entries.map(async item=>item.kind==='passage'?{...await studyPassage(item.key),kind:'Scripture'}:sources.find(s=>s.id===item.kind+':'+item.key))).then(results=>{
     if(!live)return
     seeded.current=true
     const found=results.flatMap(r=>r.status==='fulfilled'&&r.value?[r.value]:[])
     setSelected(old=>[...new Map([...old,...found].map(item=>[item.id,item])).values()].slice(0,100))
     const missing=entries.length-found.length
     setSeedNotice([missing?missing+' linked item(s) could not be loaded. Review the packet and add available material manually.':'',project.items.length>100?'Only the first 100 eligible links were selected.':'' ].filter(Boolean).join(' '))
     setSeeding(false)
   })
   return()=>{live=false}
 },[project,hadDraft,loading,sources])
 function add(item){if(selected.length>=100){setError('Keep each packet to 100 items or fewer.');return}setSelected(old=>old.some(s=>s.id===item.id)?old:[...old,item])}
 async function addPassage(e){e.preventDefault();setWorking(true);setError('');try{add({...await studyPassage(ref),kind:'Scripture'});setRef('')}catch(e){setError(e.message)}finally{setWorking(false)}}
 function move(index,direction){setSelected(old=>{const next=[...old];[next[index],next[index+direction]]=[next[index+direction],next[index]];return next})}
 function print(){const popup=window.open('','_blank');if(!popup){setError('Allow a print window for BSD, or download the HTML packet instead.');return}popup.opener=null;popup.document.write(packetHtml(title,selected));popup.document.close();popup.focus();setTimeout(()=>popup.print(),300)}
 const visible=sources.filter(s=>(type==='all'||s.kind===type)&&`${s.title} ${s.body} ${s.citation}`.toLowerCase().includes(query.toLowerCase()))
 return <dialog ref={dialog} className="study-dialog packet-dialog" aria-labelledby="packet-title" onClose={onClose} onCancel={onClose}><header><h2 id="packet-title">Export as packet</h2><button type="button" className="btn btn-icon btn-ghost" aria-label="Close" onClick={()=>dialog.current?.close()}><X size={18} aria-hidden="true"/></button></header><p>Choose notes, sermon summaries and saved guides, quotations, and BSB passages. Preview and reorder them, then download or print. Your draft is recovered when you return in this browser tab. Note text is exported without editor formatting or images.</p>{project&&<p>Preselected from this project: available notes, quotations, sermons and Scripture. Other source types stay linked in the project.</p>}{seeding&&<p role="status">Preparing linked project material…</p>}{seedNotice&&<p role="alert">{seedNotice}</p>}{recovery.error&&<p role="alert">{recovery.error}</p>}{error&&<p role="alert">{error} <button onClick={()=>setRetry(n=>n+1)}>Reload sources</button></p>}<ol className="import-steps" aria-label="Build a packet"><li>1. Collect material</li><li>2. Arrange and review</li><li>3. Print or download</li></ol><div className="study-columns packet-columns"><section className="card study-form"><h3>Choose material</h3><label>Search your material<input className="input" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Title, passage, or topic…"/></label><label>Content<select className="input" value={type} onChange={e=>setType(e.target.value)}>{['all','Notes','Sermons','Quotations'].map(t=><option key={t} value={t}>{t==='all'?'All material':t}</option>)}</select></label>{loading?<p role="status">Loading your material…</p>:<div className="study-source-list">{visible.map(item=><div className="study-row" key={item.id}><div><strong>{item.title}</strong><small>{item.kind} · {item.citation}</small></div><button className="btn" disabled={seeding||selected.some(s=>s.id===item.id)} onClick={()=>add(item)}>{selected.some(s=>s.id===item.id)?'Added':'Add'}</button></div>)}{!visible.length&&<p>No matching material.</p>}</div>}<form className="study-form" onSubmit={addPassage}><label>Add Scripture<input className="input" required value={ref} onChange={e=>setRef(e.target.value)} placeholder="John 3:16-18"/></label><button className="btn" disabled={working||seeding}>{working?'Loading passage…':'Add BSB passage'}</button></form></section><section><div className="card study-form"><label>Packet title<input className="input" maxLength={200} value={title} onChange={e=>setTitle(e.target.value)}/></label><div className="study-actions"><button className="btn btn-primary" disabled={seeding||!selected.length||!title.trim()} onClick={print}>Print / Save as PDF</button><button className="btn" disabled={seeding||!selected.length||!title.trim()} onClick={()=>downloadStudyFile('bsd-study-packet.md',packetText(title,selected),'text/markdown;charset=utf-8')}>Download Markdown</button><button className="btn" disabled={seeding||!selected.length||!title.trim()} onClick={()=>downloadStudyFile('bsd-study-packet.html',packetHtml(title,selected),'text/html;charset=utf-8')}>Download HTML</button></div><button className="btn btn-secondary" disabled={seeding} onClick={()=>{if(confirm("Discard this packet draft? Downloaded copies stay unchanged.")){setSelected([]);setTitle(project?.title||"My study packet");setRef("");recovery.clear()}}}>Clear draft</button><small>Exports use plain text; inline formatting and images are not included.</small><p>{selected.length} items · Review the content below before exporting.</p></div><section className="card packet-preview" aria-label="Packet preview"><h2>{title}</h2>{!selected.length?<p>Add material to build your packet.</p>:selected.map((item,index)=><article key={item.id}><div className="study-actions"><button disabled={index===0} aria-label={`Move ${item.title} up`} onClick={()=>move(index,-1)}>↑</button><button disabled={index===selected.length-1} aria-label={`Move ${item.title} down`} onClick={()=>move(index,1)}>↓</button><button onClick={()=>setSelected(old=>old.filter(s=>s.id!==item.id))}>Remove</button></div><h3>{item.title}</h3><small>{item.citation}</small><p className="study-packet-text">{item.body||'No text saved for this item.'}</p></article>)}</section></section></div></dialog>
}
