import { useEffect,useMemo,useRef,useState } from 'react'
import { Link,useLocation } from 'react-router-dom'
import { FolderPlus,FolderOpen,X } from 'lucide-react'
import { useAuth } from '../App'
import { listProjects,linkedProjects,linkResources } from '../lib/researchProjects'
import { normalizeResource,projectUrl,resourceIdentity,projectRouteResource,RESOURCE_TYPES } from '../lib/researchProjectModel'
import '../screens/ResearchProjects.css'

export function ResearchDialog({title,children,onClose,busy=false}){
  const ref=useRef(null)
  useEffect(()=>{ref.current?.showModal()},[])
  return <dialog ref={ref} className="research-dialog" aria-label={title} onCancel={e=>{e.preventDefault();if(!busy)onClose()}}><header><h2>{title}</h2><button className="btn btn-icon btn-ghost" disabled={busy} onClick={onClose} aria-label="Close"><X size={20}/></button></header>{children}</dialog>
}

export function ProjectLinkButton({kind,resourceKey,label='Add to project',sourceLabel='',className='btn btn-secondary',onLinked}){
  const user=useAuth()
  const [open,setOpen]=useState(false),[notice,setNotice]=useState('')
  if(!user||!kind||!resourceKey)return null
  return <><button type="button" className={className} onClick={()=>{setNotice('');setOpen(true)}}><FolderPlus size={16} aria-hidden="true"/>{label}</button>{notice&&<span role="status" className="research-inline-notice">{notice}</span>}{open&&<LinkDialog userId={user.id} kind={kind} resourceKey={resourceKey} sourceLabel={sourceLabel} onClose={()=>setOpen(false)} onSaved={()=>{setOpen(false);setNotice('Added to research project.');onLinked?.()}}/>}</>
}

function LinkDialog({userId,kind,resourceKey,sourceLabel,onClose,onSaved}){
  const [projects,setProjects]=useState(null),[existing,setExisting]=useState([]),[selected,setSelected]=useState([]),[error,setError]=useState(''),[busy,setBusy]=useState(false),[filter,setFilter]=useState('')
  const normalized=useMemo(()=>{try{return {resources:normalizeResource(kind,resourceKey)}}catch(e){return {error:e.message}}},[kind,resourceKey])
  useEffect(()=>{
    let live=true
    if(normalized.error){setError(normalized.error);setProjects([]);return}
    Promise.all([listProjects(userId),linkedProjects(userId,normalized.resources)]).then(([p,l])=>{if(live){setProjects(p.filter(row=>!row.archived_at).sort((a,b)=>a.title.localeCompare(b.title)));setExisting(l)}}).catch(e=>{if(live){setError(e.message);setProjects([])}})
    return()=>{live=false}
  },[userId,normalized])
  const already=new Set((projects||[]).filter(p=>normalized.resources?.every(r=>existing.some(l=>l.project_id===p.id&&resourceIdentity(l.kind,l.resource_key)===resourceIdentity(r.kind,r.resource_key)))).map(p=>p.id))
  async function save(e){e.preventDefault();if(!selected.length||busy)return;setBusy(true);setError('');try{await linkResources(userId,selected,normalized.resources);onSaved()}catch(e){setError(e.message)}finally{setBusy(false)}}
  return <ResearchDialog title="Add to Research Project" onClose={onClose} busy={busy}><form className="research-form" onSubmit={save}><p className="research-muted">{sourceLabel|| (kind==='passage'?resourceKey:RESOURCE_TYPES[kind]?.label||'Saved resource')}{normalized.resources?.length>1?' · '+normalized.resources.length+' chapter/range links':''}</p>{error&&<p role="alert" className="research-error">{error}</p>}{projects===null?<p role="status">Loading your projects…</p>:projects.length?<><label>Find project<input className="input" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Search project titles…"/></label><div className="research-picker-list">{projects.filter(p=>p.title.toLowerCase().includes(filter.toLowerCase())).map(p=><label className="research-picker-row" key={p.id}><input type="checkbox" disabled={busy||already.has(p.id)} checked={already.has(p.id)||selected.includes(p.id)} onChange={e=>setSelected(s=>e.target.checked?[...s,p.id]:s.filter(id=>id!==p.id))}/><span><strong>{p.title}</strong><small>{already.has(p.id)?'Already linked':p.category||p.status}</small></span>{already.has(p.id)&&<Link to={projectUrl(p.id)} onClick={onClose}>Open</Link>}</label>)}</div>{existing.some(l=>l.research_projects?.archived_at)&&<p className="research-muted">Also linked to an archived project.</p>}</>:!error?<p>No projects yet. <Link to="/research-projects?new=1" onClick={onClose}>Create a research project</Link>, then add this resource.</p>:null}<div className="research-actions"><button className="btn btn-primary" disabled={busy||!selected.length||!!normalized.error}>{busy?'Adding…':'Add to selected projects'}</button><button className="btn btn-secondary" type="button" onClick={onClose} disabled={busy}>Cancel</button></div></form></ResearchDialog>
}

// Detail routes have stable resource IDs. Special routes (New, Import, Edit
// collections) are excluded by UUID validation. Bible verse selection passes
// explicit references from its own toolbar instead.
export function ProjectRouteActions(){
  const {pathname,search}=useLocation()
  const item=projectRouteResource(pathname,search)
  if(!item)return null
  return <div className="research-route-actions"><ProjectRouteLink key={item.kind+item.resourceKey} {...item}/></div>
}
function ProjectRouteLink(props){
  const user=useAuth(),[links,setLinks]=useState([])
  const reload=()=>linkedProjects(user.id,normalizeResource(props.kind,props.resourceKey)).then(setLinks).catch(()=>setLinks([]))
  useEffect(()=>{let active=true;const fetchLinks=()=>linkedProjects(user.id,normalizeResource(props.kind,props.resourceKey)).then(rows=>{if(active)setLinks(rows)}).catch(()=>{});fetchLinks();window.addEventListener('research-projects-changed',fetchLinks);return()=>{active=false;window.removeEventListener('research-projects-changed',fetchLinks)}},[user.id,props.kind,props.resourceKey])
  return <>{props.kind==='note'&&!window.location.pathname.endsWith('/advanced')?null:<ProjectLinkButton {...props} label={props.kind==='session'?'Add session to project':'Add to project'} onLinked={reload}/>} {links.map(l=>l.research_projects&&<Link className="research-project-chip" key={l.project_id} to={projectUrl(l.project_id)}><FolderOpen size={14}/>{l.research_projects.title}{l.research_projects.archived_at?' (archived)':''}</Link>)}</>
}
