import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {transformWithOxc} from 'vite'
import {CHARACTERS} from '../src/data/characters/catalog.js'
test('new character assistant and portrait endpoints authenticate, validate inputs, bound provider calls and use curated context',async()=>{
 const base=fileURLToPath(new URL('..',import.meta.url)),tmp=mkdtempSync(join(base,'.character-ai-fixture-')),priorDeno=globalThis.Deno,priorFetch=globalThis.fetch
 const calls=[],handlers={},keys=new Map([['ANTHROPIC_API_KEY','mock'],['CHARACTER_PORTRAIT_API_KEY','mock']])
 try{
  writeFileSync(join(tmp,'mock.mjs'),"export const createClient=()=>({auth:{getUser:async token=>token==='valid'?{data:{user:{id:'owner'}},error:null}:{data:{user:null},error:{message:'bad'}}}})")
  for(const name of ['character-assist','character-portrait']){
   const dir=join(base,'supabase/functions',name)
   const catalog=readFileSync(join(dir,'catalog.ts'),'utf8')
   writeFileSync(join(tmp,name+'-catalog.mjs'),(await transformWithOxc(catalog,'catalog.ts',{lang:'ts'})).code)
   const data=await import(pathToFileURL(join(tmp,name+'-catalog.mjs')).href)
   assert.equal(Object.keys(data.catalog).length,name==='character-assist'?CHARACTERS.length:CHARACTERS.length-1)
   const source=readFileSync(join(dir,'index.ts'),'utf8').replace("'https://esm.sh/@supabase/supabase-js@2.115.0'","'./mock.mjs'").replace("'./catalog.ts'","'./"+name+"-catalog.mjs'")
   writeFileSync(join(tmp,name+'.mjs'),(await transformWithOxc(source,'index.ts',{lang:'ts'})).code)
   globalThis.Deno={env:{get:k=>keys.get(k)||'fixture'},serve:f=>{handlers[name]=f}}
   await import(pathToFileURL(join(tmp,name+'.mjs')).href)
  }
  globalThis.fetch=async(url,init)=>{calls.push({url,body:JSON.parse(init.body)});return new Response(JSON.stringify(url.includes('anthropic')?{content:[{type:'text',text:'Verify these passages.'}],stop_reason:'end_turn'}:{data:[{b64_json:'/9j/AAAA'}]}),{status:200})}
  const req=(name,body,token='valid')=>handlers[name](new Request('https://example.test',{method:'POST',headers:token?{Authorization:'Bearer '+token}:{},body:JSON.stringify(body)}))
  for(const name of Object.keys(handlers)){assert.equal((await req(name,{},'')).status,401);assert.equal((await req(name,{},'bad')).status,401)}
  assert.equal((await req('character-assist',{character:'fabricated',mode:'guide'})).status,400)
  assert.equal((await req('character-assist',{character:'judah-manasseh',mode:'research'})).status,400)
  assert.equal((await req('character-assist',{character:'judah-manasseh',mode:'compare',compare:['judah-manasseh']})).status,400)
  assert.equal(calls.length,0)
  const research=await req('character-assist',{character:'judah-manasseh',mode:'research',question:'Compare the records',private:'MUST_NOT_SEND',characterData:'MUST_NOT_SEND'})
  assert.equal(research.status,200);assert.equal((await research.json()).scope,'curated-character-references-only')
  assert.match(calls[0].body.messages[0].content,/2 Chronicles 33/)
  assert.doesNotMatch(JSON.stringify(calls[0].body),/MUST_NOT_SEND/)
  assert.equal((await req('character-assist',{character:'judah-manasseh',mode:'guide'})).status,200)
  assert.equal((await req('character-assist',{character:'judah-manasseh',mode:'compare',compare:['judah-hezekiah']})).status,200)
  assert.match(JSON.stringify(calls[2].body),/Hezekiah/)
  assert.equal((await req('character-portrait',{character:'jesus',style:'classical'})).status,400)
  assert.equal((await req('character-portrait',{character:'judah-manasseh',style:'arbitrary'})).status,400)
  assert.equal(calls.length,3)
  // The dedicated secret must be configured before calling the image provider.
  globalThis.Deno.env.get=k=>k==='CHARACTER_PORTRAIT_API_KEY'?undefined:keys.get(k)||'fixture'
  assert.equal((await req('character-portrait',{character:'judah-manasseh',style:'classical'})).status,503)
  assert.equal(calls.length,3)
  globalThis.Deno.env.get=k=>keys.get(k)||'fixture'
  const image=await req('character-portrait',{character:'judah-manasseh',style:'classical',prompt:'MUST_NOT_SEND'})
  assert.equal(image.status,200);assert.equal((await image.json()).scope,'artistic-interpretation')
  assert.equal(calls[3].body.n,1);assert.equal(calls[3].body.quality,'medium')
  assert.match(calls[3].body.prompt,/Manasseh/);assert.doesNotMatch(calls[3].body.prompt,/MUST_NOT_SEND/)
  assert.equal((await req('character-portrait',{character:'judah-manasseh',style:'classical'})).status,429)
 }finally{globalThis.Deno=priorDeno;globalThis.fetch=priorFetch;rmSync(tmp,{recursive:true,force:true})}
})
