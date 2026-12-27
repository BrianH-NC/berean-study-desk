import {CHARACTERS,RELATIONSHIPS,PORTRAIT_SHEETS,LIFE_EVENTS} from '../data/characters/catalog.js'
import {RECORDS,EVENTS,PLACES,PERIODS,ROUTES,relatedPlaces,atlasContextRecords,referencesOverlap,referencePages,eventDate,recordUrl} from './atlasModel.js'
import {biblePageUrl,pageHeading} from './studyReferences.js'
import {parseInductiveAnchor} from './inductiveModel.js'
export {CHARACTERS,RELATIONSHIPS,PERIODS}
const lookup=new Map(CHARACTERS.map(p=>[p.id,p]))
export const findCharacter=id=>lookup.get(id)||null
export const characterUrl=id=>'/characters/'+encodeURIComponent(typeof id==='string'?id:id.id)
export const charactersUrl=(reference='',text='')=>'/characters?'+new URLSearchParams({...reference?{ref:reference.slice(0,500)}:{},...text?{q:text.slice(0,150)}:{}})
export const portraitInfo=id=>{
 const sheet=PORTRAIT_SHEETS.findIndex(row=>row.includes(id));if(sheet<0)return null
 const index=PORTRAIT_SHEETS[sheet].indexOf(id)
 return {url:'/characters/portraits-'+(sheet+1)+'.jpg',x:index%4,y:Math.floor(index/4)}
}
export const roleLabel=p=>[p.role,p.nation].filter(Boolean).join(' · ')
export const periodName=id=>PERIODS.find(p=>p.id===id)?.name||id
export const reign=p=>p?.atlasId?EVENTS.find(e=>e.id===p.atlasId)||null:null
export const dateLabel=p=>{const e=reign(p);return e?eventDate(e):'No absolute lifetime date asserted'}
export const characterRefs=p=>p?.refs||[]
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const searchText=p=>[p.name,p.role,p.nation,p.bio,...p.aliases,...p.themes,...p.refs,...p.periods.map(periodName)].join(' ')
const phrase=(text,name)=>{if(!name||name.length<3)return false;const escaped=norm(name).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');return new RegExp('(?:^|[^a-z0-9])'+escaped+'(?=$|[^a-z0-9])','i').test(norm(text))}
const sharedNames=new Map()
for(const p of CHARACTERS)for(const n of [p.name,...p.aliases]){const k=norm(n);sharedNames.set(k,[...(sharedNames.get(k)||[]),p.id])}
export function nameMatches(p,text){return [p.name,...p.aliases].filter(n=>phrase(text,n))}
export function characterContext(reference='',text=''){
 const hasRef=referencePages(reference).length>0
 return CHARACTERS.flatMap(p=>{
   const names=nameMatches(p,text),ref=hasRef&&referencesOverlap(reference,p.refs)
   // These are suggestions, not a named-entity resolution. Ambiguous name-only
   // matches remain visible rather than silently choosing a historical person.
   if(!ref&&!names.length)return []
   const ambiguous=names.some(n=>(sharedNames.get(norm(n))||[]).length>1)
   return [{...p,match:ref&&names.length?'reference and name':ref?'related passages':'name only',ambiguous,score:ref&&names.length?3:ref?2:1}]
 }).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name)||a.id.localeCompare(b.id))
}
export function filterCharacters({query='',testament='',period='',role='',nation='',theme='',book='',favorites=[],favoritesOnly=false,reference='',exact=false}={}){
 const refIds=reference?new Set(characterContext(reference).map(p=>p.id)):null,terms=norm(query).trim().split(/\s+/).filter(Boolean)
 return CHARACTERS.filter(p=>(!refIds||refIds.has(p.id))&&(!testament||p.testament===testament)&&(!period||p.periods.includes(period))&&(!role||p.role===role||(role==='Royal ruler'&&['King','Queen ruler'].includes(p.role)))&&(!nation||p.nation===nation)&&(!theme||p.themes.includes(theme))&&(!book||referencePages(p.refs).some(x=>x.book===book))&&(!favoritesOnly||favorites.includes(p.id))&&(!terms.length||(exact?norm(searchText(p)).includes(norm(query)):terms.every(q=>norm(searchText(p)).includes(q))))).sort((a,b)=>Number(norm(b.name)===norm(query))-Number(norm(a.name)===norm(query))||a.name.localeCompare(b.name)||a.id.localeCompare(b.id))
}
export function characterSearchRows(query,exact=false){if(!String(query||'').trim())return [];const reference=referencePages(query).length?query:'';return filterCharacters(reference?{reference}:{query,exact}).map(p=>({id:'character:'+p.id,type:'Characters',title:p.name,text:p.bio,source:roleLabel(p),url:characterUrl(p)}))}
export const characterRelations=id=>RELATIONSHIPS.filter(r=>r.from===id||r.to===id).map(r=>({...r,person:findCharacter(r.from===id?r.to:r.from),label:r.kind==='parent'?(r.to===id?'Parent':'Child'):r.kind==='mentor'?(r.to===id?'Mentor':'Mentee'):r.kind==='teacher'?(r.to===id?'Teacher':'Disciple'):r.kind==='guardian'?(r.to===id?'Guardian':'Ward'):r.kind})).filter(r=>r.person)
export function familyTree(id,depth=2){
 const root=findCharacter(id);if(!root)return null
 function levels(direction){let seen=new Set([id]),front=[id],out=[];for(let i=0;i<depth;i++){
  const next=RELATIONSHIPS.filter(r=>r.kind==='parent'&&front.includes(direction==='up'?r.to:r.from)).map(r=>({person:findCharacter(direction==='up'?r.from:r.to),refs:r.refs})).filter(x=>x.person&&!seen.has(x.person.id))
  const unique=[...new Map(next.map(x=>[x.person.id,x])).values()];if(!unique.length)break
  unique.forEach(x=>seen.add(x.person.id));out.push(unique);front=unique.map(x=>x.person.id)
 }return out}
 return {root,ancestors:levels('up').reverse(),descendants:levels('down'),spouses:characterRelations(id).filter(r=>r.kind==='spouse')}
}
export function contemporaries(p){const e=reign(p);return CHARACTERS.filter(q=>q.id!==p.id&&q.periods.some(x=>p.periods.includes(x))).map(q=>{const other=reign(q);return {person:q,match:e&&other&&e.start<=other.end&&other.start<=e.end?'Overlapping proposed reigns':'Same broad historical period'}}).filter(q=>!e||!reign(q.person)||q.match==='Overlapping proposed reigns').sort((a,b)=>Number(b.match.startsWith('Overlapping'))-Number(a.match.startsWith('Overlapping'))||a.person.name.localeCompare(b.person.name))}
export function lifeEvents(p){return (LIFE_EVENTS[p.id]||p.refs.map((ref,i)=>['Primary reading '+(i+1),ref])).map(([title,refs])=>({title,refs:refs.split(';')}))}
export function characterAtlas(p){
 const all=atlasContextRecords(p.refs.join('; '))
 const primary=reign(p)
 const records=[...(primary?[RECORDS.find(r=>r.id===primary.id)]:[]),...all.filter(r=>!primary||r.id!==primary.id)].filter(Boolean)
 const places=[...new Map([...records.filter(r=>r.type==="place"),...records.flatMap(relatedPlaces)].map(r=>[r.id,{...r,type:"place"}])).values()]
 return {events:records.filter(r=>r.type==='event').slice(0,24),places:places.slice(0,24),routes:ROUTES.filter(r=>referencesOverlap(p.refs,r.refs)),artifacts:records.filter(r=>r.type==='artifact').slice(0,15)}
}
export function scriptureLinks(ref){return referencePages(ref).map(page=>({label:pageHeading(page),url:biblePageUrl(page)}))}
export function guidedRef(ref){try{return parseInductiveAnchor(ref).reference}catch{const p=referencePages(ref)[0];return p?pageHeading(p):''}}
export function characterCapture(p,origin,{finding='',mode='',question=''}={}){
 const url=new URL(characterUrl(p),origin).href,source={title:'Character Explorer · '+p.name+' — '+roleLabel(p),url}
 const generated=!!finding
 const body=generated?['AI suggestion — unverified',mode,question,finding,'Check all claims against Scripture and sources. No external research was performed.'].filter(Boolean).join('\n\n'):[p.bio,'Key readings: '+p.refs.join('; '),'Themes for study: '+p.themes.join(', '),dateLabel(p),'Curated overview; verify conclusions in the linked passages.'].join('\n\n')
 return {kind:'character',label:p.name,noteReady:true,source,fields:{title:(generated?'AI research — '+p.name+' · '+(question||mode):p.name+' — '+roleLabel(p)).slice(0,300),body:body+'\n\nSource: '+url,ref:p.refs[0]||null,note_type:'resource',resource_title:source.title,resource_url:url,tags:['character-explorer',...(generated?['ai-unverified']:[])]}}
}
export function characterMarkdown(p){return '# '+p.name+' — '+roleLabel(p)+'\n\n'+p.bio+'\n\n'+dateLabel(p)+'\n\n## Primary passages\n'+p.refs.map(r=>'- '+r).join('\n')+'\n\n## Life events and readings\n'+lifeEvents(p).map(e=>'- '+e.title+': '+e.refs.join('; ')).join('\n')+'\n\n## Relationships\n'+characterRelations(p.id).map(r=>'- '+r.label+': '+r.person.name+' ('+r.refs.join('; ')+')').join('\n')+'\n\n## Themes to investigate\n'+p.themes.map(t=>'- '+t).join('\n')+'\n\nCurated starter overview; interpret Scripture in context. Portraits, where shown, are AI-generated artistic interpretations.\n'}
export function readCharacterSaved(userId,storage=globalThis.localStorage){try{const v=JSON.parse(storage?.getItem('bsd-characters-v1:'+userId)||'{}');return {favorites:(Array.isArray(v.favorites)?v.favorites:[]).filter(findCharacter),recent:(Array.isArray(v.recent)?v.recent:[]).filter(findCharacter).slice(0,10),hidden:(Array.isArray(v.hidden)?v.hidden:[]).filter(findCharacter),hideAll:v.hideAll===true}}catch{return {favorites:[],recent:[],hidden:[],hideAll:false}}}
export function saveCharacterSaved(userId,value,storage=globalThis.localStorage){try{storage.setItem('bsd-characters-v1:'+userId,JSON.stringify(value));return true}catch{return false}}
