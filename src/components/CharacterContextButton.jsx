import {useMemo,useState,useEffect,useRef} from 'react'
import {Users,ExternalLink,X} from 'lucide-react'
import {characterContext,characterUrl,charactersUrl,roleLabel} from '../lib/characterModel'
import '../screens/Characters.css'
export default function CharacterContextButton({reference='',text='',label='People in context',className='btn btn-secondary',hideIfEmpty=false}){
 const rows=useMemo(()=>characterContext(reference,text).slice(0,30),[reference,text])
 const [open,setOpen]=useState(false),dialog=useRef(null),trigger=useRef(null)
 useEffect(()=>{const d=dialog.current;if(open&&d&&!d.open)d.showModal();return()=>{if(d?.open)d.close()}},[open])
 const close=()=>{setOpen(false);requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}))}
 if(hideIfEmpty&&!rows.length)return null
 return <><button ref={trigger} className={className} aria-haspopup="dialog" type="button" onClick={()=>setOpen(true)}><Users size={16}/>{label}</button>{open&&<dialog className="character-context-dialog" ref={dialog} aria-label="Character Explorer context" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}><header><h2>Character Explorer</h2><button className="btn btn-icon" aria-label="Close character context" onClick={close}><X size={20}/></button></header><p className="char-muted">Suggested people based on curated passage references and names. A match does not prove the person is mentioned in the selected verse.</p><div className="char-context-list">{rows.length?rows.map(p=><a key={p.id} className="char-context-row" href={characterUrl(p)} target="_blank" rel="noopener noreferrer"><span><strong>{p.name}</strong><small>{roleLabel(p)} · {p.match}{p.ambiguous?' · ambiguous name':''}</small></span><ExternalLink size={14}/></a>):<p>No curated match yet. Open the full character gallery.</p>}</div><footer><a className="btn btn-primary" href={charactersUrl(reference)} target="_blank" rel="noopener noreferrer">Open Character Explorer <ExternalLink size={14}/></a><button className="btn btn-ghost" onClick={close}>Back to reading</button></footer></dialog>}</>
}
