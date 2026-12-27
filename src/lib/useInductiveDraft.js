import {useEffect,useRef,useState} from 'react'
import {saveStudySession} from './studySessions'
import {sameSessionState} from './studySessionModel'
import {normalizeInductive} from './inductiveModel'
export const recoveryKey=(userId,id)=>'bsd-inductive-draft-v1:'+userId+':'+id
export function readInductiveRecovery(userId,row,storage=globalThis.localStorage){
 try{
  const r=JSON.parse(storage?.getItem(recoveryKey(userId,row.id))||'null'),state=normalizeInductive(r?.state)
  return state&&!sameSessionState(state,normalizeInductive(row.state?.inductive))?{state,changedAt:r.changedAt,base:r.base,conflict:r.base!==row.updated_at}:null
 }catch{return null}
}
// All writes go through the existing owner-scoped optimistic session service.
// One writer at a time, and newer edits are never cleared by an older response.
export function useInductiveDraft(userId,initialRow,initialState){
 const [row,setRow]=useState(initialRow),[state,setState]=useState(initialState),[status,setStatus]=useState('Saved to your account'),[error,setError]=useState(''),[recovery,setRecovery]=useState(()=>readInductiveRecovery(userId,initialRow))
 const current=useRef(initialState),saved=useRef(initialState),rowRef=useRef(initialRow),pending=useRef(null),timer=useRef(null),active=useRef(true),dirty=useRef(false),blocked=useRef(false)
 const key=recoveryKey(userId,initialRow.id)
 function backup(){
  try{localStorage.setItem(key,JSON.stringify({base:rowRef.current.updated_at,state:current.current,changedAt:new Date().toISOString()}));return true}catch{return false}
 }
 function clear(){try{localStorage.removeItem(key)}catch{/* account save is still valid */}}
 async function flush(){
  clearTimeout(timer.current)
  if(pending.current)return pending.current
  if(recovery)throw Error('Resolve the recovered draft before saving.')
  if(!dirty.current)return rowRef.current
  blocked.current=false
  const task=(async()=>{
   if(active.current){setStatus('Saving…');setError('')}
   try{
    while(dirty.current){
     const snapshot=current.current
     const next=await saveStudySession(userId,rowRef.current,rowRef.current.title,{inductive:snapshot})
     rowRef.current=next;saved.current=snapshot
     dirty.current=!sameSessionState(current.current,snapshot)
     if(dirty.current)backup();else clear()
     if(active.current)setRow(next)
    }
    if(active.current)setStatus('Saved to your account')
    return rowRef.current
   }catch(e){
    blocked.current=true;backup()
    if(active.current){setError(e.message||'Could not save your study.');setStatus('Unsaved — recovery draft kept on this device if storage is available')}
    throw e
   }
  })()
  pending.current=task
  try{return await task}finally{pending.current=null}
 }
 function change(updater){
  if(recovery)throw Error('Resolve recovered draft first.')
  const next=typeof updater==='function'?updater(current.current):updater
  if(!next||sameSessionState(next,current.current))return
  current.current=next;setState(next);dirty.current=!sameSessionState(next,saved.current)
  if(dirty.current){
   const stored=backup();setStatus(stored?'Unsaved — saving shortly':'Unsaved — browser storage unavailable')
   clearTimeout(timer.current)
   if(!blocked.current)timer.current=setTimeout(()=>void flush().catch(()=>{}),700)
  }else if(!pending.current){clear();setStatus('Saved to your account')}
 }
 function recover(discard=false){
  if(!recovery)return
  if(!discard&&recovery.conflict)throw Error('This study changed on another device. Download the recovery draft before discarding it; it will not overwrite the newer study.')
  const next=recovery.state;setRecovery(null)
  if(discard){clear();return}
  current.current=next;setState(next);dirty.current=true;backup();setStatus('Recovered draft — select Save now')
 }
 useEffect(()=>{
  active.current=true
  const unload=e=>{if(dirty.current){backup();e.preventDefault();e.returnValue=''}}
  window.addEventListener('beforeunload',unload)
  return()=>{active.current=false;clearTimeout(timer.current);window.removeEventListener('beforeunload',unload);if(dirty.current)backup()}
 },[])
 return {row,state,status,error,recovery,change,flush,recover}
}
