import { useRef,useState } from 'react'
import { BookmarkPlus,FolderPlus,Check } from 'lucide-react'
import { saveStudyCapture,linkStudyCapture } from '../lib/studyCapture'
import { listProjects } from '../lib/researchProjects'

export default function StudyCaptureActions({userId,capture}){
  const [note,setNote]=useState(null),[projects,setProjects]=useState(null),[picking,setPicking]=useState(false)
  const [selected,setSelected]=useState([]),[linked,setLinked]=useState([]),[busy,setBusy]=useState(''),[error,setError]=useState('')
  const lock=useRef(false)
  if(!userId||!capture)return null
  async function run(kind,action){
    if(lock.current)return
    lock.current=true;setBusy(kind);setError('')
    try{await action()}catch(e){setError(e.message||'Could not save. Please try again.')}finally{lock.current=false;setBusy('')}
  }
  async function ensureNote(){
    if(note)return note
    const saved=await saveStudyCapture(userId,capture)
    setNote(saved);return saved
  }
  function pick(){
    if(picking){setPicking(false);return}
    setPicking(true)
    if(projects===null)run('projects',async()=>setProjects((await listProjects(userId)).filter(p=>!p.archived_at).sort((a,b)=>a.title.localeCompare(b.title))))
  }
  function add(){
    run('link',async()=>{
      const saved=capture.kind!=='passage'?await ensureNote():null
      try{await linkStudyCapture(userId,selected,capture,saved)}
      catch(e){if(saved)throw Error('The source note is saved. Could not link it to the project: '+e.message);throw e}
      setLinked(old=>[...new Set([...old,...selected])]);setSelected([]);setPicking(false)
    })
  }
  return <div className="sd-reference-capture">
    {capture.kind==='passage'&&capture.projectLabel!==capture.label&&<div className="sd-capture-help">Notes: displayed passage · Research: all cited passages</div>}
    <div className="sd-capture-buttons">
      <button type="button" className="btn btn-secondary" disabled={!!busy||!capture.noteReady||!!note} onClick={()=>run('note',ensureNote)}>{note?<Check size={16}/>:<BookmarkPlus size={16}/>} {note?'Saved to Notes':busy==='note'?'Saving…':'Save to Notes'}</button>
      <button type="button" className="btn btn-secondary" disabled={!!busy} aria-expanded={picking} onClick={pick}><FolderPlus size={16}/>Add to Research Project</button>
    </div>
    {note&&<div className="sd-capture-status" role="status">Saved to Notes. <a href={'/notebook/'+encodeURIComponent(note.id)} target="_blank" rel="noopener noreferrer">Open note (new tab)</a></div>}
    {linked.length>0&&<div className="sd-capture-status" role="status">Added to {linked.length===1?'Research Project':linked.length+' Research Projects'}.</div>}
    {picking&&<div className="sd-capture-picker">
      <div className="sd-capture-help">{capture.kind!=='passage'?'Save this source note and link it to:':'Add '+capture.projectLabel+' to:'}</div>
      {busy==='projects'?<div role="status">Loading projects…</div>:projects===null?<button type="button" className="btn btn-ghost" onClick={()=>{setPicking(false);setError('')}}>Close and retry</button>:projects.length===0?<div>No active Research Projects. <a href="/research-projects" target="_blank" rel="noopener noreferrer">Open Research Projects (new tab)</a></div>:<>
        <div className="sd-capture-projects">{projects.map(p=><button key={p.id} type="button" className="btn btn-ghost sd-capture-project" aria-pressed={selected.includes(p.id)||linked.includes(p.id)} disabled={!!busy||linked.includes(p.id)} onClick={()=>setSelected(old=>old.includes(p.id)?old.filter(id=>id!==p.id):[...old,p.id])}><span className="sd-capture-check" aria-hidden="true">{(selected.includes(p.id)||linked.includes(p.id))&&<Check size={13}/>}</span><span>{p.title}{linked.includes(p.id)?' (added)':''}</span></button>)}</div>
        <div className="sd-capture-buttons"><button type="button" className="btn btn-primary" disabled={!!busy||!selected.length} onClick={add}>{busy==='link'?'Saving…':'Add selected'}</button><button type="button" className="btn btn-ghost" disabled={!!busy} onClick={()=>setPicking(false)}>Cancel</button></div>
      </>}
    </div>}
    {error&&<div className="sd-capture-error" role="alert">{error}</div>}
  </div>
}
