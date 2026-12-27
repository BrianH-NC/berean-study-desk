import { supabase } from './supabase'
import { createEntry } from './entries'
import { linkResources } from './researchProjects'

// Reuse an unmodified capture if it already exists. Never overwrite a note
// the reader has edited, and never reuse a deleted note.
export async function saveStudyCapture(userId,capture){
  const f=capture.fields
  const {data,error}=await supabase.from('entries').select('id,title,body,ref,note_type').eq('user_id',userId).eq('resource_url',f.resource_url).eq('title',f.title).is('deleted_at',null)
  if(error)throw Error(error.message)
  const existing=(data||[]).find(n=>n.body===f.body&&(n.ref||null)===(f.ref||null)&&n.note_type===f.note_type)
  return existing||await createEntry(userId,f)
}
export async function linkStudyCapture(userId,projectIds,capture,note){
  const resources=capture.kind==='passage'?capture.resources:[{kind:'note',resource_key:note.id}]
  // Add provenance on new associations; existing project citations remain intact.
  return linkResources(userId,projectIds,resources,{citation:('From: '+capture.source.title+' · '+capture.source.url).slice(0,2000)})
}
