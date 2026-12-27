import {useMemo,useRef,useState,useEffect} from 'react'
import { MapPin,Clock,Landmark,ExternalLink,X } from 'lucide-react'
import {atlasContextRecords,atlasContextUrl,recordUrl,CERTAINTY} from '../lib/atlasModel'
import '../screens/Atlas.css'
export default function AtlasContextButton({reference='',text='',view='map',label='Atlas & Timeline',className='btn btn-secondary',hideIfEmpty=false}){
 const [open,setOpen]=useState(false),dialog=useRef(null),trigger=useRef(null)
 const records=useMemo(()=>atlasContextRecords(reference,text),[reference,text])
 const ordered=useMemo(()=>[...records].sort((a,b)=>Number(b.type===(view==='timeline'?'event':view==='archaeology'?'artifact':'place'))-Number(a.type===(view==='timeline'?'event':view==='archaeology'?'artifact':'place'))),[records,view])
 useEffect(()=>{const d=dialog.current;if(open&&d&&!d.open)d.showModal();return()=>{if(d?.open)d.close()}},[open])
 const close=()=>{setOpen(false);requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}))}
 if(hideIfEmpty&&!records.length)return null
 const Icon=view==='timeline'?Clock:view==='archaeology'?Landmark:MapPin
 return <><button type="button" ref={trigger} className={className} onClick={()=>setOpen(true)} aria-haspopup="dialog"><Icon size={17} aria-hidden="true"/>{label}</button>{open&&<dialog ref={dialog} className="atlas-context-dialog" aria-label="Biblical historical context" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
   <header><div><h2>Atlas & Timeline</h2>{reference&&<p>{reference.length>120?reference.slice(0,117)+'…':reference}</p>}</div><button type="button" className="btn btn-icon btn-ghost" onClick={close} aria-label="Close historical context"><X size={20}/></button></header>
   <div className="atlas-context-body">
     {ordered.length===0?<p>No curated records match this passage yet. Explore the atlas by period or location.</p>:ordered.map(r=><a className="atlas-context-row" href={recordUrl(r,{ref:reference.length<500?reference:''})} key={r.id} target="_blank" rel="noopener noreferrer"><span><strong>{r.name}</strong><small>{r.type==='place'?'Place':r.type==='event'?r.track:r.kind} · {r.match==='name'?'Possible name match':CERTAINTY[r.certainty]}</small></span><ExternalLink size={15}/></a>)}
   </div>
   <footer><a className="btn btn-primary" href={atlasContextUrl(reference.length<500?reference:'',view)} target="_blank" rel="noopener noreferrer">Open full atlas (new tab) <ExternalLink size={16}/></a><button type="button" className="btn btn-ghost" onClick={close}>Back to reading</button></footer>
 </dialog>}</>
}
