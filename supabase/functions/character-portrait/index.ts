import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.115.0'
import {catalog} from './catalog.ts'
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS','Content-Type':'application/json'}
const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers})
const styles:Record<string,string>={classical:'Museum-quality classical oil-painted naturalism, muted warm umber backdrop, heritage palette',historical:'Detailed educational historical illustration, restrained natural colors, plain background',engraved:'Antique monochrome engraved book illustration, fine crosshatching, parchment background'}
const recent=new Map<string,number[]>()
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
 if(req.method!=='POST')return reply(405,{error:'POST required.'})
 const auth=req.headers.get('Authorization')||''
 if(!/^Bearer\s+\S+$/i.test(auth))return reply(401,{error:'Sign in to request a portrait.'})
 try{
  const client=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}})
  const {data:{user},error}=await client.auth.getUser(auth.replace(/^Bearer\s+/i,''))
  if(error||!user)return reply(401,{error:'Sign in again to generate a portrait.'})
  const raw=await req.text();if(raw.length>1000)return reply(413,{error:'Request too large.'})
  let body;try{body=JSON.parse(raw)}catch{return reply(400,{error:'Invalid request.'})}
  if(!body||typeof body!=='object'||Array.isArray(body))return reply(400,{error:'Invalid request.'})
  const id=typeof body.character==='string'?body.character:'',style=typeof body.style==='string'?body.style:''
  if(!Object.hasOwn(catalog,id)||!Object.hasOwn(styles,style))return reply(400,{error:'Select a supported character and portrait style.'})
  // Dedicated, intentionally configured server secret; never reuse an unrelated
  // API key. Curated portraits remain available when this secret is absent.
  const key=Deno.env.get('CHARACTER_PORTRAIT_API_KEY')
  if(!key)return reply(503,{error:'On-demand image generation is not configured. The curated portrait collection remains available. Configure CHARACTER_PORTRAIT_API_KEY in Supabase to enable it.'})
  const model=Deno.env.get('CHARACTER_PORTRAIT_MODEL')||'gpt-image-2.6-flare'
  // Warm-instance guard only; provider budget limits are recommended. It is not
  // a global quota. Every accepted request generates one medium-quality image.
  const now=Date.now(),times=(recent.get(user.id)||[]).filter(t=>now-t<3600000)
  if(times.length>=3||times.some(t=>now-t<90000))return reply(429,{error:'Please wait before requesting another portrait. The curated gallery is always available.'})
  recent.set(user.id,[...times,now]);if(recent.size>1000)for(const [k,v]of recent)if(v.every(t=>now-t>=3600000))recent.delete(k)
  const p=catalog[id]
  const prompt='Create a single centered square bust portrait for an original educational Bible study application. Figure: '+p.name+' ('+p.role+'; '+p.nation+'; historical setting '+p.periods.join(', ')+'). '+styles[style]+'. Historically informed ancient Near Eastern or Mediterranean cultural dress, dignified adult portrayal, no words, typography, lettering, frames or logos. Artistic interpretation only, no claim of an authentic or known likeness. Avoid modern or European medieval clothing. No violence. Full head and shoulders with generous margins.'
  const res=await fetch('https://api.openai.com/v1/images/generations',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model,prompt,n:1,size:'1024x1024',quality:'medium',output_format:'jpeg',output_compression:78}),signal:AbortSignal.timeout(90000)})
  if(!res.ok)return reply(502,{error:'The image provider could not complete the request. Check provider configuration and quota before retrying.'})
  const result=await res.json(),image=result.data?.[0]?.b64_json
  if(typeof image!=='string'||image.length>4000000||!image.startsWith('/9j/')||!/^[A-Za-z0-9+/]+={0,2}$/.test(image))return reply(502,{error:'The provider did not return a supported JPEG portrait.'})
  return reply(200,{image,character:id,style,model,scope:'artistic-interpretation'})
 }catch{return reply(500,{error:'Portrait service could not complete the request. No existing portrait was changed.'})}
})
