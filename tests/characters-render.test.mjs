import test from 'node:test'
import assert from 'node:assert/strict'
import React,{act} from 'react'
import {createRoot} from 'react-dom/client'
import {MemoryRouter,Routes,Route} from 'react-router-dom'
import {parseHTML} from 'linkedom'
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {transformWithOxc} from 'vite'
test('character gallery, profile, favorites, comparison, relationships, historical links and AI capture render with actual React screen',async()=>{
 const base=fileURLToPath(new URL('..',import.meta.url)),tmp=mkdtempSync(join(base,'.character-ui-fixture-')),url=p=>pathToFileURL(join(base,p)).href
 try{
  writeFileSync(join(tmp,'mock.mjs'),`
   import React from 'react'
   export const useAuth=()=>({id:'fixture-owner'})
   export const atlasLibrary=async()=>({books:[],studies:[],errors:[]})
   export const loadCatalog=async()=>[]
   export const listProjects=async()=>[]
   export const listStudySessions=async()=>[]
   export const getStudySession=async()=>null
   export const saveStudySession=async()=>null
   export const loadPortrait=async()=>null
   export const savePortrait=async()=>null
   export const removePortrait=async()=>null
   export const requestCharacterPortrait=async()=>{throw Error('No provider configured')}
   export const calls=[],captures=[]
   export async function requestCharacterAI(body){calls.push(body);return {answer:'Read Kings alongside Chronicles.',mode:body.mode,model:'fixture'}}
   export const StudyReferenceProvider=({children})=>children
   export const StudyInline=({text})=>React.createElement('span',null,text)
   export default function StudyCaptureActions({capture}){return React.createElement('button',{onClick:()=>captures.push(capture)},'Save to Notes')}
  `)
  let source=readFileSync(join(base,'src/screens/Characters.jsx'),'utf8').replace(/^import ['"].*\.css['"]\s*$/gm,'')
  const imports={'../App':'./mock.mjs','../lib/characterModel':url('src/lib/characterModel.js'),'../lib/atlasModel':url('src/lib/atlasModel.js'),'../lib/preferences':url('src/lib/preferences.js'),'../lib/inductiveModel':url('src/lib/inductiveModel.js'),'../lib/atlasLibrary':'./mock.mjs','../lib/researchProjects':'./mock.mjs','../lib/studySessions':'./mock.mjs','../lib/studySessionModel':url('src/lib/studySessionModel.js'),'../lib/characterAI':'./mock.mjs','../components/StudyCaptureActions':'./mock.mjs','../components/StudyReferences':'./mock.mjs','../lib/bibleBookNames':url('src/lib/bibleBookNames.js')}
  for(const [a,b]of Object.entries(imports))source=source.replaceAll("'"+a+"'",JSON.stringify(b))
  writeFileSync(join(tmp,'chars.mjs'),(await transformWithOxc(source,'Characters.jsx',{jsx:{runtime:'automatic'}})).code)
  const {default:Characters}=await import(pathToFileURL(join(tmp,'chars.mjs')).href),{calls,captures}=await import(pathToFileURL(join(tmp,'mock.mjs')).href)
  const {window}=parseHTML('<html><body><div id="root"></div></body></html>')
  globalThis.window=window;globalThis.document=window.document;globalThis.IS_REACT_ACT_ENVIRONMENT=true
  const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)}
  Object.defineProperty(window,'location',{value:{origin:'https://example.test'},configurable:true})
  globalThis.requestAnimationFrame=f=>{f();return 1}
  const host=document.getElementById('root'),root=createRoot(host),h=React.createElement
  function button(label,scope=host){return [...scope.querySelectorAll('button')].find(b=>b.textContent.trim()===label||b.getAttribute('aria-label')===label)}
  async function click(b){assert.ok(b,'missing button');await act(async()=>b.dispatchEvent(new window.Event('click',{bubbles:true,cancelable:true})))}
  function mount(path){return h(MemoryRouter,{initialEntries:[path],key:path},h(Routes,null,h(Route,{path:'/characters',element:h(Characters)}),h(Route,{path:'/characters/:id',element:h(Characters)})))}
  try{
   await act(async()=>root.render(mount('/characters')))
   assert.equal(host.querySelectorAll('.char-person-card').length,36);assert.match(host.querySelector('.char-person-card h3').textContent,/Manasseh/)
   await click(button('Favorite Manasseh'));assert.ok(button('Unfavorite Manasseh'))
   const cards=[...host.querySelectorAll('.char-person-card')]
   await click(button('Compare',cards[0]));await click(button('Compare',cards[1]));await click(button('Compare selected'))
   assert.match(host.querySelector('.char-compare').textContent,/Manasseh/);assert.match(host.querySelector('.char-compare').textContent,/Hezekiah/)
   await click(button('Kings of Judah'))
   assert.equal(host.querySelectorAll('.char-person-card').length,20)
   await act(async()=>root.render(mount('/characters/judah-manasseh')))
   assert.equal(host.querySelector('h1').textContent,'Manasseh');assert.match(host.querySelector('.char-portrait-panel small').textContent,/AI-generated/)
   assert.match(host.querySelector('.char-hero a[href*="inductive"]').getAttribute('href'),/character=judah-manasseh/)
   await click(button('Relationships',host.querySelector('.char-tabs')))
   assert.match(host.querySelector('.char-family').textContent,/Hezekiah/);assert.match(host.querySelector('.char-family').textContent,/Josiah/)
   await click(button('History & geography',host.querySelector('.char-tabs')))
   assert.ok(host.querySelector('a[href*="/atlas?"]'))
   await click(button('AI companion',host.querySelector('.char-tabs')))
   assert.equal(calls.length,0)
   await act(async()=>host.querySelector('.char-assistant form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true})))
   assert.equal(calls.length,1);assert.equal(calls[0].character,'judah-manasseh')
   assert.match(host.querySelector('.char-ai-answer').textContent,/Read Kings alongside Chronicles/)
   await click(button('Save to Notes',host.querySelector('.char-ai-answer')))
   assert.match(captures[0].fields.body,/AI suggestion — unverified/)
   assert.match(captures[0].source.url,/characters\/judah-manasseh/)
  }finally{await act(async()=>root.unmount());delete globalThis.window;delete globalThis.document;delete globalThis.localStorage;delete globalThis.requestAnimationFrame;delete globalThis.IS_REACT_ACT_ENVIRONMENT}
 }finally{rmSync(tmp,{recursive:true,force:true})}
})
