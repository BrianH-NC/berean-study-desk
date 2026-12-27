import { supabase } from './supabase'
import { sessionStateForSave, sessionStateWithMeta } from './studySessionModel'

export async function listStudySessions(userId) {
  const rows=[]
  for(let offset=0;;offset+=500){
    const {data,error}=await supabase.from('study_sessions').select('*').eq('user_id',userId).order('updated_at',{ascending:false}).order('id').range(offset,offset+499)
    if(error)throw error
    rows.push(...data);if(data.length<500)return rows
  }
}
export async function getStudySession(userId,id){
  const {data,error}=await supabase.from('study_sessions').select('*').eq('user_id',userId).eq('id',id).single()
  if(error)throw error
  return data
}

// Retain the existing optimistic timestamp guard for every change, including
// metadata. Make consecutive updates distinct even within the same millisecond.
function nextTimestamp(row) {
  return new Date(Math.max(Date.now(), (Date.parse(row?.updated_at) || 0) + 1)).toISOString()
}
async function updateSession(userId,row,values){
  const {data,error}=await supabase.from('study_sessions').update({...values,updated_at:nextTimestamp(row)})
    .eq('id',row.id).eq('user_id',userId).eq('updated_at',row.updated_at).select('*').maybeSingle()
  if(error)throw error
  if(!data)throw new Error('This session changed elsewhere. Reopen it before saving; your notes are saved separately.')
  return data
}
export async function saveStudySession(userId,row,title,state){
  const values={title:title.trim().slice(0,200),state:sessionStateForSave(row,state)}
  if(row)return updateSession(userId,row,values)
  const {data,error}=await supabase.from('study_sessions').insert({...values,user_id:userId,updated_at:nextTimestamp(row)}).select('*').maybeSingle()
  if(error)throw error
  if(!data)throw new Error('Could not save this study session.')
  return data
}
export async function renameStudySession(userId,row,title){
  const name=title.trim().slice(0,200)
  if(!name)throw new Error('Enter a session name.')
  return updateSession(userId,row,{title:name,state:sessionStateWithMeta(row,{})})
}
export async function setStudySessionArchived(userId,row,archived){
  return updateSession(userId,row,{state:sessionStateWithMeta(row,{archivedAt:archived?new Date().toISOString():null})})
}
export async function markStudySessionOpened(userId,row){
  return updateSession(userId,row,{state:sessionStateWithMeta(row,{lastOpenedAt:new Date().toISOString()})})
}
export async function deleteStudySession(userId,row){
  // Accept the old id-based call without giving up the optimistic guard.
  if(typeof row==='string')row=await getStudySession(userId,row)
  const {data,error}=await supabase.from('study_sessions').delete().eq('user_id',userId).eq('id',row.id).eq('updated_at',row.updated_at).select('id')
  if(error)throw error
  if(!data?.length)throw new Error('This session changed elsewhere. Refresh before deleting it.')
}
