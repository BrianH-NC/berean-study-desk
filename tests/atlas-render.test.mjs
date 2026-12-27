import test from 'node:test'
import assert from 'node:assert/strict'
import React,{act,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {parseHTML} from 'linkedom'
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {transformWithOxc} from 'vite'

test('Atlas workspace renders map, synchronized chronology, archaeology, capture, and reader context',async()=>{
 const base=fileURLToPath(new URL('..',import.meta.url))
 const tmp=mkdtempSync(join(base,'.atlas-fixture-'))
 const url=p=>pathToFileURL(join(base,p)).href
 const compile=async (path,name,replacements={})=>{
   let source=readFileSync(join(base,path),'utf8')
   source=source.replace(/^import ['"].*\.css['"]\s*$/gm,'')
   for(const [from,to] of Object.entries(replacements))source=source.replaceAll("'"+from+"'",JSON.stringify(to))
   writeFileSync(join(tmp,name+'.mjs'),(await transformWithOxc(source,path,{jsx:{runtime:'automatic'}})).code)
 }
 try{
   const model=url('src/lib/atlasModel.js')
   writeFileSync(join(tmp,'mock.mjs'),`
     export const captures=[],links=[]
     export const useAuth=()=>({id:'fixture-user'})
     export const atlasLibrary=async()=>({books:[],studies:[],errors:[]})
     export const relatedAtlasLibrary=()=>({books:[],studies:[]})
     export const listProjects=async()=>[{id:'p1',title:'Kingdom Study'},{id:'p2',title:'Archived',archived_at:'date'}]
     export const saveStudyCapture=async(userId,capture)=>{captures.push({userId,capture});return {id:'note-1'}}
     export const linkStudyCapture=async(userId,projectIds,capture,note)=>{links.push({userId,projectIds,capture,note})}
   `)
   writeFileSync(join(tmp,'physical.mjs'),'export default '+readFileSync(join(base,'src/data/atlas/physical.json'),'utf8'))
   await compile('src/components/AtlasMap.jsx','map',{'../lib/atlasModel':model,'../data/atlas/physical.json':'./physical.mjs'})
   await compile('src/components/AtlasTimeline.jsx','timeline',{'../lib/atlasModel':model})
   await compile('src/components/AtlasContextButton.jsx','context',{'../lib/atlasModel':model})
   await compile('src/components/StudyCaptureActions.jsx','capture',{'../lib/studyCapture':'./mock.mjs','../lib/researchProjects':'./mock.mjs'})
   await compile('src/components/CharacterContextButton.jsx','charcontext',{'../lib/characterModel':url('src/lib/characterModel.js')})
   await compile('src/screens/Atlas.jsx','atlas',{'../components/CharacterContextButton':'./charcontext.mjs','../App':'./mock.mjs','../components/AtlasMap':'./map.mjs','../components/AtlasTimeline':'./timeline.mjs','../components/StudyCaptureActions':'./capture.mjs','../lib/atlasLibrary':'./mock.mjs','../lib/atlasModel':model})
   const {AtlasWorkspace}=await import(pathToFileURL(join(tmp,'atlas.mjs')))
   const {default:AtlasContextButton}=await import(pathToFileURL(join(tmp,'context.mjs')))
   const {captures,links}=await import(pathToFileURL(join(tmp,'mock.mjs')))
   const {window}=parseHTML('<html><body><div id="root"></div></body></html>')
   globalThis.window=window;globalThis.document=window.document;globalThis.IS_REACT_ACT_ENVIRONMENT=true
   const data=new Map()
   globalThis.localStorage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)}
   Object.defineProperty(window,'localStorage',{value:globalThis.localStorage,configurable:true})
   Object.defineProperty(window,'location',{value:{origin:'https://example.test'},configurable:true})
   window.matchMedia=()=>({matches:false})
   globalThis.requestAnimationFrame=f=>{f();return 1}
   const proto=Object.getPrototypeOf(document.createElement('dialog'))
   proto.showModal=function(){this.setAttribute('open','')}
   proto.close=function(){this.removeAttribute('open')}
   const host=document.getElementById('root'),root=createRoot(host),h=React.createElement
   const button=(text,scope=host)=>[...scope.querySelectorAll('button')].find(b=>b.textContent.trim()===text)
   async function click(el){assert.ok(el,'button exists');await act(async()=>el.dispatchEvent(new window.Event('click',{bubbles:true})))}
   function Fixture(){const [params,setParams]=useState(new URLSearchParams('period=divided&view=map&item=jerusalem'));return h(React.Fragment,null,h('textarea',{id:'reader',defaultValue:'Preserve this study'}),h(AtlasContextButton,{reference:'2 Chronicles 26',label:'Historical context'}),h(AtlasWorkspace,{user:{id:'fixture-user'},params,setParams}))}
   try{
     await act(async()=>root.render(h(Fixture)))
     assert.equal(host.querySelector('.atlas-detail h2').textContent,'Jerusalem')
     assert.ok(host.querySelector('.atlas-map svg .atlas-land path'))
     assert.ok(host.querySelector('.atlas-map svg [data-pin]'))
     const initialBounds=host.querySelector('.atlas-map svg').getAttribute('viewBox')
     await click(host.querySelector('[aria-label="Zoom in"]'))
     assert.notEqual(host.querySelector('.atlas-map svg').getAttribute('viewBox'),initialBounds)
     await click(host.querySelector('[aria-label="Bookmark Jerusalem"]'))
     assert.ok(host.querySelector('[aria-label="Remove bookmark for Jerusalem"]'))
     await click(button('Save to Notes',host.querySelector('.atlas-detail')))
     assert.equal(captures.length,1)
     assert.match(captures[0].capture.fields.resource_url,/atlas\?/)
     assert.equal(captures[0].userId,'fixture-user')
     await click(button('Add to Research Project',host.querySelector('.atlas-detail')))
     await click(button('Kingdom Study'))
     await click(button('Add selected'))
     assert.equal(links[0].note.id,'note-1')
     assert.equal(captures.length,1)
     await click(button('Timeline',host.querySelector('.atlas-tabs')))
     assert.ok(host.querySelector('.track-judah'))
     assert.ok(host.querySelector('.track-israel'))
     const uzziah=host.querySelector('.atlas-time-bar[aria-label^="Uzziah,"]')
     await click(uzziah)
     assert.equal(host.querySelector('.atlas-detail h2').textContent,'Uzziah')
     await click(button('Show on atlas'))
     assert.ok(host.querySelector('.atlas-pin.is-selected'))
     await click(button('Archaeology',host.querySelector('.atlas-tabs')))
     const card=host.querySelector('.atlas-artifact-card')
     assert.ok(card)
     const artifact=card.querySelector('strong').textContent
     await click(card)
     assert.equal(host.querySelector('.atlas-detail h2').textContent,artifact)
     assert.ok(host.querySelector('.atlas-detail-section a[target="_blank"]'))
     const original=host.querySelector('#reader')
     await click(button('Historical context'))
     assert.ok(host.querySelector('.atlas-context-dialog[open]'))
     assert.ok([...host.querySelectorAll('.atlas-context-row')].some(a=>a.textContent.includes('Uzziah')))
     assert.ok([...host.querySelectorAll('.atlas-context-row')].every(a=>a.target==='_blank'))
     await click(button('Back to reading'))
     assert.equal(host.querySelector('.atlas-context-dialog'),null)
     assert.equal(host.querySelector('#reader'),original)
   }finally{await act(async()=>root.unmount());delete globalThis.window;delete globalThis.document;delete globalThis.localStorage;delete globalThis.requestAnimationFrame;delete globalThis.IS_REACT_ACT_ENVIRONMENT}
 }finally{rmSync(tmp,{recursive:true,force:true})}
})
