// Publishing manuscripts are isolated copies, never the live Studies rows or answers.
import {wordCount,fileSlug} from './studyModel.js'
import {studyFootnotes,studyInlineTokens} from './studyReferences.js'
export const STAGES={planned:'Planned',researching:'Researching',drafting:'Drafting',review:'Editorial review',ready:'Ready to publish',published:'Published'}
export const CHECKLIST={scripture:'Scripture and interpretation checked',sources:'Citations and source claims verified',theology:'Theological review complete',editing:'Manuscript proofread',rights:'Artwork and quotation permissions checked',layout:'Final editions reviewed'}
export const MODES={outline:'Outline development',research:'Research assistance',scripture:'Scripture review',theology:'Theological review',editorial:'Editorial review',citations:'Citation review',consistency:'Series consistency'}
export const TRIMS={'5.5x8.5':[396,612],'6x9':[432,648],'8.5x11':[612,792]}
export const TYPES={p:'Paragraph',h:'Heading',quote:'Quotation',callout:'Callout',table:'Table',figure:'Illustration',question:'Study question',prompt:'Writing prompt',refs:'References',glossary:'Glossary',cards:'Cards',ref:'Reference'}
export const clone=x=>JSON.parse(JSON.stringify(x))
export const id=()=>globalThis.crypto.randomUUID()
export const blankSection=(title='Introduction')=>({id:id(),title,part:'',read:'',brief:'',status:'done',blocks:[{type:'p',text:''}]})
export const blankBlock=type=>type==='table'?{type,title:'',header:['Column 1','Column 2'],rows:[['','']],caption:''}:type==='refs'?{type,items:['']}:type==='glossary'?{type,items:[{term:'',def:''}]}:type==='cards'?{type,title:'',items:[{label:'',text:''}],caption:''}:type==='figure'?{type,alt:'',caption:''}:{type,text:'',...(type==='quote'?{ref:''}:type==='callout'?{title:''}:{})}
export const freshSettings=()=>({trim:'6x9',fontSize:11,palette:'heritage',margin:0.65,author:'',copyright:'',dedication:'',foreword:'',includeIndex:true})
export function newManuscript({title,series=null,number=null,study=null,kind='study'}){
 const source=study?clone(study.content||{}):{}
 const sections=Array.isArray(source.sections)&&source.sections.length?source.sections.map(s=>({...s,id:id(),blocks:Array.isArray(s.blocks)?s.blocks:[]})):[blankSection()]
 return {title:String(title||study?.title||'Untitled manuscript').slice(0,300),subtitle:study?.subtitle||'',seriesId:series?.id||study?.series_id||'',seriesTitle:series?.title||source.cover?.series||'',number:number??study?.number??null,kind,sourceStudyIds:study?[study.id]:[],passages:study?.passages||'',themes:study?.themes||[],standards:series?.standards||'',status:study?.status==='ready'?'review':'planned',checklist:{},content:{...source,template:source.template||series?.template||'character',cover:{...source.cover,series:series?.title||source.cover?.series||''},sections},sources:[],settings:freshSettings(),archived:false}
}
export function studyForExport(d){
 return {title:d.title,subtitle:d.subtitle,number:d.number,passages:d.passages,themes:d.themes,content:{...d.content,cover:{...d.content.cover,series:d.seriesTitle,title:d.title,subtitle:d.subtitle},sections:d.content.sections.map((s,i)=>({...s,number:s.number??(i+1),status:'done'}))}}
}
export function compileManuscripts(title,selected,series=null){
 const next=newManuscript({title,series,kind:'book'})
 next.status='drafting';next.sourceStudyIds=[...new Set(selected.flatMap(d=>d.sourceStudyIds||[]))]
 // Assign global citation numbers to each source manuscript's local footnotes
 // and bracketed citations; originals remain unchanged, including unnumbered sources.
 let sequence=0
 next.content.sections=selected.flatMap(d=>{
  const mapping=new Map()
  const assign=n=>{if(!mapping.has(n)){if(++sequence>9999)throw Error('This compilation exceeds 9,999 numbered citations. Split it into volumes.');mapping.set(n,sequence)}return mapping.get(n)}
  for(const n of studyFootnotes(d.content).keys())assign(n)
  const text=value=>typeof value==='string'?studyInlineTokens(value).map(t=>t.kind==='citation'?'['+t.numbers.map(assign).join(', ')+']':t.raw).join(''):value
  const definition=value=>{if(typeof value!=='string')return value;const match=value.match(/^(\s*(?:\*{1,2})?)(\d{1,4})([.)])(?=\s)/);return text(value).replace(match? /^(\s*(?:\*{1,2})?)\d{1,4}([.)])(?=\s)/ : /$^/,match?(_,prefix,mark)=>prefix+assign(Number(match[2]))+mark:'')}
  const rewrite=b=>{const out=clone(b);for(const key of ['title','text','ref','caption','alt'])if(typeof out[key]==='string')out[key]=b.type==='ref'&&key==='text'?definition(out[key]):text(out[key])
   if(Array.isArray(out.header))out.header=out.header.map(text)
   if(Array.isArray(out.rows))out.rows=out.rows.map(row=>row.map(text))
   if(Array.isArray(out.items))out.items=out.items.map(x=>typeof x==='string'?(b.type==='refs'?definition(x):text(x)):Object.fromEntries(Object.entries(x).map(([k,v])=>[k,typeof v==='string'?text(v):v])))
   return out}
  return d.content.sections.map((s,j)=>({...clone(s),id:id(),part:d.title+(s.part?' · '+s.part:''),number:j+1,blocks:s.blocks.map(rewrite)}))
 })
 next.sources=selected.flatMap(d=>d.sources.map(s=>({...clone(s),id:id(),citation:(s.citation||s.title)+' (from '+d.title+')'})))
 next.passages=[...new Set(selected.map(d=>d.passages).filter(Boolean))].join('; ').slice(0,2000)
 return next
}
export const manuscriptWords=d=>wordCount(d.content)
export function validateManuscript(d){
 if(!d||!d.title?.trim()||d.title.length>300)throw Error('Enter a title (1–300 characters).')
 if(!Object.hasOwn(STAGES,d.status)||!Array.isArray(d.content?.sections)||!d.content.sections.length||d.content.sections.length>500)throw Error('A manuscript must contain 1–500 sections.')
 if(d.content.sections.some(s=>typeof s?.title!=='string'||!s.title.trim()||!Array.isArray(s.blocks)||s.blocks.some(b=>!b||typeof b.type!=='string'||(b.header&&!Array.isArray(b.header))||(b.rows&&(!Array.isArray(b.rows)||b.rows.some(r=>!Array.isArray(r))))||(b.items&&!Array.isArray(b.items)))))throw Error('Every section needs a title and valid blocks.')
 if(!Array.isArray(d.sources)||!d.settings||typeof d.settings!=='object'||!d.checklist||!Array.isArray(d.sourceStudyIds)||typeof d.standards!=='string')throw Error('Invalid Publishing Studio document.')
 if(d.sources.some(s=>!s||typeof s.title!=='string'||typeof s.citation!=='string'))throw Error('Invalid research source.')
 if(d.content.sections.some(s=>s.blocks.some(b=>b.image?.src&&!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=\r\n]+$/.test(b.image.src)))||(d.content.cover?.image?.src&&!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=\r\n]+$/.test(d.content.cover.image.src)))throw Error('Manuscript images must be embedded PNG or JPEG files.')
 if(new TextEncoder().encode(JSON.stringify(d)).length>12000000)throw Error('This manuscript exceeds 12 MB. Reduce illustration sizes or split the volume.')
 return d
}
export function readyToPublish(d){return d.status==='ready'&&Object.keys(CHECKLIST).every(k=>d.checklist[k])&&d.content.sections.every(s=>s.status!=='pending'&&s.blocks.some(b=>blockText(b).trim()||b.image?.src)&&!s.blocks.some(b=>b.type==='callout'&&String(b.title).startsWith('Editorial note — AI suggestion')))}
export function editDocument(d,patch,{editorial=true}={}){
 const next={...d,...patch}
 if(editorial){next.checklist={};if(['ready','published','review'].includes(d.status))next.status='drafting'}
 return next
}
export function moveItem(items,i,delta){const j=i+delta;if(j<0||j>=items.length)return items;const out=[...items];[out[i],out[j]]=[out[j],out[i]];return out}
export const safeUrl=u=>typeof u==='string'&&/^\/(?!\/)[^\\\s]*$/.test(u)?u:typeof u==='string'&&/^https:\/\/[^\s]+$/i.test(u)?u:''
export function sourceFromResource(r){return {id:id(),title:String(r.title||'Source').slice(0,300),citation:String(r.citation||[r.title,r.subtitle].filter(Boolean).join(' — ')).slice(0,3500),body:String(r.body||'').slice(0,16000),url:safeUrl(r.url),kind:r.kind||r.typeLabel||'resource',verified:false}}
export function blockText(b){return [b.title,b.text,b.ref,b.caption,b.alt,...(b.header||[]),...(b.rows||[]).flat(),...(b.items||[]).map(x=>typeof x==='string'?x:[x.label,x.text,x.term,x.def].filter(Boolean).join(': '))].filter(Boolean).join('\n')}
export function sectionText(s){return [s.title,s.read,s.brief,...s.blocks.map(blockText)].filter(Boolean).join('\n\n')}
export const sectionCitation=(d,s)=>d.title+' · '+s.title
export function filename(d,suffix){return fileSlug(d.title)+'_'+suffix}
export function sourceBibliography(d){return [...new Set(d.sources.map(s=>s.citation.trim()).filter(Boolean))]}
export function publicationStudy(d){
 const st=studyForExport(d), sources=sourceBibliography(d)
 const extra=[]
 if(d.settings.copyright)extra.push({title:'Copyright',text:d.settings.copyright})
 if(d.settings.dedication)extra.push({title:'Dedication',text:d.settings.dedication})
 if(d.settings.foreword)extra.push({title:'Foreword',text:d.settings.foreword})
 st.content.sections=[...extra.map((x,i)=>({id:'front-'+i,title:x.title,status:'done',blocks:[{type:'p',text:x.text}]})),...st.content.sections,...(sources.length?[{id:'bibliography',title:'Additional bibliography',status:'done',blocks:[{type:'refs',items:sources}]}]:[])]
 return st
}
