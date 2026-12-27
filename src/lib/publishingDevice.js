// Device-only preview storage, scoped to the signed-in account. The cloud
// database is preferred when provisioned. Device records remain selectable,
// even after cloud setup; export a JSON recovery copy before clearing storage.
const DB='bsd-publishing-device-v1'
const open=()=>new Promise((resolve,reject)=>{if(!globalThis.indexedDB)return reject(Error('Private device storage is unavailable.'));const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{r.result.createObjectStore('records',{keyPath:'key'});r.result.createObjectStore('revisions',{keyPath:'key'})};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
const key=(uid,id)=>uid+':'+id
async function transact(store,mode,fn){const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction(store,mode),os=tx.objectStore(store);let value,error;try{fn(os,v=>{value=v},e=>{error=e;tx.abort()})}catch(e){error=e;tx.abort()}tx.oncomplete=()=>{db.close();resolve(value)};tx.onerror=()=>{db.close();reject(error||tx.error||Error('Device storage failed.'))};tx.onabort=()=>{db.close();reject(error||tx.error||Error('Device storage update aborted.'))}})}
const list=(store,uid)=>transact(store,'readonly',(os,set)=>{const r=os.getAll(IDBKeyRange.bound(uid+':',uid+':\uffff'));r.onsuccess=()=>set(r.result)})
const get=(store,uid,id)=>transact(store,'readonly',(os,set)=>{const r=os.get(key(uid,id));r.onsuccess=()=>set(r.result||null)})
const put=(store,uid,row)=>transact(store,'readwrite',(os,set)=>{os.add({...row,key:key(uid,row.id)});set(row)})
export const deviceList=uid=>list('records',uid)
export const deviceGet=(uid,id)=>get('records',uid,id)
export const deviceCreate=(uid,row)=>put('records',uid,{...row,_local:true})
export const deviceSave=(uid,row,document)=>transact('records','readwrite',(os,set,fail)=>{const r=os.get(key(uid,row.id));r.onsuccess=()=>{const current=r.result;if(!current||current.version!==row.version)return fail(Error('This device manuscript changed in another tab. Download your recovery copy before reopening.'));const next={...current,document,version:row.version+1,updated_at:new Date().toISOString()};os.put(next);set(next)}})
export const deviceRevisions=async(uid,id)=>(await list('revisions',uid)).filter(r=>r.manuscript_id===id).sort((a,b)=>b.created_at.localeCompare(a.created_at)).map(({snapshot,artifact,...r})=>r)
export const deviceRevision=(uid,id)=>get('revisions',uid,id)
export const deviceSnapshot=(uid,row)=>put('revisions',uid,row)
