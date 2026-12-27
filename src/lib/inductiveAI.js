import {supabase} from './supabase'
export async function requestInductiveAI({sessionId,mode,stage,question,includeFindings}){
 const {data,error}=await supabase.functions.invoke('inductive-assist',{body:{sessionId,mode,stage,question,includeFindings}})
 if(error){
  let detail
  try{detail=(await error.context?.json?.())?.error}catch{/* original message below */}
  throw Error(detail||'AI assistance could not be reached. Confirm the new Edge Function is deployed and try again.')
 }
 if(!data||data.scope!=='saved-study-context-only'||typeof data.answer!=='string')throw Error(data?.error||'AI returned an unexpected response.')
 return data
}
