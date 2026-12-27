import {useMemo,useState} from 'react'
import {eventDate,timelineSpan,trackLayout,yearLabel} from '../lib/atlasModel'
const fmtTrack=t=>t.toLowerCase().replace(/[^a-z]+/g,'-')
export default function AtlasTimeline({events,period,selected,onSelect,relatedIds=[]}){
 const [zoom,setZoom]=useState(1)
 const span=useMemo(()=>timelineSpan(period,events),[period,events])
 const tracks=useMemo(()=>trackLayout(events,span),[events,span])
 const relative=events.filter(e=>e.start===null||e.end===null)
 const dated=events.filter(e=>e.start!==null&&e.end!==null).sort((a,b)=>a.start-b.start)
 const marks=span?Array.from({length:5},(_,i)=>Math.round(span[0]+(span[1]-span[0])*i/4)):[]
 return <div className="atlas-timeline">
   {span&&tracks.length>0&&<><div className="atlas-axis-note">Approximate chronology · overlapping reigns are intentional; select a bar for sources and alternate dates.</div>
   <div className="atlas-timeline-zoom atlas-no-print"><button className="btn btn-secondary" type="button" disabled={zoom<=1} onClick={()=>setZoom(v=>Math.max(1,v/1.5))}>Zoom out</button><button type="button" className="btn btn-secondary" disabled={zoom>=4} onClick={()=>setZoom(v=>Math.min(4,v*1.5))}>Zoom in</button><span>{Math.round(zoom*100)}%</span></div>
   <div className="atlas-timeline-scroll" tabIndex={0} aria-label="Chronological timeline, horizontally scrollable">
    <div className="atlas-timeline-chart" style={{width:Math.max(100,zoom*100)+'%',minWidth:680*zoom}}>
      <div className="atlas-time-axis"><span>Track</span><div>{marks.map((year,i)=><span key={i} style={{left:i*25+'%'}}>{yearLabel(year)}</span>)}</div></div>
      {tracks.map(track=><div className={'atlas-time-track track-'+fmtTrack(track.name)} key={track.name}><h3>{track.name}</h3><div className="atlas-time-lanes" style={{height:Math.max(1,track.lanes)*36+12}}>
       {[0,25,50,75,100].map(x=><i className="atlas-time-grid-line" style={{left:x+'%'}} key={x}/>)}
       {track.entries.map(({event:e,lane,left,width})=><button type="button" className={'atlas-time-bar'+(selected===e.id?' is-selected':'')+(relatedIds.includes(e.id)?' is-related':'')+(e.certainty==='anchored'?' is-anchored':'')} key={e.id} style={{left:left+'%',width:width+'%',top:lane*36+6}} title={e.name+' · '+eventDate(e)} aria-label={e.name+', '+eventDate(e)} aria-pressed={selected===e.id} onClick={()=>onSelect(e.id)}><span>{e.name}</span></button>)}
      </div></div>)}
    </div>
   </div></>}
   {relative.length>0&&<section className="atlas-relative"><h3>Relative chronology</h3><p>Ordered within the biblical narrative. Absolute dates are not assigned to these records.</p>{relative.map(e=><button className={'atlas-record-row'+(selected===e.id?' is-selected':'')} key={e.id} type="button" aria-pressed={selected===e.id} onClick={()=>onSelect(e.id)}><strong>{e.name}</strong><small>{e.refs[0]}</small></button>)}</section>}
   {dated.length>0&&<section className="atlas-dated-list"><h3>Chronological index</h3><div className="atlas-event-table"><table><thead><tr><th>Event / person</th><th>Track</th><th>Date</th></tr></thead><tbody>{dated.map(e=><tr key={e.id} className={selected===e.id?'is-selected':''}><td><button type="button" className="atlas-text-button" onClick={()=>onSelect(e.id)}>{e.name}</button></td><td>{e.track}</td><td>{eventDate(e)}</td></tr>)}</tbody></table></div></section>}
   {!events.length&&<p className="atlas-empty">No timeline records match the current filters.</p>}
 </div>
}
