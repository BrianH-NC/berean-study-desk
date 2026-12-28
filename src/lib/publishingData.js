import {supabase} from './supabase'
import {deviceList,deviceGet,deviceCreate,deviceSave,deviceRevisions,deviceRevision,deviceSnapshot} from './publishingDevice'
import {validateManuscript,id} from './publishingModel'
const TABLE='publishing_manuscripts', REV='publishing_revisions',BUCKET='publishing-artifacts'
const checked=({data,error})=>{if(error)throw Error(error.message);return data}
const localKey=(uid,key)=>'bsd-publishing:'+uid+':'+key
const readLocal=(uid,key)=>{try{return JSON.parse(localStorage.getItem(localKey(uid,key))||'null')}catch{return null}}
const writeLocal=(uid,key,value)=>localStorage.setItem(localKey(uid,key),JSON.stringify(value))
export const getRecovery=(uid,key)=>readLocal(uid,'recovery:'+key)
export function saveRecovery(uid,key,doc,version){try{writeLocal(uid,'recovery:'+key,{doc,version,at:Date.now()});return true}catch{return false}}
export function clearRecovery(uid,key,version,doc){const current=getRecovery(uid,key);if(current?.version===version&&JSON.stringify(current.doc)===JSON.stringify(doc))localStorage.removeItem(localKey(uid,'recovery:'+key))}
const missing=e=>['PGRST205','42P01'].includes(e?.code)
const summary=r=>({id:r.id,version:r.version,updated_at:r.updated_at,title:r.document.title,series_id:r.document.seriesId,stage:r.document.status,archived:String(r.document.archived),kind:r.document.kind,number:r.document.number==null?null:String(r.document.number),_local:true})
export async function cloudAvailable(uid){const r=await supabase.from(TABLE).select('id').eq('user_id',uid).limit(1);if(missing(r.error))return false;checked(r);return true}
export async function listManuscripts(uid){
 const result=await supabase.from(TABLE).select('id,version,updated_at,title:document->>title,series_id:document->>seriesId,stage:document->>status,archived:document->>archived,kind:document->>kind,number:document->>number').eq('user_id',uid).order('updated_at',{ascending:false})
 const local=await deviceList(uid).catch(()=>[])
 return [...(missing(result.error)?[]:checked(result)||[]),...local.map(summary)]
}
export async function getManuscript(uid,key){const local=await deviceGet(uid,key).catch(()=>null);if(local)return local;const row=checked(await supabase.from(TABLE).select('*').eq('user_id',uid).eq('id',key).maybeSingle());if(!row)throw Error('Manuscript unavailable.');return row}
export async function createManuscript(uid,document){
 validateManuscript(document)
 const values={id:id(),user_id:uid,document}
 const r=await supabase.from(TABLE).insert(values).select('*').single()
 if(missing(r.error))return deviceCreate(uid,{...values,version:1,updated_at:new Date().toISOString()})
 return checked(r)
}
export async function saveManuscript(uid,row,document){
 validateManuscript(document)
 if(row._local)return deviceSave(uid,row,document)
 const next=checked(await supabase.from(TABLE).update({document,version:row.version+1,updated_at:new Date().toISOString()}).eq('user_id',uid).eq('id',row.id).eq('version',row.version).select('*').maybeSingle())
 if(!next)throw Error('This manuscript changed on another device. Your local recovery copy is kept. Download it or reload before editing further.')
 return next
}
export async function listRevisions(uid,key){const local=await deviceGet(uid,key).catch(()=>null);if(local)return deviceRevisions(uid,key);return checked(await supabase.from(REV).select('id,kind,label,created_at,artifact_path,version').eq('user_id',uid).eq('manuscript_id',key).order('created_at',{ascending:false}))||[]}
export async function getRevision(uid,key){const local=await deviceRevision(uid,key).catch(()=>null);if(local)return local;const row=checked(await supabase.from(REV).select('*').eq('user_id',uid).eq('id',key).maybeSingle());if(!row)throw Error('Revision unavailable.');return row}
export async function snapshot(uid,row,label,{kind='revision',artifact=null,document=row.document}={}){
 const rid=id(),path=artifact?uid+'/'+rid+'.zip':null
 if(artifact&&artifact.size>52428800)throw Error('Publication archive exceeds 50 MB. Download editions separately or reduce images.')
 const values={id:rid,user_id:uid,manuscript_id:row.id,version:row.version,kind,label:label.trim().slice(0,200)||'Revision',snapshot:validateManuscript(document),artifact_path:path}
 if(row._local){await deviceSnapshot(uid,{...values,created_at:new Date().toISOString(),artifact,_local:true});return values}
 if(artifact)checked(await supabase.storage.from(BUCKET).upload(path,artifact,{contentType:'application/zip',upsert:false}))
 try{return checked(await supabase.from(REV).insert(values).select('id,kind,label,version,created_at,artifact_path').single())}catch(e){if(path)await supabase.storage.from(BUCKET).remove([path]);throw e}
}
export async function downloadPublication(uid,revision){if(!revision.artifact_path?.startsWith(uid+'/'))throw Error('Archive unavailable.');if(revision._local){const local=await deviceRevision(uid,revision.id);if(!local?.artifact)throw Error('Device archive unavailable.');return local.artifact}return checked(await supabase.storage.from(BUCKET).download(revision.artifact_path))}
export async function requestEditorial(body){const {data,error}=await supabase.functions.invoke('publishing-assist',{body});if(error){let detail;try{detail=(await error.context?.json?.())?.error}catch{}throw Error(detail||'Editorial assistant unavailable.')}if(typeof data?.answer!=='string')throw Error(data?.error||'No readable response.');return data}
