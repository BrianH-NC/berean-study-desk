import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const model=readFileSync(new URL('../src/lib/studyCapture.js',import.meta.url),'utf8')
  .replace("import { supabase } from './supabase'","const supabase=globalThis.__studyCaptureClient")
  .replace("import { createEntry } from './entries'","const createEntry=globalThis.__studyCaptureCreate")
  .replace("import { linkResources } from './researchProjects'","const linkResources=globalThis.__studyCaptureLink")
const calls=[]
let rows=[],error=null
globalThis.__studyCaptureClient={from(table){
 assert.equal(table,'entries')
 const filters={}
 const query={select(){return query},eq(k,v){filters[k]=v;return query},is(k,v){filters[k]=v;return query},then(resolve){calls.push(filters);resolve({data:rows,error})}}
 return query
}}
globalThis.__studyCaptureCreate=async(user,fields)=>{calls.push({user,fields});return {id:'created',...fields}}
globalThis.__studyCaptureLink=async(user,projects,resources,options)=>{calls.push({user,projects,resources,options})}
const {saveStudyCapture,linkStudyCapture}=await import('data:text/javascript;base64,'+Buffer.from(model).toString('base64'))
const source={title:'Study',url:'https://example.org/studies/id#sources'}
const capture={kind:'footnote',source,fields:{title:'Footnote [1]',body:'Exact source',resource_url:source.url,note_type:'resource',ref:null}}
test('only owner-scoped live captures are looked up; unmodified notes are reused without overwrites',async()=>{
 calls.length=0;rows=[{id:'same',...capture.fields}]
 assert.equal((await saveStudyCapture('alice',capture)).id,'same')
 assert.deepEqual(calls,[{user_id:'alice',resource_url:source.url,title:'Footnote [1]',deleted_at:null}])
 rows=[{id:'edited',...capture.fields,body:'My personal edits'}]
 assert.equal((await saveStudyCapture('alice',capture)).id,'created')
 assert.deepEqual(calls.at(-1),{user:'alice',fields:capture.fields})
 error={message:'lookup failed'}
 try{await assert.rejects(saveStudyCapture('alice',capture),/lookup failed/)}finally{error=null}
})
test('project captures reuse note identity and link passage locators directly with provenance',async()=>{
 calls.length=0
 await linkStudyCapture('alice',['project'],capture,{id:'same'})
 await linkStudyCapture('alice',['project'],{kind:'passage',source,resources:[{kind:'passage',resource_key:'John 3:16'}]},null)
 assert.deepEqual(calls.map(c=>c.resources),[[{kind:'note',resource_key:'same'}],[{kind:'passage',resource_key:'John 3:16'}]])
 assert.ok(calls.every(c=>c.options.citation.includes(source.url)))
})
