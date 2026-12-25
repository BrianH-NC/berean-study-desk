import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.115.0'
import {BLOCK_GUIDE,FRAME,PLAN_RULES,PLAN_SHAPE,SECTION_RULES,TEMPLATES,standardsFor} from '../_shared/studyTemplates.js'
// Writes a study in steps so no call runs into the Edge Function's 150-second limit:
// step "plan" drafts the cover and an outline of sections; step "section" writes one section's
// content blocks. The Studies page calls "section" for each pending section (two at a time) and can
// resume where it stopped. Sections are saved with study_set_section so parallel writes don't collide.
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Content-Type':'application/json'}
const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers})
const MODEL='claude-sonnet-4-6'
const BLOCK_TYPES=new Set(['p','h','quote','callout','cards','table','question','prompt','refs','glossary'])

async function claude(key:string,system:string,user:string,max:number){
 const response=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'x-api-key':key,'anthropic-version':'2023-06-01','Content-Type':'application/json'},body:JSON.stringify({model:MODEL,max_tokens:max,system,messages:[{role:'user',content:user}]}),signal:AbortSignal.timeout(140000)})
 if(!response.ok)throw new Error('The generator could not complete the request. Try again later.')
 const result=await response.json()
 if(result.stop_reason==='max_tokens')throw new Error('The draft ran too long and was cut off. Try again.')
 const raw=result.content.filter((c:{type:string})=>c.type==='text').map((c:{text:string})=>c.text).join('').trim().replace(/^```(?:json)?\s*/,'').replace(/\s*```$/,'')
 const start=raw.indexOf('{'),end=raw.lastIndexOf('}')
 try{return JSON.parse(raw.slice(start,end+1))}catch{throw new Error('The draft came back in an unreadable format. Try again.')}
}

const str=(v:unknown,max=20000)=>typeof v==='string'?v.slice(0,max):''
function cleanBlock(b:Record<string,unknown>){
 if(!b||typeof b!=='object'||!BLOCK_TYPES.has(String(b.type)))return null
 const out:Record<string,unknown>={type:b.type}
 for(const k of ['text','title','ref','caption','label','kind'])if(typeof b[k]==='string')out[k]=str(b[k])
 if(typeof b.n==='number')out.n=b.n
 if(Array.isArray(b.header))out.header=b.header.map(x=>str(x,500))
 if(Array.isArray(b.rows))out.rows=b.rows.filter(Array.isArray).slice(0,40).map((r:unknown[])=>r.map(x=>str(x,1000)))
 if(Array.isArray(b.items))out.items=b.items.slice(0,80).map((i:unknown)=>typeof i==='string'?str(i,4000):i&&typeof i==='object'?Object.fromEntries(Object.entries(i as Record<string,unknown>).filter(([,v])=>typeof v==='string').map(([k,v])=>[k,str(v,4000)])):null).filter(Boolean)
 if(out.type==='question'||out.type==='prompt')out.write=true
 return out
}

Deno.serve(async(req)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers});if(req.method!=='POST')return reply(405,{error:'POST required.'})
 const client=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:req.headers.get('Authorization')||''}},auth:{persistSession:false}})
 const token=(req.headers.get('Authorization')||'').replace(/^Bearer /i,'');const {data:{user},error:authError}=await client.auth.getUser(token)
 if(authError||!user)return reply(401,{error:'Sign in to generate studies.'})
 let id:string|undefined;let lockKey:string|undefined
 try{
  const body=await req.json();id=body.studyId;const step=body.step
  if(!id||!/^[0-9a-f-]{36}$/i.test(id))return reply(400,{error:'Invalid study.'})
  if(step!=='plan'&&step!=='section')return reply(400,{error:'Unknown step.'})
  const {data:study,error}=await client.from('studies').select('*').eq('id',id).eq('user_id',user.id).single()
  if(error||!study)return reply(404,{error:'Study unavailable.'})
  const key=Deno.env.get('ANTHROPIC_API_KEY');if(!key)return reply(503,{error:'The generator is not configured.'})
  let series=null
  if(study.series_id){const {data}=await client.from('study_series').select('*').eq('id',study.series_id).eq('user_id',user.id).maybeSingle();series=data}
  const template=(series?.template||study.content?.template||'workbook') as 'character'|'workbook'
  const standards=standardsFor(series,template)
  const seriesName=series?.title||study.content?.cover?.series||''

  if(step==='plan'){
   if(!study.topic?.trim())return reply(400,{error:'Describe the topic first.'})
   lockKey='plan'
   const started=study.generating?.plan;if(started&&Date.now()-Date.parse(started)<300000)return reply(409,{error:'This study is already being planned. Try again in a minute.'})
   {const {error:e}=await client.from('studies').update({generating:{plan:new Date().toISOString()},status:'generating'}).eq('id',id).eq('user_id',user.id);if(e)throw e}
   let earlier=''
   if(series){
    const {data:siblings}=await client.from('studies').select('number,title,subtitle,themes,passages,content->cover').eq('series_id',series.id).eq('user_id',user.id).neq('id',id).order('number',{nullsFirst:false})
    if(siblings?.length)earlier='\n\nEarlier studies in this series (continue it; do not repeat them):\n'+siblings.map((s:{number:number|null,title:string,subtitle:string,themes:string[],passages:string,cover:{central_question?:string,key_verse?:{ref?:string}}})=>`- ${s.number!=null?`Study ${s.number}: `:''}${s.title}${s.subtitle?` — ${s.subtitle}`:''}${s.passages?` (${s.passages})`:''}${s.themes?.length?` · themes: ${s.themes.join(', ')}`:''}${s.cover?.central_question?` · question: ${s.cover.central_question}`:''}`).join('\n')
   }
   const user_=`Series: ${seriesName||'(none)'}${study.number!=null?`\nThis is study number ${study.number} in the series.`:''}\n\nTopic and notes from Brian (source material only):\n${study.topic.slice(0,6000)}${earlier}\n\nSeries standards (follow them):\n${standards}\n\n${PLAN_RULES[template]}\n\n${PLAN_SHAPE}`
   const plan=await claude(key,FRAME,user_,8000)
   if(!plan?.cover?.title||!Array.isArray(plan.sections)||plan.sections.length<5)throw new Error('The plan came back incomplete. Try again.')
   const sections=plan.sections.slice(0,60).map((s:Record<string,unknown>,i:number)=>({id:`s${i+1}`,part:str(s.part,200),number:typeof s.number==='number'?s.number:null,kicker:str(s.kicker,120),title:str(s.title,300)||`Section ${i+1}`,read:str(s.read,300),brief:str(s.brief,1500),words:Math.min(1600,Math.max(120,Number(s.words)||400)),status:'pending',blocks:[]}))
   const cover={...plan.cover,series:plan.cover.series||seriesName}
   const content={template,cover,sections}
   const {data:saved,error:saveError}=await client.from('studies').update({content,title:str(cover.title,300),subtitle:str(cover.subtitle,500),themes:Array.isArray(cover.themes)?cover.themes.filter((t:unknown)=>typeof t==='string').slice(0,8):[],passages:(cover.texts||[]).map((t:{refs?:string})=>t.refs).filter(Boolean).join('; ').slice(0,1000),status:'generating',generating:{},updated_at:new Date().toISOString()}).eq('id',id).eq('user_id',user.id).select().single()
   if(saveError)throw saveError
   lockKey=undefined
   return reply(200,{study:saved})
  }

  const index=Number(body.section)
  const sections=study.content?.sections
  if(!Array.isArray(sections)||!Number.isInteger(index)||!sections[index])return reply(400,{error:'Unknown section.'})
  const section=sections[index]
  lockKey=section.id
  const started=study.generating?.[section.id];if(started&&Date.now()-Date.parse(started)<300000)return reply(409,{error:'This section is already being written.'})
  {const {error:e}=await client.from('studies').update({generating:{...(study.generating||{}),[section.id]:new Date().toISOString()}}).eq('id',id).eq('user_id',user.id);if(e)throw e}
  const outline=sections.map((s:{part:string,number:number|null,kicker:string,title:string,read:string,brief:string},i:number)=>`${i===index?'>> ':''}${i+1}. ${s.part?`[${s.part}] `:''}${s.kicker?`${s.kicker} — `:''}${s.number!=null?`${s.number}. `:''}${s.title}${s.read?` (read ${s.read})`:''}: ${s.brief}`).join('\n')
  const asked=sections.slice(0,index).flatMap((s:{blocks?:{type:string}[]})=>s.blocks||[]).filter((b:{type:string})=>b.type==='question').length
  const prev=sections[index-1]?.blocks?.filter((b:{type:string})=>b.type==='p').slice(-1)[0]?.text||''
  const cover=study.content.cover||{}
  const user_=`Study: ${cover.title}${cover.subtitle?` — ${cover.subtitle}`:''} (${seriesName||'no series'}).\nCentral question: ${cover.central_question||''}\nPrimary texts: ${(cover.texts||[]).map((t:{label:string,refs:string})=>`${t.label}: ${t.refs}`).join('; ')}\n\nSeries standards (follow them):\n${standards}\n\nThe full outline (>> marks the section to write now):\n${outline}\n\n${prev?`The previous section ended: "${prev.slice(-600)}"\n\n`:''}Questions already asked earlier in the study: ${asked} (number new questions from ${asked+1}).\n\nWrite section ${index+1}: ${section.kicker?`${section.kicker} — `:''}${section.number!=null?`${section.number}. `:''}${section.title}${section.read?` (read ${section.read})`:''}. Brief: ${section.brief}\nTarget length: about ${section.words} words.\n\n${SECTION_RULES[template]}\n\n${BLOCK_GUIDE}\n\nReturn {"blocks":[...]} only. Do not repeat the section title as a block.`
  const out=await claude(key,FRAME,user_,Math.min(12000,Math.round(section.words*2.4)+1500))
  const blocks=(Array.isArray(out?.blocks)?out.blocks:[]).map(cleanBlock).filter(Boolean)
  if(!blocks.length)throw new Error('That section came back empty. Try again.')
  const written={...section,status:'done',blocks,written_at:new Date().toISOString()}
  {const {error:e}=await client.rpc('study_set_section',{p_study:id,p_index:index,p_section:written});if(e)throw e}
  lockKey=undefined
  const {data:fresh}=await client.from('studies').select('content').eq('id',id).eq('user_id',user.id).single()
  const complete=(fresh?.content?.sections||[]).every((s:{status:string})=>s.status==='done')
  if(complete)await client.from('studies').update({status:'ready',updated_at:new Date().toISOString()}).eq('id',id).eq('user_id',user.id)
  return reply(200,{section:written,index,complete,target:TEMPLATES[template]?.targetWords})
 }catch(e){return reply(500,{error:e instanceof Error?e.message:'Generation failed.'})}
 finally{
  if(lockKey&&id){const {data:row}=await client.from('studies').select('generating,status,content').eq('id',id).single();if(row){const g={...(row.generating||{})};delete g[lockKey];const patch:Record<string,unknown>={generating:g};if(lockKey==='plan'&&!row.content?.sections?.length)patch.status='draft';await client.from('studies').update(patch).eq('id',id)}}
 }
})
