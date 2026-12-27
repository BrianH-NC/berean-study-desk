import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {transformWithOxc} from 'vite'
test('inductive AI endpoint authenticates, checks session ownership, restricts context and distinguishes the three modes',async()=>{
 const base=fileURLToPath(new URL('..',import.meta.url)),tmp=mkdtempSync(join(base,'.inductive-ai-fixture-'))
 const priorDeno=globalThis.Deno,priorFetch=globalThis.fetch
 const uid='00000000-0000-4000-8000-000000000001',session='00000000-0000-4000-8000-000000000002'
 let handler,queries=[],provider=[]
 const row={title:'Fixture study',state:{inductive:{version:1,anchor:'1 Peter 1:3–12',stages:{observation:{answers:{words:'PRIVATE OBSERVATION'}},context:{answers:{setting:'PRIVATE CONTEXT'}}},evidence:[{stage:'observation',type:'observation',title:'Test finding',body:'PRIVATE EVIDENCE',citation:'reader observation'}]},noteId:'NEVER SHARE',other:'NEVER SHARE'}}
 try{
  writeFileSync(join(tmp,'mock.mjs'),`export const createClient=(...args)=>globalThis.__inductiveClient(...args)`)
  let source=readFileSync(join(base,'supabase/functions/inductive-assist/index.ts'),'utf8').replace("'https://esm.sh/@supabase/supabase-js@2.115.0'","'./mock.mjs'")
  writeFileSync(join(tmp,'function.mjs'),(await transformWithOxc(source,'index.ts',{lang:'ts'})).code)
  globalThis.Deno={env:{get:k=>k==='ANTHROPIC_API_KEY'?'fixture-secret':'fixture'},serve:fn=>{handler=fn}}
  globalThis.__inductiveClient=()=>({
   auth:{getUser:async token=>token==='valid'?{data:{user:{id:uid}},error:null}:{data:{user:null},error:{message:'bad token'}}},
   from:table=>{const args={table,where:[]};queries.push(args);const q={select(){return q},eq(k,v){args.where.push([k,v]);return q},async maybeSingle(){return {data:args.where.some(([k,v])=>k==='id'&&v===session)&&args.where.some(([k,v])=>k==='user_id'&&v===uid)?row:null,error:null}}};return q}
  })
  globalThis.fetch=async(url,init)=>{provider.push({url,body:JSON.parse(init.body)});return new Response(JSON.stringify({content:[{type:'text',text:'Fixture response'}],stop_reason:'end_turn'}),{status:200})}
  await import(pathToFileURL(join(tmp,'function.mjs')).href)
  const call=(body,token='valid')=>handler(new Request('https://fixture/inductive-assist',{method:'POST',headers:token?{Authorization:'Bearer '+token}:{},body:JSON.stringify(body)}))
  assert.equal((await call({sessionId:session,mode:'guide',stage:'observation'},'')).status,401)
  assert.equal((await call({sessionId:session,mode:'guide',stage:'observation'},'bad')).status,401)
  assert.equal((await call({sessionId:'00000000-0000-4000-8000-000000000003',mode:'guide',stage:'observation'})).status,404)
  assert.equal((await call({sessionId:session,mode:'research',stage:'context'})).status,400)
  assert.equal(provider.length,0)
  const guide=await call({sessionId:session,mode:'guide',stage:'observation',includeFindings:false})
  assert.equal(guide.status,200);assert.equal((await guide.json()).scope,'saved-study-context-only')
  let body=provider.at(-1).body
  assert.match(body.system,/Do not answer the questions/)
  assert.doesNotMatch(body.messages[0].content,/PRIVATE|NEVER SHARE/)
  const challenge=await call({sessionId:session,mode:'challenge',stage:'interpretation',includeFindings:true})
  assert.equal(challenge.status,200);body=provider.at(-1).body
  assert.match(body.messages[0].content,/PRIVATE OBSERVATION/)
  assert.doesNotMatch(body.messages[0].content,/NEVER SHARE/)
  assert.match(body.system,/unsupported assumptions/)
  const research=await call({sessionId:session,mode:'research',stage:'context',question:'Audience?',includeFindings:false})
  assert.equal(research.status,200);body=provider.at(-1).body
  assert.match(body.system,/Do not claim to have searched the web/)
  assert.match(body.messages[0].content,/Audience\?/)
  assert.ok(provider.every(x=>x.body.max_tokens===1100&&!x.body.tools))
  assert.ok(queries.every(q=>q.table==='study_sessions'&&q.where.some(([k,v])=>k==='user_id'&&v===uid)))
 }finally{if(priorDeno===undefined)delete globalThis.Deno;else globalThis.Deno=priorDeno;globalThis.fetch=priorFetch;delete globalThis.__inductiveClient;rmSync(tmp,{recursive:true,force:true})}
})
