import { CANONICAL_BOOKS, resolveBookName } from './bibleBookNames.js'
import { verseCount } from './verseCounts.js'
import { isArchivedSession, sessionPassage, sessionActivity, sessionUrl } from './studySessionModel.js'

export const PROJECT_STATUSES = { planned:'Planned', active:'Active', paused:'Paused', completed:'Completed' }
export const QUESTION_STATUSES = { open:'Open', investigating:'Investigating', resolved:'Resolved' }
export const SOURCE_STATUSES = { reference:'Reference', to_consult:'To consult', consulted:'Consulted' }
export const RESOURCE_TYPES = {
  passage:{label:'Scripture',plural:'Scripture',tab:'sources'}, note:{label:'Note',plural:'Notes & quotations',tab:'research'},
  book:{label:'Book',plural:'Library',tab:'sources'}, session:{label:'Study session',plural:'Study sessions',tab:'sessions'},
  study:{label:'Study',plural:'Studies',tab:'studies'}, sermon:{label:'Sermon',plural:'Sermons',tab:'sources'},
  podcast:{label:'Podcast',plural:'Podcasts',tab:'sources'}, check:{label:'Doctrine Check',plural:'Doctrine Checks',tab:'sources'},
  annotation:{label:'Book highlight',plural:'Highlights & annotations',tab:'sources'}, topic:{label:'Topic',plural:'Topics',tab:'sources'},
}
export const PROJECT_TABS = [['overview','Overview'],['research','Research'],['sources','Sources'],['sessions','Sessions'],['studies','Studies']]
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const projectUrl = id => '/research-projects/'+encodeURIComponent(id)
export const resourceIdentity = (kind,key) => kind+':'+key
const time = s => Date.parse(s) || 0
export const activity = p => Math.max(time(p.updated_at),time(p.last_opened_at),...(p.research_project_items||[]).map(i=>time(i.updated_at)),...(p.research_questions||[]).map(q=>time(q.updated_at)),...(p.research_question_evidence||[]).map(e=>time(e.created_at)))
export function visibleProjects(projects, {status='active',query='',sort='recent'}={}) {
  const term=query.trim().toLowerCase()
  return (projects||[]).filter(p=>status==='archived'?Boolean(p.archived_at):!p.archived_at&&(status==='all'||p.status===status))
    .filter(p=>!term||[p.title,p.category,p.objective,p.next_step,...(p.tags||[])].join(' ').toLowerCase().includes(term))
    .sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||(sort==='title'?a.title.localeCompare(b.title):activity(b)-activity(a))||a.id.localeCompare(b.id))
}
export const projectCounts = (items=[],questions=[])=>({
  sessions:items.filter(i=>i.kind==='session').length,
  sources:items.filter(i=>RESOURCE_TYPES[i.kind]?.tab==='sources').length,
  notes:items.filter(i=>i.kind==='note').length,
  studies:items.filter(i=>i.kind==='study').length,
  questions:questions.filter(q=>q.kind==='question'&&q.status!=='resolved').length,
  milestones:questions.filter(q=>q.kind==='milestone').length,
  milestonesDone:questions.filter(q=>q.kind==='milestone'&&q.status==='resolved').length,
})
export const latestSession = resources=>resources.filter(r=>r.kind==='session'&&!r.missing&&!r.archived).sort((a,b)=>time(b.activity)-time(a.activity))[0]
export const projectNextStep = (p,questions=[])=>p.next_step||questions.find(q=>q.status!=='resolved'&&q.followup)?.followup||questions.find(q=>q.status!=='resolved')?.title||''
// Convert only complete, valid references to canonical chapter-level locators.
// Disjoint selections stay disjoint. Cross-chapter spans become separate links
// to the exact covered range in each chapter, not an unsupported Bible URL.
export function passageKeys(input) {
  const keys=[]
  const fail=()=>{throw new Error('Enter a valid Scripture reference (e.g. 2 Chronicles 26:15–21; John 3:16).')}
  for(const part of String(input||'').trim().replace(/[–—]/g,'-').split(';')){
    const m=part.trim().match(/^(.+?)\s+(\d{1,3})(?::(\d{1,3})(?:\s*-\s*(?:(\d{1,3}):)?(\d{1,3}))?|\s*-\s*(\d{1,3}))?$/)
    if(!m)fail()
    const book=resolveBookName(m[1]); if(!book)fail()
    const b=CANONICAL_BOOKS.indexOf(book)+1, first=Number(m[2]), start=m[3]?Number(m[3]):null
    const last=Number(m[4]||m[6]||first), end=m[5]?Number(m[5]):start
    if(!verseCount(b,first)||!verseCount(b,last)||last<first||last-first>150||(start!==null&&(start<1||start>verseCount(b,first)||end<1||end>verseCount(b,last)||(first===last&&end<start))))fail()
    for(let ch=first;ch<=last;ch++){
      const a=start===null?null:ch===first?start:1
      const z=start===null?null:ch===last?end:verseCount(b,ch)
      keys.push(book+' '+ch+(a===null?'':':'+a+(z===a?'':'-'+z)))
    }
  }
  return [...new Set(keys)]
}
export function passageUrl(key) {
  let keys
  try{keys=passageKeys(key)}catch{return null}
  if(keys.length!==1)return null
  const m=keys[0].match(/^(.+) (\d+)(?::(\d+)(?:-(\d+))?)?$/)
  return '/bible?'+new URLSearchParams({book:m[1],chapter:m[2],...(m[3]?{verse:m[3],verseEnd:m[4]||m[3]}:{})}).toString()
}
export function normalizeResource(kind,key){
  if(!Object.hasOwn(RESOURCE_TYPES,kind))throw new Error('Unsupported resource type.')
  if(kind==='passage')return passageKeys(key).map(resource_key=>({kind,resource_key}))
  if(!UUID.test(String(key)))throw new Error('Invalid saved resource identifier.')
  return [{kind,resource_key:String(key).toLowerCase()}]
}
export function projectFields(input={}) {
  const title=String(input.title||'').trim()
  if(!title||title.length>200)throw new Error('Give the project a title of 1–200 characters.')
  const tags=[...new Set((Array.isArray(input.tags)?input.tags:String(input.tags||'').split(',')).map(t=>t.trim()).filter(Boolean))].slice(0,30)
  return {title,objective:String(input.objective||'').trim(),category:String(input.category||'').trim(),tags,status:Object.hasOwn(PROJECT_STATUSES,input.status)?input.status:'active',pinned:!!input.pinned,next_step:String(input.next_step||'').trim()}
}
export const sourceMatches=(resource,query)=>[resource.title,resource.subtitle,resource.body,resource.citation,resource.relevance,resource.typeLabel,...(Array.isArray(resource.tags)?resource.tags:[])].join(' ').toLowerCase().includes(String(query||'').trim().toLowerCase())
export function material(kind,row){
  if(!row)return null
  const id=row.id, base={kind,key:id,identity:resourceIdentity(kind,id),typeLabel:RESOURCE_TYPES[kind].label,activity:row.updated_at||row.created_at,tags:row.tags||row.themes||[]}
  switch(kind){
    case 'note':return {...base,title:row.title||'Untitled note',subtitle:[row.ref,row.page?'p. '+row.page:''].filter(Boolean).join(' · '),typeLabel:row.note_type==='quotation'?'Quotation':'Note',body:row.body,url:'/notebook/'+id}
    case 'book':return {...base,title:row.title,subtitle:[row.author,row.format==='logos'?'Logos':row.format==='print'?'Print':String(row.format||'').toUpperCase()].filter(Boolean).join(' · '),url:'/shelf/'+id,body:row.description}
    case 'session':return {...base,title:row.title,subtitle:sessionPassage(row),url:sessionUrl(row),archived:isArchivedSession(row),activity:sessionActivity(row)}
    case 'study':return {...base,title:row.title,subtitle:[row.subtitle,row.passages].filter(Boolean).join(' · '),url:'/studies/'+id,body:row.passages}
    case 'sermon':return {...base,title:row.title,subtitle:[row.speaker,row.primary_text].filter(Boolean).join(' · '),url:'/sermons/'+id,body:row.description}
    case 'podcast':return {...base,title:row.title,subtitle:[row.series,row.primary_text].filter(Boolean).join(' · '),url:'/podcasts/'+id,body:row.description}
    case 'check':return {...base,title:row.title||row.name||'Doctrine Check',subtitle:[row.authors,row.verdict].filter(Boolean).join(' · '),url:'/checks/'+id,body:row.summary}
    case 'annotation':return {...base,title:row.book_files?.books?.title||row.book_files?.filename||'Book annotation',subtitle:row.location?.page?'p. '+row.location.page:'Saved reading location',body:row.quote,url:row.book_files?.book_id?'/reading/'+row.book_files.book_id+'?'+new URLSearchParams({file:row.file_id,annotation:id}):null}
    case 'topic':return {...base,title:row.name,subtitle:row.category,url:'/topics/personal:'+id,body:row.description}
    default:return null
  }
}
export function passageMaterial(key){
  const url=passageUrl(key)
  return url?{kind:'passage',key,identity:resourceIdentity('passage',key),typeLabel:'Scripture',title:key.replace(/-/g,'–'),url}:null
}
export function resolveItems(items,catalog){
  const byKey=new Map(catalog.map(r=>[r.identity,r]))
  return items.map(i=>({...byKey.get(resourceIdentity(i.kind,i.resource_key))|| (i.kind==='passage'?passageMaterial(i.resource_key):null)||{kind:i.kind,key:i.resource_key,identity:resourceIdentity(i.kind,i.resource_key),title:'Resource unavailable',typeLabel:RESOURCE_TYPES[i.kind]?.label||'Resource',missing:true},item:i,citation:i.citation,relevance:i.relevance}))
}
// Only new project relationship metadata is exported; source text never gets
// copied into a project. Existing packet builder retrieves eligible material
// expressly when the user initiates an export.
export function packetSelection(resources){
  return resources.filter(r=>!r.missing&&['note','sermon','passage'].includes(r.kind)).map(r=>({kind:r.kind,key:r.key}))
}

export function projectRouteResource(pathname,search=''){
  const parts=pathname.split('/').filter(Boolean),[root,id,extra]=parts
  const params=new URLSearchParams(search)
  if((root==='bible'||root==='study-sessions'&&id==='inductive')&&UUID.test(params.get('session')||''))return {kind:'session',resourceKey:params.get('session')}
  if(root==='topics'&&id?.startsWith('personal:')&&UUID.test(id.slice(9))&&!extra)return {kind:'topic',resourceKey:id.slice(9)}
  if(!UUID.test(id||''))return null
  if(parts.length>2&&!(root==='notebook'&&extra==='advanced'))return null
  const map={shelf:'book',reading:'book',notebook:'note',sermons:'sermon',podcasts:'podcast',checks:'check',studies:'study'}
  if(root==='reading'&&UUID.test(params.get('annotation')||''))return {kind:'annotation',resourceKey:params.get('annotation')}
  return map[root]?{kind:map[root],resourceKey:id}:null
}

