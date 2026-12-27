import {useRef,useMemo} from 'react'
import {Minus,Plus,LocateFixed,ChevronUp,ChevronDown,ChevronLeft,ChevronRight} from 'lucide-react'
import geography from '../data/atlas/physical.json'
import {clampBounds,zoomBounds,findPlace,CERTAINTY,ROUTES} from '../lib/atlasModel'
const Y=1.25
const xy=([lon,lat])=>[lon,-lat*Y]
const path=points=>points.map((p,i)=>(i?'L':'M')+xy(p).join(' ')).join(' ')
const polygon=poly=>poly.map(r=>path(r)+' Z').join(' ')
const LAND=geography.land.map(polygon),LAKES=geography.lakes.map(polygon),RIVERS=geography.rivers.map(r=>({...r,d:path(r.points)}))
const WATER_LABELS=[['Mediterranean Sea',28.9,32.1],['Red Sea',34.5,26.6],['Black Sea',34,43.1],['Persian Gulf',50.2,26.9]]
const outside=(point,[l,b,r,t])=>point[0]<l||point[0]>r||point[1]<b||point[1]>t
export default function AtlasMap({places,artifacts=[],selected,highlights=[],layers,bounds,onBounds,onSelect,routeId,onReset,compact=false}){
 const drag=useRef(null),svg=useRef(null)
 const [l,b,r,t]=bounds,w=r-l,h=(t-b)*Y
 const font=Math.max(.035,w*.021),radius=w*.009
 const highlighted=new Set(highlights)
 const route=ROUTES.find(r=>r.id===routeId)
 const routePoints=route?.places.map(findPlace).filter(Boolean).map(p=>p.point)||[]
 const markers=useMemo(()=>places.filter(p=>layers[p.kind]||p.id===selected||highlights.includes(p.id)),[places,layers,selected,highlights])
 const visible=markers.filter(p=>!outside(p.point,bounds))
 const priority=[...visible].sort((a,b)=>Number(b.id===selected||highlighted.has(b.id))-Number(a.id===selected||highlighted.has(a.id))||Number(b.kind==='region')-Number(a.kind==='region'))
 // Avoid overlapping labels; all pins remain clickable and have a text list.
 const labels=new Set(),occupied=[]
 for(const p of priority){
   const [x,y]=xy(p.point),width=p.name.length*font*.51
   const rect=[x+radius*1.3,y-font*1.05,x+radius*1.3+width,y+font*.25]
   if(p.id===selected||highlighted.has(p.id)||(!occupied.some(q=>rect[0]<q[2]&&rect[2]>q[0]&&rect[1]<q[3]&&rect[3]>q[1]))){labels.add(p.id);occupied.push(rect)}
 }
 const pan=(dx,dy)=>onBounds(clampBounds([l+dx,b+dy,r+dx,t+dy]))
 function start(e){if(e.button!==0||e.target.closest?.('[data-pin]'))return;const rect=svg.current.getBoundingClientRect();drag.current={id:e.pointerId,start:[e.clientX,e.clientY],bounds,scale:Math.max(w/rect.width,h/rect.height)};e.currentTarget.setPointerCapture?.(e.pointerId)}
 function move(e){const d=drag.current;if(!d||d.id!==e.pointerId)return;const dx=(d.start[0]-e.clientX)*d.scale,dy=(e.clientY-d.start[1])*d.scale/Y;onBounds(clampBounds([d.bounds[0]+dx,d.bounds[1]+dy,d.bounds[2]+dx,d.bounds[3]+dy]))}
 function stop(e){if(drag.current?.id===e.pointerId)drag.current=null}
 const selectKey=(e,id)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(id)}}
 return <figure className={'atlas-map'+(compact?' atlas-map-compact':'')}>
   <div className="atlas-map-surface">
     <svg ref={svg} viewBox={l+' '+(-t*Y)+' '+w+' '+h} role="group" aria-label="Interactive biblical geography map. Select a labeled marker or use the location list." onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop}>
       <rect x="8" y={-45*Y} width="44" height={22*Y} className="atlas-water"/>
       <g className="atlas-land">{LAND.map((d,i)=><path key={i} d={d} fillRule="evenodd" vectorEffect="non-scaling-stroke"/>)}</g>
       <g className="atlas-lakes">{LAKES.map((d,i)=><path key={i} d={d} fillRule="evenodd"/>)}</g>
       {layers.river&&<g className="atlas-rivers">{RIVERS.map((river,i)=><path key={i} d={river.d} fill="none" vectorEffect="non-scaling-stroke"><title>{river.name||'River'}</title></path>)}</g>}
       <g className="atlas-water-labels" fontSize={font*1.1}>{WATER_LABELS.filter(([,x,y])=>!outside([x,y],bounds)).map(([name,x,y])=><text key={name} x={x} y={-y*Y} textAnchor="middle">{name}</text>)}</g>
       {layers.journey&&routePoints.length>1&&<path className="atlas-route-line" d={path(routePoints)} fill="none" vectorEffect="non-scaling-stroke"><title>{route.name}: schematic connection of selected named stops</title></path>}
       {[...visible].sort((a,b)=>Number(a.id===selected||highlighted.has(a.id))-Number(b.id===selected||highlighted.has(b.id))).map(p=>{const [x,y]=xy(p.point),active=p.id===selected||highlighted.has(p.id),isRegion=p.kind==='region',uncertain=p.certainty==='disputed'||p.certainty==='probable';return <g key={p.id} data-pin tabIndex={0} role="button" aria-label={p.name+', '+CERTAINTY[p.certainty]} aria-pressed={p.id===selected} className={'atlas-pin '+p.kind+(active?' is-selected':'')+(uncertain?' is-uncertain':'')} onClick={()=>onSelect(p.id)} onKeyDown={e=>selectKey(e,p.id)}>
         <title>{p.name} · {CERTAINTY[p.certainty]}</title>
         <circle cx={x} cy={y} r={radius*2.4} fill="transparent" stroke="none"/>
         {isRegion?<circle className="atlas-pin-region" cx={x} cy={y} r={radius*1.5} vectorEffect="non-scaling-stroke"/>:<circle className="atlas-pin-dot" cx={x} cy={y} r={radius*(active?1.3:1)} vectorEffect="non-scaling-stroke"/>}
         {labels.has(p.id)&&<text x={x+radius*1.35} y={y+font*.24} fontSize={font*(active?1.08:1)} className="atlas-map-label">{p.name}</text>}
       </g>})}
       {layers.artifact&&artifacts.flatMap(a=>{const p=findPlace(a.place);if(!p||outside(p.point,bounds))return [];const [x,y]=xy(p.point);return [<g key={a.id} data-pin role="button" tabIndex={0} aria-label={a.name+' archaeology'} aria-pressed={selected===a.id} className="atlas-artifact-pin" onClick={()=>onSelect(a.id)} onKeyDown={e=>selectKey(e,a.id)}><title>{a.name}</title><rect x={x-radius*.25} y={y-radius*2.8} width={radius*1.5} height={radius*1.5} rx={radius*.12} vectorEffect="non-scaling-stroke"/></g>]})}
       {selected&&findPlace(selected)?.alternatives?.map((p,i)=>{if(outside(p.point,bounds))return null;const [x,y]=xy(p.point);return <g key={i} className="atlas-alternative"><circle cx={x} cy={y} r={radius} vectorEffect="non-scaling-stroke"/><title>Candidate: {p.site}</title></g>})}
     </svg>
     <div className="atlas-map-controls atlas-no-print" aria-label="Map controls">
       <button type="button" className="btn btn-icon" aria-label="Zoom in" onClick={()=>onBounds(zoomBounds(bounds,.68))}><Plus size={18}/></button>
       <button type="button" className="btn btn-icon" aria-label="Zoom out" onClick={()=>onBounds(zoomBounds(bounds,1.47))}><Minus size={18}/></button>
       <button type="button" className="btn btn-icon" aria-label="Reset map extent" onClick={onReset}><LocateFixed size={18}/></button>
     </div>
     {!compact&&<div className="atlas-map-pan atlas-no-print" aria-label="Pan map"><button type="button" className="btn btn-icon" onClick={()=>pan(0,(t-b)*.22)} aria-label="Pan north"><ChevronUp size={16}/></button><div><button type="button" className="btn btn-icon" onClick={()=>pan(-w*.22,0)} aria-label="Pan west"><ChevronLeft size={16}/></button><button type="button" className="btn btn-icon" onClick={()=>pan(w*.22,0)} aria-label="Pan east"><ChevronRight size={16}/></button></div><button type="button" className="btn btn-icon" onClick={()=>pan(0,-(t-b)*.22)} aria-label="Pan south"><ChevronDown size={16}/></button></div>}
     <div className="atlas-north" aria-hidden="true">N ↑</div>
   </div>
   <figcaption><span><i className="atlas-legend-dot"/> City <i className="atlas-legend-region"/> Region <i className="atlas-legend-uncertain"/> Uncertain <i className="atlas-legend-artifact"/> Archaeology</span><span>Modern physical geography · <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a> · <a href="https://www.openbible.info/geo/" target="_blank" rel="noreferrer">OpenBible.info (CC BY 4.0)</a></span>{route&&layers.journey&&<strong>Dashed route: selected named stations, not an exact road or sailing course.</strong>}</figcaption>
 </figure>
}
