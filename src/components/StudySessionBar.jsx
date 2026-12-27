import { linkResources } from '../lib/researchProjects'
import { UUID } from '../lib/researchProjectModel'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../App'
import { createEntry } from '../lib/entries'
import { topicRows } from '../lib/topics'
import { getStudySession, saveStudySession, markStudySessionOpened } from '../lib/studySessions'
import { isArchivedSession, sessionWorkspaceChanged } from '../lib/studySessionModel'
import '../screens/StudySessions.css'

export default function StudySessionBar({state,onRestore,onNote,onSermon,saveRef,onReady,switchRef}){
  const user=useAuth(),[params,setParams]=useSearchParams(),id=params.get('session')
  const [row,setRow]=useState(null),[title,setTitle]=useState(''),[notes,setNotes]=useState([]),[sermons,setSermons]=useState([]),[busy,setBusy]=useState(false),[loading,setLoading]=useState(!!id),[error,setError]=useState(''),[optionsError,setOptionsError]=useState(''),[activityError,setActivityError]=useState(''),[projectNotice,setProjectNotice]=useState(''),[retry,setRetry]=useState(0)
  const callbacks=useRef({onRestore,onReady})
  useEffect(()=>{callbacks.current={onRestore,onReady}},[onRestore,onReady])
  const ownSave=useRef(null)
  const initialState=useRef(state)
  useEffect(()=>{let active=true;Promise.all([topicRows('entries',user.id),topicRows('sermons',user.id)]).then(([n,s])=>{if(active){setNotes(n);setSermons(s);setOptionsError('')}}).catch(e=>{if(active)setOptionsError(e.message)});return()=>{active=false}},[user.id,retry])
  useEffect(()=>{
    if(id && id===ownSave.current){ownSave.current=null;return}
    ownSave.current=null
    let active=true;setError('');setActivityError('');setRow(null);setLoading(!!id);callbacks.current.onReady(!id)
    if(!id){setTitle('');return}
    async function open(){
      let next=await getStudySession(user.id,id)
      if(!active)return
      // Recent-use tracking must never prevent a session from opening.
      try { next=await markStudySessionOpened(user.id,next) }
      catch {
        if(!active)return
        setActivityError('Recent activity could not be recorded. Your session is still available.')
        // Refresh the optimistic token if another device updated the row.
        try { next=await getStudySession(user.id,id) } catch { /* Save still checks the original token. */ }
      }
      if(active){setRow(next);setTitle(next.title);callbacks.current.onRestore(next.state);setLoading(false);callbacks.current.onReady(true)}
    }
    open().catch(e=>{if(active){setError(`Could not open this study session: ${e.message}`);setLoading(false)}})
    return()=>{active=false}
  },[id,user.id,retry])
  const dirty=!!(row?(title!==row.title||sessionWorkspaceChanged(state,row.state)):!id&&(title.trim()||sessionWorkspaceChanged(state,initialState.current)))
  useEffect(()=>{const unload=e=>{if(dirty){e.preventDefault();e.returnValue=''}};window.addEventListener('beforeunload',unload);return()=>window.removeEventListener('beforeunload',unload)},[dirty])
  async function confirmSwitch(){
    if(busy||loading)return false
    if(dirty&&!confirm('Leave this study session? Unsaved session changes will be lost. Your study note is saved separately.'))return false
    try{await saveRef.current?.flush();return true}catch{setError('Save the current note before leaving this session.');return false}
  }
  useEffect(()=>{if(!switchRef)return;switchRef.current=confirmSwitch;return()=>{switchRef.current=null}})
  async function save(){setBusy(true);setError('');try{await saveRef.current?.flush();const next=await saveStudySession(user.id,row,title.trim()||`${state.book} ${state.chapter} study`,state);setRow(next);setTitle(next.title);if(id!==next.id)ownSave.current=next.id;const p=new URLSearchParams(params);p.set('session',next.id);p.delete('study');const project=p.get('project');if(UUID.test(project||'')){try{await linkResources(user.id,[project],[{kind:'session',resource_key:next.id}]);p.delete('project');setProjectNotice('Session saved and added to the research project.')}catch{setProjectNotice('Session saved. Its project link could not be saved; retry Save changes or use Add session to project.')}}else p.delete('project');setParams(p,{replace:true})}catch(e){setError(e.message)}finally{setBusy(false)}}
  async function close(){if(!(await confirmSwitch()))return;const p=new URLSearchParams(params);p.delete('session');p.delete('study');p.delete('project');setProjectNotice('');onNote('');onSermon(p.get('sermon')||'');setParams(p)}
  async function selectNote(noteId){try{await saveRef.current?.flush();onNote(noteId)}catch{setError('Save the current note before switching notes.')}}
  async function newNote(){setBusy(true);setError('');try{await saveRef.current?.flush();const next=await createEntry(user.id,{title:title.trim()||`${state.book} ${state.chapter} study`,body:'',ref:`${state.book} ${state.chapter}`,note_type:'bible_study',sermon_id:state.sermonId||null});setNotes(n=>[next,...n]);onNote(next.id)}catch(e){setError(e.message)}finally{setBusy(false)}}
  return <section className="card session-bar" aria-label="Study session"><header><h2>Study session</h2><button type="button" className="btn btn-ghost" disabled={busy} onClick={close}>Close session</button></header>{loading?<p role="status">Opening study session…</p>:<><div className="session-controls"><label>Session name<input className="input" maxLength={200} value={title} onChange={e=>setTitle(e.target.value)} placeholder={`${state.book} ${state.chapter} study`}/></label><label>Sermon<select className="input" value={state.sermonId||''} onChange={e=>onSermon(e.target.value)}><option value="">No sermon</option>{state.sermonId&&!sermons.some(s=>s.id===state.sermonId)&&<option value={state.sermonId}>Linked sermon (unavailable)</option>}{sermons.map(s=><option key={s.id} value={s.id}>{s.title||s.speaker||'Untitled sermon'}</option>)}</select></label><label>Study note<select className="input" value={state.noteId||''} onChange={e=>selectNote(e.target.value)}><option value="">Choose a note…</option>{state.noteId&&!notes.some(n=>n.id===state.noteId)&&<option value={state.noteId}>Linked note (unavailable)</option>}{notes.map(n=><option key={n.id} value={n.id}>{n.title||'Untitled note'}</option>)}</select></label><button className="btn btn-secondary" disabled={busy||!!(id&&!row)} onClick={newNote}>+ New note</button><button className="btn btn-primary" disabled={busy||!!(id&&!row)} onClick={save}>{busy?'Saving…':row?'Save changes':'Save session'}</button></div><small role="status">{row?(dirty?'Session changed. Save to keep the changes.':'Session saved to your account.'):'Save to reopen this passage, translations, sermon and note on any device.'} Notes save automatically.</small>{isArchivedSession(row)&&<p className="sessions-muted">This session is archived. Restore it from Study Sessions to show it on Today.</p>}</>}{projectNotice&&<p role="status">{projectNotice}</p>}{activityError&&<p className="sessions-muted" role="status">{activityError}</p>}{optionsError&&<p role="alert">Notes and sermons could not load. <button onClick={()=>setRetry(n=>n+1)}>Retry</button></p>}{error&&<p role="alert">{error} <button disabled={busy} onClick={()=>setRetry(n=>n+1)}>Reload session</button></p>}</section>
}
