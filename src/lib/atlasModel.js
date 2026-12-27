import placeData from '../data/atlas/places.json' with {type:'json'}
import {PERIODS,TRACKS,EVENTS,ARTIFACTS,ROUTES,SOURCES} from '../data/atlas/history.js'
import {findStudyScripture,scripturePages,biblePageUrl} from './studyReferences.js'
export {PERIODS,TRACKS,EVENTS,ARTIFACTS,ROUTES,SOURCES}
export const REGIONS=[
 {id:'judah-region',name:'Judah',kind:'region',periods:['divided','assyrian','exile'],point:[35.1,31.4],site:'Judean hill country',refs:['1 Kings 12','2 Chronicles 10–36'],description:'Southern kingdom centered on Jerusalem. This schematic marker does not indicate borders.',certainty:'regional',source:'https://www.biblegateway.com/resources/encyclopedia-of-the-bible/Judah-Kingdom'},
 {id:'israel-region',name:'Northern Israel',kind:'region',periods:['divided','assyrian'],point:[35.3,32.45],site:'Samaria and northern highlands',refs:['1 Kings 12','2 Kings 17'],description:'Northern kingdom; extent changed over time. Marker indicates a core area, not a territorial outline.',certainty:'regional',source:'https://doi.org/10.1093/obo/9780195393361-0071'},
 {id:'assyria-region',name:'Assyria',kind:'region',periods:['divided','assyrian'],point:[43.15,36.36],site:'Nineveh region',refs:['2 Kings 15–19','Isaiah 10'],description:'Assyrian heartland in northern Mesopotamia; historical empire boundaries varied.',certainty:'regional',source:SOURCES.nearEast.url},
 {id:'aram-region',name:'Aram-Damascus',kind:'region',periods:['united','divided','assyrian'],point:[36.31,33.51],site:'Damascus region',refs:['1 Kings 20','2 Kings 8','2 Kings 13'],description:'Kingdom centered on Damascus; marker is representative of its core, not its borders.',certainty:'regional',source:SOURCES.kingsOverview.url},
 {id:'babylonia-region',name:'Babylonia',kind:'region',periods:['assyrian','exile'],point:[44.42,32.54],site:'Babylon region',refs:['2 Kings 24–25','Daniel 1'],description:'Neo-Babylonian heartland; marker is representative.',certainty:'regional',source:SOURCES.nearEast.url},
 {id:'persia-region',name:'Persia',kind:'region',periods:['exile','second'],point:[48.26,32.19],site:'Susa region',refs:['Ezra 1','Esther 1'],description:'Persian royal center shown as a regional marker, not a territorial outline.',certainty:'regional',source:SOURCES.nearEast.url},
]
export const PLACES=[...placeData,...REGIONS]
export const RECORDS=[
 ...PLACES.map(p=>({...p,type:'place'})),
 ...EVENTS.map(e=>({...e,type:'event'})),
 ...ARTIFACTS.map(a=>({...a,type:'artifact'})),
]
export const findRecord=(id)=>RECORDS.find(r=>r.id===id)
export const findPlace=(id)=>PLACES.find(r=>r.id===id)
export const PERIOD_LABEL=id=>PERIODS.find(p=>p.id===id)?.name||'All periods'
export const CERTAINTY={established:'Well identified',probable:'Probable identification',disputed:'Disputed identification',regional:'Representative location',approximate:'Approximate date',anchored:'Historically anchored',relative:'Relative chronology',documented:'Documented object'}
export const DEFAULT_LAYERS={city:true,region:true,physical:true,artifact:true,river:true,journey:true}
export const REGIONAL_BOUNDS={wide:[8,23,52,45],east:[24,25,51,40],levant:[32.4,29.2,36.9,34.5],south:[28,26,37.5,33.5]}
const isPeriod=(row,period)=>period==='all'||row.periods?.includes(period)
export function recordSearchText(row){return [row.name,row.description,row.track,row.kind,row.site,row.catalog,row.interpretation,row.alternative,...(row.refs||[]),...(row.aliases||[]),...(row.periods||[]).map(PERIOD_LABEL)].filter(Boolean).join(' ').toLowerCase()}
const normalize=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const tokenMatch=(row,query)=>normalize(query).trim().split(/\s+/).every(t=>normalize(recordSearchText(row)).includes(t))
const refCache=new Map()
export function referencePages(value){
 const key=Array.isArray(value)?value.join('; '):String(value||'')
 if(!refCache.has(key)){
   if(refCache.size>1500)refCache.clear()
   refCache.set(key,scripturePages(findStudyScripture(key).flatMap(r=>r.segments)))
 }
 return refCache.get(key)
}
export function referencesOverlap(a,b){
 return referencePages(a).some(p=>referencePages(b).some(q=>p.book===q.book&&p.chapter===q.chapter&&p.ranges.some(r=>q.ranges.some(s=>r.start<=s.end&&s.start<=r.end))))
}
export function atlasContextRecords(reference,text=''){
 const pages=referencePages(reference)
 const term=String(text||'')
 const names=term?RECORDS.filter(r=>[r.name,...(r.aliases||[])].some(name=>{
   if(name.length<4)return false
   const escaped=name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
   return new RegExp('(?:^|[^a-z0-9])'+escaped+'(?=$|[^a-z0-9])','i').test(term)
 })):undefined
 return RECORDS.flatMap(r=>{
  const exact=pages.length&&referencesOverlap(reference,r.refs)
  const named=names?.includes(r)
  return exact||named?[{...r,match:exact?'reference':'name'}]:[]
 }).sort((a,b)=>Number(b.match==='reference')-Number(a.match==='reference'))
}
export function recordUrl(record,extra={}){
 const p=new URLSearchParams({view:record.type==='event'?'timeline':record.type==='artifact'?'archaeology':'map',item:record.id,...extra})
 return '/atlas?'+p
}
export function atlasContextUrl(reference,view='map'){return '/atlas?'+new URLSearchParams({view,ref:String(reference||'')})}
export function atlasSearchResults(query,exact=false){
 if(!String(query||'').trim())return []
 const ref=referencePages(query).length>0
 return RECORDS.filter(r=>ref?referencesOverlap(query,r.refs):exact?normalize(recordSearchText(r)).includes(normalize(query)):tokenMatch(r,query)).map(r=>({id:'atlas:'+r.id,type:'Atlas & Timeline',title:r.name,text:r.description,source:[r.type==='event'?r.track:r.type==='artifact'?r.kind:r.site,CERTAINTY[r.certainty]].filter(Boolean).join(' · '),url:recordUrl(r)}))
}
export function recordPeriod(row,period){return isPeriod(row,period)}
export function filteredAtlasRecords({period='all',query='',reference='',favorites=false,saved=[],certainty='all',type='all'}={}){
 const context=reference?new Set(atlasContextRecords(reference).map(r=>r.id)):null
 return RECORDS.filter(r=>isPeriod(r,period)&&(!query||tokenMatch(r,query))&&(!context||context.has(r.id))&&(!favorites||saved.includes(r.id))&&(certainty==='all'||r.certainty===certainty)&&(type==='all'||r.type===type))
}
export function relatedPlaces(record){
 if(!record)return []
 const ids=record.type==='place'?[record.id]:record.type==='artifact'?[record.place]:record.places||[]
 return ids.map(findPlace).filter(Boolean)
}
export function relatedRecords(record){
 if(!record)return []
 const ids=new Set(relatedPlaces(record).map(p=>p.id))
 return RECORDS.filter(r=>r.id!==record.id&&(relatedPlaces(r).some(p=>ids.has(p.id))||referencesOverlap(record.refs,r.refs)))
}
export function referenceLinks(refs){
 return (refs||[]).flatMap(ref=>{
  const pages=referencePages(ref)
  if(!pages.length)return []
  const p=pages[0]
  return [{label:pages.length>1?ref+' (start)':ref,url:biblePageUrl(p)}]
 })
}
export const yearLabel=y=>!Number.isFinite(y)?'Undated':y<0?Math.abs(y)+' BC':y===0?'Era boundary':y+' AD'
export function eventDate(e){
 if(e.start===null||e.end===null)return 'Relative order · absolute date not asserted'
 const approx=e.certainty==='approximate'?'c. ':''
 if(e.start===e.end)return approx+yearLabel(e.start)
 return approx+(e.start<0&&e.end<0?Math.abs(e.start)+'–'+Math.abs(e.end)+' BC':e.start>0&&e.end>0?e.start+'–'+e.end+' AD':yearLabel(e.start)+' – '+yearLabel(e.end))
}
export function timelineSpan(period,events){
 const p=PERIODS.find(p=>p.id===period)
 const dated=events.filter(e=>Number.isFinite(e.start)&&Number.isFinite(e.end))
 if(!dated.length)return null
 if(p&&p.start!==null&&p.end!==null&&period!=='all')return [p.start,p.end]
 const low=Math.min(...dated.map(e=>e.start)),high=Math.max(...dated.map(e=>e.end))
 const pad=Math.max(5,Math.ceil((high-low)*.05))
 return [low-pad,high+pad]
}
export function trackLayout(events,span){
 if(!span)return []
 const [min,max]=span,extent=max-min
 return TRACKS.flatMap(name=>{
  const rows=events.filter(e=>e.track===name&&Number.isFinite(e.start)&&Number.isFinite(e.end)&&e.end>=min&&e.start<=max).sort((a,b)=>a.start-b.start||a.end-b.end)
  if(!rows.length)return []
  const lanes=[]
  const entries=rows.map(e=>{
   const start=Math.max(min,e.start),end=Math.min(max,e.end)
   // Minimum visual marker width uses layout space without changing the dates.
   const visualEnd=Math.max(end,start+extent*.025)
   let lane=lanes.findIndex(last=>last<start)
   if(lane===-1){lane=lanes.length;lanes.push(visualEnd)}else lanes[lane]=visualEnd
   return {event:e,lane,left:(start-min)/extent*100,width:Math.max(.8,(end-start)/extent*100)}
  })
  return [{name,lanes:lanes.length,entries}]
 })
}
export function clampBounds(bounds){
 const full=REGIONAL_BOUNDS.wide
 if(!Array.isArray(bounds)||bounds.length!==4||!bounds.every(Number.isFinite)||bounds[2]<=bounds[0]||bounds[3]<=bounds[1])return [...full]
 const w=Math.max(.25,Math.min(44,bounds[2]-bounds[0])),h=Math.max(.25,Math.min(22,bounds[3]-bounds[1]))
 const x=Math.max(full[0],Math.min(full[2]-w,(bounds[0]+bounds[2]-w)/2)),y=Math.max(full[1],Math.min(full[3]-h,(bounds[1]+bounds[3]-h)/2))
 return [x,y,x+w,y+h]
}
export function fitPoints(points,fallback=REGIONAL_BOUNDS.levant){
 if(!points.length)return clampBounds(fallback)
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),left=Math.min(...xs),right=Math.max(...xs),bottom=Math.min(...ys),top=Math.max(...ys)
 const xpad=Math.max(.5,(right-left)*.16),ypad=Math.max(.5,(top-bottom)*.16)
 return clampBounds([left-xpad,bottom-ypad,right+xpad,top+ypad])
}
export function zoomBounds(bounds,factor){
 const [l,b,r,t]=bounds,cx=(l+r)/2,cy=(b+t)/2,w=(r-l)*factor/2,h=(t-b)*factor/2
 return clampBounds([cx-w,cy-h,cx+w,cy+h])
}
export const atlasStorageKey=userId=>'bsd:atlas:v1:'+userId
export function readAtlasSaved(userId,storage){
 try{const v=JSON.parse((storage||globalThis.localStorage)?.getItem(atlasStorageKey(userId))||'{}');return {favorites:Array.isArray(v.favorites)?v.favorites.filter(id=>findRecord(id)):[],views:Array.isArray(v.views)?v.views.filter(view=>view&&typeof view.name==='string'&&view.state&&['map','timeline','archaeology'].includes(view.state.view)&&PERIODS.some(p=>p.id===view.state.period)).slice(0,40):[]}}
 catch{return {favorites:[],views:[]}}
}
export function writeAtlasSaved(userId,saved,storage){try{(storage||globalThis.localStorage).setItem(atlasStorageKey(userId),JSON.stringify(saved));return true}catch{return false}}
export function atlasCapture(record,origin){
 const url=new URL(recordUrl(record),origin).href
 const citations=(record.sources||[]).map(s=>SOURCES[s]).filter(Boolean)
 const date=record.type==='event'?eventDate(record):record.date
 const body=[record.name, date, CERTAINTY[record.certainty], record.description,record.interpretation,record.alternative,record.site?'Location: '+record.site:'',record.refs?.length?'Scripture: '+record.refs.join('; '):'',record.source?'Location source: '+record.source:'',...citations.map(s=>s.title+(s.url?' — '+s.url:'')),'BSD Atlas: '+url].filter(Boolean).join('\n\n')
 return {kind:'atlas',label:record.name,noteReady:true,source:{title:'Atlas & Timeline · '+record.name,url},fields:{title:record.name,body,ref:null,note_type:'resource',resource_title:'Atlas & Timeline · '+record.name,resource_url:url,tags:['atlas']}}
}
