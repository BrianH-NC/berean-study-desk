import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {transformWithOxc} from 'vite'
test('editorial assistant authenticates, rejects invalid modes, bounds scope and sends only expressly selected context',async()=>{
 const base=fileURLToPath(new URL('..',import.meta.url)),tmp=mkdtempSync(join(base,'.publishing-ai-')),priorDeno=globalThis.Deno,priorFetch=globalThis.fetch;let handler;const calls=[]
 try{
  writeFileSync(join(tmp,'mock.mjs'),"export const createClient=()=>({auth:{getUser:async token=>token==='valid'?{data:{user:{id:'owner'}},error:null}:{data:{user:null},error:{message:'bad'}}}})")
  const src=readFileSync(join(base,'supabase/functions/publishing-assist/index.ts'),'utf8').replace("'https://esm.sh/@supabase/supabase-js@2.115.0'","'./mock.mjs'")
  writeFileSync(join(tmp,'fn.mjs'),(await transformWithOxc(src,'index.ts',{lang:'ts'})).code)
  globalThis.Deno={env:{get:()=> 'test'},serve:f=>{handler=f}}
  await import(pathToFileURL(join(tmp,'fn.mjs')).href)
  globalThis.fetch=async(url,init)=>{calls.push({url,body:JSON.parse(init.body)});return new Response(JSON.stringify({content:[{type:'text',text:'Review source claims.'}],stop_reason:'end_turn'}),{status:200})}
  const request=(body,token='valid')=>handler(new Request('https://example.test',{method:'POST',headers:token?{Authorization:'Bearer '+token}:{},body:JSON.stringify(body)}))
  assert.equal((await request({},'')).status,401);assert.equal((await request({},'bad')).status,401);assert.equal((await request({mode:'arbitrary'})).status,400)
  assert.equal((await request({mode:'editorial',title:'Title',excerpt:'x'.repeat(69000)})).status,413);assert.equal(calls.length,0)
  const ok=await request({mode:'citations',title:'Study',excerpt:'Read 1 Samuel 5',sourceList:'Selected citation',privateData:'MUST_NOT_SEND'})
  assert.equal(ok.status,200);assert.match((await ok.json()).answer,/Review source/);assert.doesNotMatch(JSON.stringify(calls[0]),/MUST_NOT_SEND/);assert.match(JSON.stringify(calls[0]),/Selected citation/)
  for(let i=0;i<3;i++)assert.equal((await request({mode:'scripture',title:'Study'})).status,200)
  assert.equal((await request({mode:'scripture',title:'Study'})).status,429);assert.equal(calls.length,4)
 }finally{globalThis.Deno=priorDeno;globalThis.fetch=priorFetch;rmSync(tmp,{recursive:true,force:true})}
})
