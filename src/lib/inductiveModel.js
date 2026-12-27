import {findStudyScripture,scripturePages,pageHeading,biblePageUrl} from './studyReferences.js'
import {TRANSLATION_IDS} from './preferences.js'

export const INDUCTIVE_PATH='/study-sessions/inductive'
export const INDUCTIVE_STAGES=[
 {id:'observation',title:'Observation',question:'What does the text say?',description:'Read closely before consulting interpretations. Distinguish what you see from what you infer.',prompts:[
  ['words','Repeated words and themes','Which words, phrases or patterns recur? Record where they occur.'],
  ['people','People, places and events','Who speaks or acts? To whom? When and where?'],
  ['structure','Literary structure','How do paragraphs, connecting words, contrasts, causes and effects fit together?'],
  ['commands','Commands, promises and key statements','What does the text explicitly command, promise, describe or emphasize?'],
  ['questions','Questions from the text','What is unclear? Which observations need further investigation?']
 ]},
 {id:'context',title:'Historical Context',question:'What was the original setting?',description:'Investigate author, audience, literary context and the historical world. Separate evidence from proposed reconstructions.',prompts:[
  ['audience','Author and audience','What do the text and credible sources establish about the author, recipients and occasion?'],
  ['setting','History, culture and geography','What circumstances, practices, places or events help illuminate the passage?'],
  ['genre','Literary setting','How does the genre and surrounding argument or narrative shape the reading?'],
  ['evidence','Archaeology and historical evidence','What is documented, probable, disputed or unknown? Cite your sources.']
 ]},
 {id:'interpretation',title:'Interpretation',question:'What does the text mean?',description:'Build a working interpretation from observations and context; consult language study and commentary as supporting evidence.',prompts:[
  ['language','Words and grammar','Which words, constructions or translation differences matter in this context?'],
  ['crossrefs','Cross-references','Which passages genuinely illuminate this one? Explain the relationship.'],
  ['alternatives','Interpretive options','What interpretations are proposed, and what evidence supports or challenges each?'],
  ['meaning','Working interpretation','State the main intent or meaning in your own words, with supporting verses.']
 ]},
 {id:'theology',title:'Theological Synthesis',question:'How does it fit the whole of Scripture?',description:'Read in the context of the canon. Use confessions as secondary witnesses and avoid claiming more than the text warrants.',prompts:[
  ['god','God, humanity and redemption','What does this passage teach about God, humanity, sin, grace or salvation?'],
  ['christ','Biblical and Christological connections','How does it relate to the biblical storyline and Christ, where warranted by Scripture?'],
  ['doctrine','Doctrinal and confessional connections','Which doctrines and confessional articles are relevant? Check their wording and grounds.'],
  ['synthesis','Theological conclusion','Summarize your conclusion with Scripture and acknowledge unresolved tensions.']
 ]},
 {id:'application',title:'Application',question:'How should I respond?',description:'Ground applications in your interpretation, not an isolated phrase. Distinguish biblical commands from personal decisions.',prompts:[
  ['response','Personal reflection','What truth should shape your beliefs, desires or actions?'],
  ['practice','Practical response','What concrete, faithful response could follow from the passage?'],
  ['prayer','Prayer','What thanksgiving, confession, petition or intercession follows from the text?'],
  ['teaching','Discipleship and teaching','Which questions or insights could be discussed with others?'],
  ['review','Follow-up and memorization','What needs more study or periodic review?']
 ]}
]
export const EVIDENCE_TYPES={scripture:'Explicit Scripture',observation:'Personal observation',historical:'Historical / archaeological evidence',language:'Word study / language',commentary:'Commentary / scholarship',confession:'Confession / doctrine',inference:'Working inference',question:'Open question',ai:'AI suggestion (unverified)',resource:'Saved resource'}
export const AI_MODES={guide:'Guide Me',challenge:'Challenge My Findings',research:'Research Assistance'}
export const STAGE_STATUSES={pending:'Not started',working:'In progress',complete:'Complete',skipped:'Skipped'}
export const MAX_EVIDENCE=200, MAX_QUESTIONS=100, MAX_TEXT=6000
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{}
const str=(x,max=MAX_TEXT)=>typeof x==='string'?x.slice(0,max):''
const pick=(x,keys,fallback)=>Object.hasOwn(keys,x)?x:fallback
export const newInductiveId=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)
export const stageById=id=>INDUCTIVE_STAGES.find(s=>s.id===id)||INDUCTIVE_STAGES[0]
export function parseInductiveAnchor(input){
 const text=String(input||'').trim()
 if(!text||text.length>300)throw Error('Enter a Scripture reference, e.g. 1 Peter 1:3–12.')
 const matches=findStudyScripture(text)
 if(!matches.length)throw Error('That Scripture reference could not be recognized.')
 let pos=0
 for(const m of matches){if(!/^[\s,;]*$/.test(text.slice(pos,m.index)))throw Error('Enter only valid Scripture references, separated by semicolons.');pos=m.index+m.length}
 if(!/^[\s,;]*$/.test(text.slice(pos)))throw Error('Check the chapter and verse range.')
 const pages=scripturePages(matches.flatMap(m=>m.segments))
 if(pages.length>12)throw Error('Choose up to 12 chapters for one guided study; use another session for a larger study.')
 return {reference:matches.map(m=>m.label||m.raw).join('; '),pages}
}
export function inductiveUrl({session,ref,project,study,section,character}={}){
 const p=new URLSearchParams()
 for(const [k,v] of Object.entries({session,ref,project,study,section,character}))if(v)p.set(k,String(v))
 return INDUCTIVE_PATH+(p.size?'?'+p:'')
}
export function safeEvidenceUrl(url){
 const s=str(url,1000).trim()
 if(/^\/(?!\/)[^\s]*$/.test(s)&&!s.includes('\\'))return s
 try{const u=new URL(s);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}
}
export function makeInductive(reference,translation='BSB',source=null){
 const anchor=parseInductiveAnchor(reference)
 return {version:1,anchor:anchor.reference,translation:TRANSLATION_IDS.includes(translation)?translation:'BSB',comparison:'',stage:'observation',page:0,stages:Object.fromEntries(INDUCTIVE_STAGES.map(s=>[s.id,{status:'pending',answers:{}}])),evidence:[],questions:[],source:source&&safeEvidenceUrl(source.url)?{title:str(source.title,200),url:safeEvidenceUrl(source.url)}:null}
}
export function normalizeInductive(raw){
 if(!raw||raw.version!==1)return null
 try{
 const base=makeInductive(raw.anchor,raw.translation,raw.source),pages=parseInductiveAnchor(base.anchor).pages
 const stages=Object.fromEntries(INDUCTIVE_STAGES.map(s=>{const r=obj(raw.stages?.[s.id]);return [s.id,{status:pick(r.status,STAGE_STATUSES,'pending'),answers:Object.fromEntries(s.prompts.map(([id])=>[id,str(r.answers?.[id])]).filter(([,v])=>v))}]}))
 return {...base,stage:stageById(raw.stage).id,page:Math.max(0,Math.min(pages.length-1,Number.isInteger(raw.page)?raw.page:0)),comparison:TRANSLATION_IDS.includes(raw.comparison)&&raw.comparison!==base.translation?raw.comparison:'',stages,
  evidence:(Array.isArray(raw.evidence)?raw.evidence:[]).slice(0,MAX_EVIDENCE).map(e=>({id:str(e?.id,100)||newInductiveId(),stage:stageById(e?.stage).id,type:pick(e?.type,EVIDENCE_TYPES,'resource'),title:str(e?.title,300),body:str(e?.body),ref:str(e?.ref,300),citation:str(e?.citation,1500),url:safeEvidenceUrl(e?.url)})).filter(e=>e.title||e.body),
  questions:(Array.isArray(raw.questions)?raw.questions:[]).slice(0,MAX_QUESTIONS).map(q=>({id:str(q?.id,100)||newInductiveId(),stage:stageById(q?.stage).id,title:str(q?.title,500),status:q?.status==='resolved'?'resolved':'open',conclusion:str(q?.conclusion),projectLinks:obj(q?.projectLinks)})).filter(q=>q.title)}
 }catch{return null}
}
export function changeAnswer(state,stage,prompt,value){
 const spec=stageById(stage)
 if(spec.id!==stage||!spec.prompts.some(([id])=>id===prompt))return state
 const old=state.stages[stage]
 return {...state,stages:{...state.stages,[stage]:{status:old.status==='pending'||old.status==='skipped'?'working':old.status,answers:{...old.answers,[prompt]:str(value)}}}}
}
export function stageStatus(state,stage,status){
 if(!Object.hasOwn(STAGE_STATUSES,status)||!state.stages[stage])return state
 return {...state,stages:{...state.stages,[stage]:{...state.stages[stage],status}}}
}
export function studyProgress(state){
 const statuses=INDUCTIVE_STAGES.map(s=>state?.stages?.[s.id]?.status||'pending')
 const complete=statuses.filter(s=>s==='complete').length,skipped=statuses.filter(s=>s==='skipped').length
 return {complete,skipped,total:INDUCTIVE_STAGES.length,finished:complete+skipped===INDUCTIVE_STAGES.length}
}
export function addEvidence(state,fields){
 const title=str(fields.title,300).trim(),body=str(fields.body).trim()
 if(!title&&!body)throw Error('Enter a title or a finding.')
 if(state.evidence.length>=MAX_EVIDENCE)throw Error('This study has reached its evidence limit. Export or use another session.')
 const e={id:newInductiveId(),stage:stageById(fields.stage||state.stage).id,type:pick(fields.type,EVIDENCE_TYPES,'resource'),title:title||'Finding',body,ref:str(fields.ref,300),citation:str(fields.citation,1500),url:safeEvidenceUrl(fields.url)}
 return {...state,evidence:[...state.evidence,e]}
}
export function addQuestion(state,title){
 title=str(title,500).trim()
 if(!title)throw Error('Enter your question.')
 if(state.questions.length>=MAX_QUESTIONS)throw Error('This study has reached its question limit.')
 return {...state,questions:[...state.questions,{id:newInductiveId(),stage:state.stage,title,status:'open',conclusion:'',projectLinks:{}}]}
}
export function selectedVerseReference(page,numbers){
 const nums=[...new Set(numbers)].sort((a,b)=>a-b).filter(n=>Number.isInteger(n)&&page.ranges.some(r=>n>=r.start&&n<=r.end))
 if(!nums.length)return pageHeading(page)
 const ranges=[]
 for(const n of nums){const last=ranges.at(-1);if(last&&last[1]===n-1)last[1]=n;else ranges.push([n,n])}
 return page.book+' '+page.chapter+':'+ranges.map(([a,b])=>a===b?a:a+'-'+b).join(', ')
}
export function evidenceRefUrl(ref){try{return biblePageUrl(parseInductiveAnchor(ref).pages[0])}catch{return ''}}
export function studyMarkdown(title,state,{blank=false,discussion=false}={}){
 const lines=['# '+title,'','Scripture: '+state.anchor,'Translation: '+state.translation,'',...(state.source?['Source: '+state.source.title+' — '+state.source.url,'']:[])]
 for(const s of INDUCTIVE_STAGES){
   lines.push('## '+s.title,'',s.question,'')
   for(const [id,label,prompt] of s.prompts){
    if(discussion&&!['questions','meaning','synthesis','response','practice','prayer','teaching'].includes(id))continue
    lines.push('### '+label,'',prompt,'',blank?'________________________________________':state.stages[s.id].answers[id]||'Not recorded.','')
   }
   if(!blank)lines.push('Status: '+STAGE_STATUSES[state.stages[s.id].status],'')
 }
 if(!blank){
  lines.push('## Evidence ledger','')
  state.evidence.forEach(e=>lines.push('### '+e.title,'',EVIDENCE_TYPES[e.type]+' · '+stageById(e.stage).title,'',e.body,'',...[e.ref,e.citation,e.url].filter(Boolean),''))
  lines.push('## Research questions','')
  state.questions.forEach(q=>lines.push('- '+q.title+' ('+q.status+')'+(q.conclusion?' — '+q.conclusion:'')))
 }
 return lines.join('\n')
}
export function inductiveCapture(row,state,origin,{evidence=null}={}){
 const url=new URL(inductiveUrl({session:row.id}),origin).href
 const title=evidence?evidence.title:row.title+' — Inductive Study'
 const body=evidence?[EVIDENCE_TYPES[evidence.type],evidence.body,evidence.ref,evidence.citation,evidence.url,'From '+row.title+' · '+url].filter(Boolean).join('\n\n'):studyMarkdown(row.title,state)
 return {kind:'inductive',label:title,source:{title:row.title+' — Inductive Study',url},noteReady:true,fields:{title:title.slice(0,300),body,ref:evidence?.ref||state.anchor,note_type:'bible_study',resource_title:row.title,resource_url:url,tags:['inductive-study']}}
}
export function inductiveSearchRows(rows,query,exact=false){
 const q=query.trim().toLowerCase()
 if(!q)return []
 return rows.filter(r=>!r.state?.sessionMeta?.archivedAt).flatMap(r=>{
  const s=normalizeInductive(r.state?.inductive);if(!s)return []
  const body=[s.anchor,...INDUCTIVE_STAGES.flatMap(st=>Object.values(s.stages[st.id].answers)),...s.evidence.flatMap(e=>[e.title,e.body,e.citation,e.ref]),...s.questions.flatMap(x=>[x.title,x.conclusion])].join('\n')
  const hay=(r.title+'\n'+body).toLowerCase()
  if(!(exact?hay.includes(q):q.split(/\s+/).every(t=>hay.includes(t))))return []
  // Surface matching context without dumping private drafts into an oversized preview.
  const at=Math.max(0,body.toLowerCase().indexOf(q)-90)
  return [{id:'inductive:'+r.id,type:'Inductive Studies',title:r.title,text:body.slice(at,at+750),source:s.anchor+' · '+studyProgress(s).complete+'/5 stages',date:r.updated_at,url:inductiveUrl({session:r.id})}]
 })
}
