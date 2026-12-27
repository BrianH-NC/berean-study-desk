import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import React,{act} from 'react'
import {createRoot} from 'react-dom/client'
import {MemoryRouter} from 'react-router-dom'
import {parseHTML} from 'linkedom'
import {transformWithOxc} from 'vite'
import {makeInductive} from '../src/lib/inductiveModel.js'
import {preferencesFor} from '../src/lib/preferences.js'
test('actual guided workspace mounts, selects Scripture, captures evidence, advances stage, saves reliably, and requests AI only explicitly',async()=>{
 const base=fileURLToPath(new URL('..',import.meta.url)),tmp=mkdtempSync(join(base,'.inductive-fixture-')),url=p=>pathToFileURL(join(base,p)).href
 const compile=async(path,name,replacements={})=>{
  let source=readFileSync(join(base,path),'utf8').replace(/^import ['"].*\.css['"]\s*$/gm,'')
  for(const [from,to] of Object.entries(replacements))source=source.replaceAll("'"+from+"'",JSON.stringify(to))
  writeFileSync(join(tmp,name+'.mjs'),(await transformWithOxc(source,path,{jsx:{runtime:'automatic'}})).code)
 }
 const model=url('src/lib/inductiveModel.js'),sessionModel=url('src/lib/studySessionModel.js'),prefs=url('src/lib/preferences.js')
 try{
  writeFileSync(join(tmp,'mock.mjs'),`
   import {sessionStateForSave} from ${JSON.stringify(sessionModel)}
   export const writes=[],requests=[],notes=[],links=[]
   export const useAuth=()=>({id:'owner'})
   export const ProjectLinkButton=()=>null
   export const TRANSLATIONS=[{id:'BSB',name:'Berean Standard Bible',short:'BSB'},{id:'ESV',name:'English Standard Version',short:'ESV'}]
   export async function saveStudySession(user,row,title,patch){const next={...row,title,updated_at:'2026-12-27T19:15:'+String(writes.length).padStart(2,'0')+'.000Z',state:sessionStateForSave(row,patch)};writes.push({user,patch,next});return next}
   export async function getStudySession(){throw Error('fixture opens known row')}
   export async function loadChapterHighlights(){return {}}
   export async function highlightVerses(){}
   export async function clearVerseHighlights(){}
   export async function fetchStudyChapter(){return {verses:Array.from({length:20},(_,i)=>({number:i+1,text:'Fixture text '+(i+1)})),copyright:'Fixture attribution'}}
   export function selectStudyVerses(v,page){return v.filter(x=>page.ranges.some(r=>x.number>=r.start&&x.number<=r.end))}
   export async function listProjects(){return [{id:'p',title:'Research fixture'}]}
   export async function loadCatalog(){return []}
   export async function linkResources(){}
   export async function requestInductiveAI(body){requests.push(body);return {answer:'What do you notice?',mode:body.mode,stage:body.stage,model:'fixture-claude'}}
   export async function saveStudyCapture(user,capture){notes.push({user,capture});return {id:'note-2'}}
   export async function linkStudyCapture(user,projects,capture,note){links.push({user,projects,capture,note})}
   export async function promoteStudyQuestion(){return {id:'promoted'}}
   export async function addStudyPrayer(){return {existing:false}}
   export async function addStudyReview(){return {existing:false}}
   export function exportRecovery(){}
   export function downloadStudyMarkdown(){}
  `)
  writeFileSync(join(tmp,'word.mjs'),"import React from 'react'; export const StudyWords=({text})=>React.createElement('span',null,text);export default function WordStudy(){return null}")
  await compile('src/lib/useInductiveDraft.js','draft',{'./studySessions':'./mock.mjs','./studySessionModel':sessionModel,'./inductiveModel':model})
  await compile('src/components/InductiveReader.jsx','reader',{'../lib/translationCatalog':'./mock.mjs','../lib/preferences':prefs,'../lib/studyScripture':'./mock.mjs','../lib/studyReferences':url('src/lib/studyReferences.js'),'../lib/inductiveModel':model,'../lib/verseHighlights':'./mock.mjs','../lib/highlightPalette':url('src/lib/highlightPalette.js'),'../lib/studyHighlights':url('src/lib/studyHighlights.js'),'../lib/bibleBookNames':url('src/lib/bibleBookNames.js'),'./WordStudy':'./word.mjs'})
  await compile('src/components/InductiveResources.jsx','resources',{'../lib/characterModel':url('src/lib/characterModel.js'),'../lib/atlasModel':url('src/lib/atlasModel.js'),'../lib/inductiveModel':model,'../lib/researchProjects':'./mock.mjs','../lib/inductiveAI':'./mock.mjs','../lib/inductiveActions':'./mock.mjs','../lib/studyCapture':'./mock.mjs'})
  await compile('src/screens/InductiveStudy.jsx','workspace',{'../lib/characterModel':url('src/lib/characterModel.js'),'../App':'./mock.mjs','../lib/studySessions':'./mock.mjs','../lib/studySessionModel':sessionModel,'../lib/preferences':prefs,'../lib/translationCatalog':'./mock.mjs','../lib/researchProjectModel':url('src/lib/researchProjectModel.js'),'../lib/researchProjects':'./mock.mjs','../lib/inductiveModel':model,'../lib/studyReferences':url('src/lib/studyReferences.js'),'../lib/useInductiveDraft':'./draft.mjs','../lib/inductiveActions':'./mock.mjs','../components/ResearchProjectActions':'./mock.mjs','../components/InductiveReader':'./reader.mjs','../components/InductiveResources':'./resources.mjs'})
  const {InductiveWorkspace}=await import(pathToFileURL(join(tmp,'workspace.mjs')).href)
  const {writes,requests,notes}=await import(pathToFileURL(join(tmp,'mock.mjs')).href)
  const {window}=parseHTML('<html><body><div id="root"></div></body></html>')
  globalThis.window=window;globalThis.document=window.document;globalThis.IS_REACT_ACT_ENVIRONMENT=true
  const data=new Map();globalThis.localStorage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
  Object.defineProperty(window,'location',{value:{origin:'https://example.test'},configurable:true})
  Object.defineProperty(window,'localStorage',{value:globalThis.localStorage,configurable:true})
  globalThis.requestAnimationFrame=f=>{f();return 1};globalThis.confirm=()=>true
  const host=document.getElementById('root'),root=createRoot(host),h=React.createElement
  const state=makeInductive('1 Peter 1:3–12','BSB'),row={id:'00000000-0000-4000-8000-000000000001',title:'Living Hope',updated_at:'2026-12-27T18:15:00Z',state:{inductive:state,book:'John',chapter:17,noteId:'original-note',sermonId:'original-sermon',future:{a:1}}}
  const button=(label,scope=host)=>[...scope.querySelectorAll('button')].find(b=>b.textContent.trim()===label||b.getAttribute('aria-label')===label)
  async function click(b){assert.ok(b,'button exists');await act(async()=>b.dispatchEvent(new window.Event('click',{bubbles:true})))}
  try{
   await act(async()=>root.render(h(MemoryRouter,null,h(InductiveWorkspace,{user:{id:'owner'},initialRow:row,initialState:state,prefs:preferencesFor({})}))))
   assert.equal(host.querySelectorAll('.inductive-verse-number').length,10)
   assert.match(host.querySelector('.inductive-worksheet h2').textContent,/Observation/)
   assert.equal(requests.length,0)
   await click(button('Select verse 3'))
   await click(button('Add selection to evidence'))
   assert.match(host.querySelector('.inductive-finding h3').textContent,/1 Peter 1:3/)
   await click(button('Save finding to Notes'))
   assert.equal(notes.length,1);assert.match(notes[0].capture.fields.resource_url,/inductive\?session=/)
   assert.equal(writes[0].next.state.noteId,'original-note')
   assert.equal(writes[0].next.state.sermonId,'original-sermon')
   assert.deepEqual(writes[0].next.state.future,{a:1})
   await click(button('Complete & next'))
   assert.match(host.querySelector('.inductive-worksheet h2').textContent,/Historical Context/)
   await click(button('AI companion'))
   assert.equal(requests.length,0)
   // submit the actual form, just like clicking its submit button in a browser
   await act(async()=>host.querySelector('.inductive-assistant form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true})))
   assert.equal(requests.length,1);assert.equal(requests[0].mode,'guide');assert.equal(requests[0].includeFindings,false)
   assert.match(host.querySelector('.inductive-ai-answer').textContent,/What do you notice\?/)
   await click(button('Save suggestion to evidence'))
   assert.match(host.querySelector('.inductive-finding').textContent,/AI suggestion \(unverified\)/)
   await click(button('Save now'))
   assert.equal(writes.at(-1).next.state.inductive.stages.observation.status,'complete')
   assert.equal(writes.at(-1).next.state.inductive.evidence.length,2)
   assert.equal(writes.at(-1).next.state.book,'John')
   assert.equal(data.size,0,'saved drafts are cleared')
   const {readInductiveRecovery}=await import(pathToFileURL(join(tmp,'draft.mjs')).href)
   const latest=writes.at(-1).next
   await click(button('Complete & next'))
   const recovered=readInductiveRecovery('owner',latest,globalThis.localStorage)
   assert.equal(recovered.conflict,false)
   assert.equal(recovered.state.stage,'interpretation')
   assert.equal(readInductiveRecovery('owner',{...latest,updated_at:'newer-account-version'},globalThis.localStorage).conflict,true)
   assert.equal(readInductiveRecovery('other-owner',latest,globalThis.localStorage),null)
  }finally{await act(async()=>root.unmount());delete globalThis.window;delete globalThis.document;delete globalThis.localStorage;delete globalThis.IS_REACT_ACT_ENVIRONMENT;delete globalThis.requestAnimationFrame;delete globalThis.confirm}
 }finally{rmSync(tmp,{recursive:true,force:true})}
})
