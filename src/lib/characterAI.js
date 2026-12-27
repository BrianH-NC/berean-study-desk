import {supabase} from './supabase'
async function invoke(name,body){
 const {data,error}=await supabase.functions.invoke(name,{body})
 if(error){let detail;try{detail=(await error.context?.json?.())?.error}catch{}throw Error(detail||'The service is unavailable. Try again later.')}
 if(data?.error)throw Error(data.error)
 return data
}
export async function requestCharacterAI({character,mode,question,compare=[]}){
 const data=await invoke('character-assist',{character,mode,question,compare})
 if(!data||data.scope!=='curated-character-references-only'||typeof data.answer!=='string')throw Error('Unexpected AI response.')
 return data
}
export async function requestCharacterPortrait({character,style}){
 const data=await invoke('character-portrait',{character,style})
 if(!data||data.scope!=='artistic-interpretation'||typeof data.image!=='string'||!/^[A-Za-z0-9+/=]+$/.test(data.image)||data.image.length>4000000)throw Error('No usable portrait was returned.')
 return 'data:image/jpeg;base64,'+data.image
}
const dbName='bsd-character-portraits-v1'
function openDB(){return new Promise((resolve,reject)=>{if(!globalThis.indexedDB)return reject(Error('Portrait storage unavailable on this device.'));const r=indexedDB.open(dbName,1);r.onupgradeneeded=()=>r.result.createObjectStore('portraits');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function transact(userId,id,mode,value){
 const db=await openDB()
 return new Promise((resolve,reject)=>{const tx=db.transaction('portraits',mode),store=tx.objectStore('portraits'),key=userId+':'+id;const r=mode==='readonly'?store.get(key):value?store.put(value,key):store.delete(key);let result; r.onsuccess=()=>{result=r.result};tx.oncomplete=()=>{db.close();resolve(result)};tx.onerror=()=>{db.close();reject(tx.error||r.error)};tx.onabort=()=>{db.close();reject(tx.error||Error('Storage transaction aborted.'))}})
}
export const loadPortrait=(uid,id)=>transact(uid,id,'readonly').catch(()=>null)
export const savePortrait=(uid,id,image)=>transact(uid,id,'readwrite',image)
export const removePortrait=(uid,id)=>transact(uid,id,'readwrite',null)
