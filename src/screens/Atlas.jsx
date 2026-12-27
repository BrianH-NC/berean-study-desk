import CharacterContextButton from '../components/CharacterContextButton'
import {useEffect,useMemo,useRef,useState} from 'react'
import {useSearchParams} from 'react-router-dom'
import {Map as MapIcon,Clock,Landmark,Search,Star,Printer,Bookmark,Trash2,ExternalLink,MapPin,ChevronRight,BookOpen,Filter} from 'lucide-react'
import {useAuth} from '../App'
import AtlasMap from '../components/AtlasMap'
import AtlasTimeline from '../components/AtlasTimeline'
import StudyCaptureActions from '../components/StudyCaptureActions'
import {atlasLibrary,relatedAtlasLibrary} from '../lib/atlasLibrary'
import {PERIODS,TRACKS,ROUTES,SOURCES,DEFAULT_LAYERS,REGIONAL_BOUNDS,CERTAINTY,findRecord,findPlace,recordPeriod,relatedPlaces,relatedRecords,filteredAtlasRecords,referenceLinks,eventDate,fitPoints,clampBounds,atlasCapture,readAtlasSaved,writeAtlasSaved} from '../lib/atlasModel'
import './Atlas.css'
const VIEWS=[['map','Atlas',MapIcon],['timeline','Timeline',Clock],['archaeology','Archaeology',Landmark]]
const layerLabels={city:'Cities',region:'Kingdoms & regions',physical:'Physical features',artifact:'Archaeology',river:'Rivers',journey:'Selected journey'}
const regionLabels={wide:'Near East & Mediterranean',east:'Near East',levant:'Israel & Judah',south:'Egypt & wilderness'}
const recordType=r=>r.type==='place'?r.kind==='city'?'Place':r.kind==='region'?'Region':'Physical feature':r.type==='event'?r.track:r.kind
function initialView(params){
 const item=findRecord(params.get('item'))
 const journey=ROUTES.find(r=>r.id===params.get('route'))
 const view=journey?'map':VIEWS.some(v=>v[0]===params.get('view'))?params.get('view'):item?.type==='event'?'timeline':item?.type==='artifact'?'archaeology':'map'
 const reference=params.get('ref')||''
 const period=journey?journey.period:PERIODS.some(p=>p.id===params.get('period'))?params.get('period'):reference?'all':item?.periods?.[0]||'divided'
 return {view,period,reference,query:'',certainty:'all',track:'all',selected:item?.id||'',route:journey?.id||'',favoritesOnly:false,layers:{...DEFAULT_LAYERS},bounds:journey?fitPoints(journey.places.map(findPlace).filter(Boolean).map(p=>p.point)):item?fitPoints(relatedPlaces(item).map(p=>p.point),REGIONAL_BOUNDS[PERIODS.find(p=>p.id===period)?.region]):REGIONAL_BOUNDS[PERIODS.find(p=>p.id===period)?.region]||REGIONAL_BOUNDS.wide}
}
export default function Atlas(){
 const user=useAuth(),[params,setParams]=useSearchParams()
 return <AtlasWorkspace key={user.id} user={user} params={params} setParams={setParams}/>
}
export function AtlasWorkspace({user,params,setParams}){
 const [state,setState]=useState(()=>initialView(params))
 const [saved,setSaved]=useState(()=>readAtlasSaved(user.id)),[saveName,setSaveName]=useState(''),[savingView,setSavingView]=useState(false),[notice,setNotice]=useState('')
 const [library,setLibrary]=useState(null),[libraryRetry,setLibraryRetry]=useState(0)
 const detail=useRef(null)
 const initialKey=useRef(params.toString())
 // Deep links from global search, Notes, browser back/forward. Internal updates
 // replace the URL and preserve the local zoom, filters and current selection.
 useEffect(()=>{if(params.toString()!==initialKey.current){initialKey.current=params.toString();setState(initialView(params))}},[params])
 useEffect(()=>{let active=true;atlasLibrary(user.id).then(value=>{if(active)setLibrary(value)}).catch(e=>{if(active)setLibrary({books:[],studies:[],errors:[e.message]})});return()=>{active=false}},[user.id,libraryRetry])
 const current=findRecord(state.selected)
 const all=useMemo(()=>filteredAtlasRecords({period:state.period,query:state.query,reference:state.reference,certainty:state.certainty,favorites:state.favoritesOnly,saved:saved.favorites}),[state.period,state.query,state.reference,state.certainty,state.favoritesOnly,saved.favorites])
 const viewType=state.view==='map'?'place':state.view==='timeline'?'event':'artifact'
 const list=all.filter(r=>r.type===viewType&&(viewType!=='event'||state.track==='all'||r.track===state.track))
 const eventList=all.filter(r=>r.type==='event'&&(state.track==='all'||r.track===state.track))
 const highlights=useMemo(()=>relatedPlaces(current).map(p=>p.id),[current])
 const mapPlaces=useMemo(()=>[...new Map([...all.filter(r=>r.type==='place'),...all.filter(r=>r.type!=='place').flatMap(relatedPlaces),...relatedPlaces(current)].map(p=>[p.id,p])).values()],[all,current])
 const artifacts=useMemo(()=>[...new Map([...all.filter(r=>r.type==='artifact'),...(current?.type==='artifact'?[current]:[])].map(a=>[a.id,a])).values()],[all,current])
 const related=useMemo(()=>relatedRecords(current),[current])
 const relevantLibrary=useMemo(()=>library&&current?relatedAtlasLibrary(library,current):null,[library,current])
 const routes=ROUTES.filter(r=>state.period==='all'||r.period===state.period)
 function update(patch,{url=false}={}){
   const next={...state,...patch};setState(next)
   if(url){const p=new URLSearchParams({view:next.view,period:next.period});if(next.selected)p.set('item',next.selected);if(next.reference)p.set('ref',next.reference);if(next.route)p.set('route',next.route);initialKey.current=p.toString();setParams(p,{replace:true})}
 }
 function changePeriod(period){
   const p=PERIODS.find(p=>p.id===period)
   update({period,selected:current&&recordPeriod(current,period)?current.id:'',route:'',bounds:REGIONAL_BOUNDS[p?.region]||REGIONAL_BOUNDS.wide},{url:true})
 }
 function changeView(view){update({view},{url:true})}
 function select(id,view=state.view,focus=false,fitMap=true){
   const record=findRecord(id);if(!record)return
   const period=recordPeriod(record,state.period)?state.period:record.periods?.[0]||'all'
   const points=relatedPlaces(record).map(p=>p.point)
   const bounds=points.length&&fitMap?fitPoints(points,REGIONAL_BOUNDS[PERIODS.find(p=>p.id===period)?.region]||state.bounds):state.bounds
   update({selected:id,view,period,bounds,route:period===state.period?state.route:''},{url:true})
   if(focus&&window.matchMedia?.('(max-width:760px)').matches)requestAnimationFrame(()=>detail.current?.scrollIntoView({block:'start'}))
 }
 function selectRoute(id){
  const route=ROUTES.find(r=>r.id===id)
  if(!route){update({route:''},{url:true});return}
  update({route:id,view:'map',period:route.period,selected:current&&recordPeriod(current,route.period)?current.id:'',layers:{...state.layers,journey:true},bounds:fitPoints(route.places.map(findPlace).filter(Boolean).map(p=>p.point))},{url:true})
 }
 function persist(next,message){
   if(!writeAtlasSaved(user.id,next)){setNotice('Could not save on this device. Check browser storage and retry.');return}
   setSaved(next);setNotice(message)
 }
 function toggleFavorite(id){const was=saved.favorites.includes(id);persist({...saved,favorites:was?saved.favorites.filter(x=>x!==id):[...saved.favorites,id]},was?'Removed bookmark.':'Bookmarked on this device.')}
 function addView(e){e.preventDefault();const name=saveName.trim();if(!name)return;const id=globalThis.crypto?.randomUUID?.()||Date.now().toString();persist({...saved,views:[...saved.views,{id,name,state:{...state}}].slice(-40)},'View saved on this device.');setSaveName('');setSavingView(false)}
 function restoreView(view){
  const patch=view.state;update({...patch,selected:findRecord(patch.selected)?patch.selected:'',layers:{...DEFAULT_LAYERS,...patch.layers},bounds:clampBounds(patch.bounds)},{url:true});setNotice('Restored '+view.name+'.')
 }
 function resetMap(){update({bounds:REGIONAL_BOUNDS[PERIODS.find(p=>p.id===state.period)?.region]||REGIONAL_BOUNDS.wide})}
 const map=<AtlasMap places={mapPlaces} artifacts={artifacts} selected={state.selected} highlights={highlights} layers={state.layers} bounds={state.bounds} onBounds={bounds=>update({bounds})} onSelect={id=>select(id,state.view,true,false)} routeId={state.route} onReset={resetMap} compact={state.view!=='map'}/>
 return <div className="page atlas-page">
  <header className="atlas-heading"><div><h1>Atlas & Timeline</h1><p>Explore the places, chronology and historical evidence of Scripture.</p></div><div className="atlas-heading-actions atlas-no-print"><button className="btn btn-secondary" type="button" onClick={()=>setSavingView(x=>!x)}><Bookmark size={16}/>Save view</button><button className="btn btn-secondary" type="button" onClick={()=>window.print()}><Printer size={16}/>Print / PDF</button></div></header>
  <nav className="atlas-tabs atlas-no-print" aria-label="Atlas views">{VIEWS.map(([view,label,Icon])=><button key={view} type="button" aria-pressed={state.view===view} onClick={()=>changeView(view)}><Icon size={18}/>{label}</button>)}</nav>
  <div className="atlas-filter-bar atlas-no-print"><label className="atlas-filter-query"><Search size={17}/><input type="search" aria-label="Search atlas records" placeholder="Search places, people, events…" value={state.query} onChange={e=>update({query:e.target.value})}/></label><label>Period <select aria-label="Historical period" value={state.period} onChange={e=>changePeriod(e.target.value)}>{PERIODS.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Evidence <select aria-label="Evidence certainty" value={state.certainty} onChange={e=>update({certainty:e.target.value})}><option value="all">All certainty levels</option>{Object.entries(CERTAINTY).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label><button type="button" className="btn btn-ghost" aria-pressed={state.favoritesOnly} onClick={()=>update({favoritesOnly:!state.favoritesOnly})}><Star size={17} fill={state.favoritesOnly?'currentColor':'none'}/>Bookmarks</button></div>
  {state.reference&&<div className="atlas-context-filter atlas-no-print"><BookOpen size={16}/><span>Scripture context: <strong>{state.reference}</strong></span><button type="button" className="btn btn-ghost" onClick={()=>update({reference:''},{url:true})}>Clear context</button></div>}
  {(savingView||saved.views.length>0)&&<section className="atlas-saved atlas-no-print" aria-label="Saved atlas views">{savingView&&<form onSubmit={addView}><label>View name <input className="input" maxLength={80} value={saveName} onChange={e=>setSaveName(e.target.value)} required placeholder="e.g. Hezekiah and Assyria"/></label><button className="btn btn-primary" type="submit">Save</button><button type="button" className="btn btn-ghost" onClick={()=>setSavingView(false)}>Cancel</button></form>}{saved.views.length>0&&<details><summary>Saved views ({saved.views.length})</summary>{saved.views.map(v=><div key={v.id} className="atlas-saved-row"><button type="button" className="atlas-text-button" onClick={()=>restoreView(v)}>{v.name}</button><button className="btn btn-icon btn-ghost" type="button" aria-label={'Remove saved view '+v.name} onClick={()=>persist({...saved,views:saved.views.filter(x=>x.id!==v.id)},'Removed saved view.')}><Trash2 size={15}/></button></div>)}</details> }</section>}
  {notice&&<p role="status" className="atlas-notice atlas-no-print">{notice}</p>}
  <div className="atlas-layout">
    <aside className="atlas-list card atlas-no-print" aria-label="Filtered atlas records">
      <header><h2>{viewType==='place'?'Places':viewType==='event'?'People & events':'Artifacts'}</h2><small>{list.length} records</small></header>
      {viewType==='event'&&<select aria-label="Timeline track" value={state.track} onChange={e=>update({track:e.target.value})}><option value="all">All tracks</option>{TRACKS.map(t=><option key={t}>{t}</option>)}</select>}
      <div className="atlas-record-list">{list.length?list.map(r=><button className={'atlas-record-row'+(state.selected===r.id?' is-selected':'')} key={r.id} type="button" aria-pressed={state.selected===r.id} onClick={()=>select(r.id,state.view,true)}><span><strong>{r.name}</strong><small>{r.type==='event'?eventDate(r):r.type==='artifact'?r.date:r.site}</small></span>{saved.favorites.includes(r.id)?<Star size={13} fill="currentColor"/>:<ChevronRight size={15}/>}</button>):<p className="atlas-empty">No records match. Try another period or clear filters.</p>}</div>
    </aside>
    <section className="atlas-stage card" aria-label={VIEWS.find(v=>v[0]===state.view)[1]}>
      {state.view==='map'&&<><div className="atlas-stage-head"><h2>{PERIODS.find(p=>p.id===state.period)?.name}</h2><div className="atlas-no-print atlas-stage-actions"><label className="sr-only" htmlFor="atlas-region">Map extent</label><select id="atlas-region" value="" onChange={e=>{if(e.target.value)update({bounds:REGIONAL_BOUNDS[e.target.value]})}}><option value="">Map extent…</option>{Object.entries(regionLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><button type="button" className="btn btn-ghost" onClick={()=>update({bounds:fitPoints(mapPlaces.map(p=>p.point).concat(artifacts.flatMap(a=>relatedPlaces(a).map(p=>p.point))))})}>Fit results</button></div></div>
      <details className="atlas-layers atlas-no-print"><summary><Filter size={15}/>Map layers & journeys</summary><div className="atlas-layer-options">{Object.entries(layerLabels).map(([id,label])=><label key={id}><input type="checkbox" checked={state.layers[id]} onChange={e=>update({layers:{...state.layers,[id]:e.target.checked}})}/>{label}</label>)}</div><label>Journey <select value={state.route} onChange={e=>selectRoute(e.target.value)}><option value="">None</option>{routes.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label></details>
      {map}
      {!!state.route&&ROUTES.find(r=>r.id===state.route)&&<section className="atlas-route-detail"><h3>{ROUTES.find(r=>r.id===state.route).name}</h3><p>{ROUTES.find(r=>r.id===state.route).note||'Selected named stations from the narrative; the route is schematic.'} {referenceLinks(ROUTES.find(r=>r.id===state.route).refs).map(ref=><a key={ref.label} href={ref.url} target="_blank" rel="noreferrer">{ref.label}</a>)}</p><ol>{ROUTES.find(r=>r.id===state.route).places.map((id,i)=><li key={id+i}><button type="button" className="atlas-text-button" onClick={()=>select(id)}>{findPlace(id)?.name}</button></li>)}</ol></section>}
      <section className="atlas-map-events"><div className="atlas-stage-head"><h3>Historical context</h3><button type="button" className="btn btn-ghost atlas-no-print" onClick={()=>changeView('timeline')}>Open timeline <ChevronRight size={15}/></button></div><div className="atlas-mini-events">{(current?related.filter(r=>r.type==='event'&&recordPeriod(r,state.period)):eventList).slice(0,8).map(e=><button type="button" key={e.id} className="atlas-mini-event" onClick={()=>select(e.id,'timeline',true)}><strong>{e.name}</strong><small>{eventDate(e)}</small></button>)}</div></section></>}
      {state.view==='timeline'&&<><div className="atlas-stage-head"><h2>{PERIODS.find(p=>p.id===state.period)?.name} chronology</h2><button className="btn btn-ghost atlas-no-print" onClick={()=>changeView('map')}>Show on atlas <MapPin size={16}/></button></div><AtlasTimeline events={eventList} period={state.period} selected={state.selected} onSelect={id=>select(id,'timeline',true)} relatedIds={related.filter(r=>r.type==='event').map(r=>r.id)}/><details className="atlas-linked-map"><summary>Linked geography</summary>{map}</details></>}
      {state.view==='archaeology'&&<><div className="atlas-stage-head"><h2>Archaeological evidence</h2><small>{list.length} sourced objects</small></div><div className="atlas-artifact-grid">{list.map(r=><button type="button" className={'atlas-artifact-card'+(r.id===state.selected?' is-selected':'')} key={r.id} onClick={()=>select(r.id,'archaeology',true)}><Landmark size={22}/><strong>{r.name}</strong><small>{r.date}</small><span>{r.description}</span><small>{r.catalog}</small></button>)}</div>{!list.length&&<p className="atlas-empty">No artifacts match this selection.</p>}<details className="atlas-linked-map"><summary>Findspots and associated locations</summary>{map}</details></>}
    </section>
    <aside ref={detail} className="atlas-detail card" aria-label="Atlas record details" tabIndex={-1}>
      {current?<><div className="atlas-detail-head"><div><span className="atlas-eyebrow">{recordType(current)}</span><h2>{current.name}</h2></div><button type="button" className="btn btn-icon btn-ghost atlas-no-print" aria-label={(saved.favorites.includes(current.id)?'Remove bookmark for ':'Bookmark ')+current.name} aria-pressed={saved.favorites.includes(current.id)} onClick={()=>toggleFavorite(current.id)}><Star size={20} fill={saved.favorites.includes(current.id)?'currentColor':'none'}/></button></div>
      <span className={'atlas-certainty certainty-'+current.certainty}>{CERTAINTY[current.certainty]}</span>
      {current.type==='event'&&<p className="atlas-detail-date">{eventDate(current)}</p>}{current.date&&<p className="atlas-detail-date">{current.date}</p>}
      <p>{current.description}</p>
      {current.site&&<p className="atlas-meta">Associated modern site: <strong>{current.site}</strong></p>}
      {current.type==='place'&&current.point&&<p className="atlas-meta">Map reference: {current.point[1].toFixed(3)}°, {current.point[0].toFixed(3)}° {current.certainty==='regional'?'(representative)':''}</p>}
      {current.aliases?.length>0&&<p className="atlas-meta">Also known as: {current.aliases.join(', ')}</p>}
      {current.alternatives?.length>0&&<div className="atlas-evidence"><strong>Other proposed locations</strong><ul>{current.alternatives.map((a,i)=><li key={i}>{a.site}</li>)}</ul><button className="btn btn-ghost atlas-no-print" type="button" onClick={()=>update({view:'map',bounds:fitPoints([current.point,...current.alternatives.map(a=>a.point)])},{url:true})}>Show candidates on map</button></div>}
      {current.alternative&&<div className="atlas-evidence"><strong>Chronology note</strong><p>{current.alternative}</p></div>}
      {current.interpretation&&<div className="atlas-evidence"><strong>Evidence & interpretation</strong><p>{current.interpretation}</p></div>}
      {current.catalog&&<p className="atlas-meta">{current.catalog}</p>}{current.location&&<p className="atlas-meta">{current.location}</p>}
      <section className="atlas-detail-section"><h3>Scripture</h3><div className="atlas-ref-links">{referenceLinks(current.refs).map(ref=><a key={ref.label} href={ref.url} target="_blank" rel="noopener noreferrer" title="Open Bible Study in a new tab">{ref.label} <ExternalLink size={12}/></a>)}</div></section>
      <section className="atlas-detail-section"><h3>Sources</h3>{current.source&&<a href={current.source} target="_blank" rel="noopener noreferrer">{current.id.endsWith('-region')?'Historical source':'OpenBible place identification'} <ExternalLink size={12}/></a>}{current.sources?.map(id=>{const s=SOURCES[id];return s?.url?<a key={id} href={s.url} target="_blank" rel="noopener noreferrer">{s.title} <ExternalLink size={12}/></a>:<span key={id}>{s?.title}</span>})}</section>
      <div className="atlas-detail-actions atlas-no-print">{current.type!=='place'&&relatedPlaces(current).length>0&&<button className="btn btn-secondary" type="button" onClick={()=>changeView('map')}><MapPin size={16}/>Show on map</button>}<CharacterContextButton reference={current.refs?.join("; ")} text={current.name} label="Related characters" hideIfEmpty/><StudyCaptureActions key={current.id} userId={user.id} capture={atlasCapture(current,window.location.origin)}/></div>
      <section className="atlas-detail-section atlas-no-print"><h3>Related atlas records</h3>{related.slice(0,8).map(r=><button key={r.id} className="atlas-related-link" type="button" onClick={()=>select(r.id,r.type==='event'?'timeline':r.type==='artifact'?'archaeology':'map',true)}><span>{r.name}<small>{recordType(r)}</small></span><ChevronRight size={15}/></button>)}{!related.length&&<p className="atlas-meta">No related curated records yet.</p>}</section>
      <section className="atlas-detail-section atlas-no-print"><h3>Your Library & Studies</h3>{!library?<p role="status">Looking for related resources…</p>:<>{library.errors.length>0&&<p role="alert">Some saved resources could not load. <button className="atlas-text-button" onClick={()=>setLibraryRetry(n=>n+1)}>Retry</button></p>}{relevantLibrary?.books.map(b=><a key={b.id} href={'/shelf/'+b.id} target="_blank" rel="noopener noreferrer">{b.title}<small>{b.author}</small></a>)}{relevantLibrary?.studies.map(s=><a key={s.id} href={'/studies/'+s.id} target="_blank" rel="noopener noreferrer">{s.title}<small>Study</small></a>)}{!relevantLibrary?.books.length&&!relevantLibrary?.studies.length&&<p className="atlas-meta">No matching catalog records.</p>}</>}<a href={'/search?type=Books&q='+encodeURIComponent(current.name)} target="_blank" rel="noreferrer">Search your Library <ExternalLink size={12}/></a><a href="/search?type=Books&q=atlas" target="_blank" rel="noreferrer">Find biblical atlases <ExternalLink size={12}/></a></section>
      </>:<div className="atlas-detail-empty"><MapPin size={30}/><h2>Explore the atlas</h2><p>Select a place, person, event or archaeological object to see its Scripture references and historical context.</p><p>Dates, regional markers and journey connections are illustrative where evidence is uncertain.</p></div>}
    </aside>
  </div>
  <footer className="atlas-method"><details><summary>Data sources & methodology</summary><p>Initial curated collection, not a complete Bible gazetteer. Physical geography is modern; regional markers are not ancient boundaries. Journey lines connect named stops schematically. Monarchic dates use a Thiele-based approximation, including proposed overlapping reigns. Relative chronology leaves disputed absolute dates unassigned.</p><p>OpenBible.info Biblical Geocoding Data, adapted under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>; physical geography from Natural Earth (public domain). Museum and academic sources appear on individual records.</p><a href={SOURCES.kings.url} target="_blank" rel="noreferrer">Monarchy chronology source</a></details><span>Bookmarks and saved views are stored on this device; Notes and Research Projects sync as usual.</span></footer>
 </div>
}
