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
test('Publishing Studio renders dashboard and actual editor, research, AI, publication and revision tabs',async()=>{
 const base=fileURLToPath(new URL('..',import.meta.url)),tmp=mkdtempSync(join(base,'.pub-ui-fixture-')),url=p=>pathToFileURL(join(base,p)).href
 try{
  writeFileSync(join(tmp,'mock.mjs'),`
   import React from 'react'
   import {newManuscript} from '${url('src/lib/publishingModel.js')}'
   export const useAuth=()=>({id:'fixture-owner'})
   const se={id:'series',title:'Rival Gods',template:'workbook',standards:'Read Scripture'}
   export const listSeries=async()=>[se]
   export const saveSeries=async(uid,row,input)=>({...input,id:'new-series'})
   const st={id:'original',title:'The Fallen Idol',series_id:'series',status:'ready',content:{sections:[{id:'s',title:'Historical Background',status:'done',blocks:[{type:'p',text:'Read 1 Samuel 5:1–5.'}]}]}}
   export const listStudies=async()=>[st]
   export const getStudy=async()=>st
   export const listProjects=async()=>[]
   export const getProject=async()=>({project:{},items:[],questions:[],evidence:[]})
   export const loadCatalog=async()=>[{title:'Saved note',body:'Evidence',url:'/notebook/a',kind:'note'}]
   export const loadLinkedResources=async()=>[]
   export const getStudySession=async()=>({})
   export const cloudAvailable=async()=>false
   let row={id:'draft',version:1,_local:true,document:newManuscript({study:st,series:se})}
   export const listManuscripts=async()=>[{id:row.id,title:row.document.title,series_id:'series',stage:row.document.status,archived:'false',_local:true}]
   export const getManuscript=async()=>row
   export const createManuscript=async()=>row
   export const saveManuscript=async(uid,old,document)=>{row={...old,version:old.version+1,document};return row}
   export const listRevisions=async()=>[]
   export const getRevision=async()=>null
   export const snapshot=async()=>{}
   export const downloadPublication=async()=>{}
   export const getRecovery=()=>null
   export const saveRecovery=()=>true
   export const clearRecovery=()=>{}
   export const calls=[]
   export const requestEditorial=async body=>{calls.push(body);return {answer:'Review the passage before making claims.',mode:body.mode}}
   export const StudyReferenceProvider=({children})=>children
   export const StudyReferenceScope=({children})=>children
   export const StudyInline=({text})=>React.createElement('span',null,text)
   export const StudyBlock=({block})=>React.createElement('p',null,block.text)
  `)
  let source=readFileSync(join(base,'src/screens/PublishingStudio.jsx'),'utf8').replace(/^import ['"].*\.css['"]\s*$/gm,'')
  const imports={'../App':'./mock.mjs','../lib/studies':'./mock.mjs','../lib/researchProjects':'./mock.mjs','../lib/studySessions':'./mock.mjs','../lib/publishingData':'./mock.mjs','../components/StudyReferences':'./mock.mjs','../components/StudyBlocks':'./mock.mjs','../lib/characterModel':url('src/lib/characterModel.js'),'../lib/atlasModel':url('src/lib/atlasModel.js'),'../lib/studyReferences':url('src/lib/studyReferences.js'),'../lib/preferences':url('src/lib/preferences.js'),'../lib/publishingModel':url('src/lib/publishingModel.js'),'../lib/publishingExport':url('src/lib/publishingExport.js'),'../../supabase/functions/_shared/studyTemplates.js':url('supabase/functions/_shared/studyTemplates.js')}
  for(const [a,b]of Object.entries(imports))source=source.replaceAll("'"+a+"'",JSON.stringify(b))
  writeFileSync(join(tmp,'studio.mjs'),(await transformWithOxc(source,'PublishingStudio.jsx',{jsx:{runtime:'automatic'}})).code)
  const {PublishingStudio,PublishingManuscript}=await import(pathToFileURL(join(tmp,'studio.mjs')).href),{calls}=await import(pathToFileURL(join(tmp,'mock.mjs')).href)
  const {window}=parseHTML('<html><body><div id="root"></div></body></html>')
  globalThis.window=window;globalThis.document=window.document;globalThis.IS_REACT_ACT_ENVIRONMENT=true;globalThis.confirm=()=>true
  Object.defineProperty(window,'location',{value:{origin:'https://example.test'},configurable:true})
  const host=document.getElementById('root'),root=createRoot(host),h=React.createElement
  function button(label){return [...host.querySelectorAll('button')].find(b=>b.textContent.trim()===label)}
  async function click(b){assert.ok(b,'missing expected button');await act(async()=>b.dispatchEvent(new window.Event('click',{bubbles:true,cancelable:true})))}
  function mount(path){return h(MemoryRouter,{initialEntries:[path],key:path},h(Routes,null,h(Route,{path:'/studies/studio',element:h(PublishingStudio)}),h(Route,{path:'/studies/studio/:id',element:h(PublishingManuscript)})))}
  try{
   await act(async()=>root.render(mount('/studies/studio')))
   assert.match(host.textContent,/Device-only review/);assert.match(host.textContent,/Rival Gods/);assert.match(host.textContent,/The Fallen Idol/)
   await click(button('New series'));assert.match(host.textContent,/Plan a new series/);await click(button('New manuscript'));assert.match(host.textContent,/Plan a new manuscript/)
   await act(async()=>root.render(mount('/studies/studio/draft')))
   assert.equal(host.querySelector('h1').textContent,'The Fallen Idol')
   await click(button('Reading preview'));assert.match(host.querySelector('.pub-reading').textContent,/Read 1 Samuel/)
   await click(button('Research'));assert.match(host.textContent,/Saved note/)
   await click(button('AI review'));assert.equal(calls.length,0)
   await act(async()=>host.querySelector('.pub-card form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true})))
   assert.equal(calls.length,1);assert.match(host.textContent,/Review the passage/)
   await click(button('Publish'));assert.match(host.textContent,/Booklet Printing Edition/);assert.match(host.textContent,/Digital Edition/);assert.equal(button('Archive publication bundle').disabled,true)
   await click(button('History'));assert.match(host.textContent,/No saved revisions/)
  }finally{await act(async()=>root.unmount());delete globalThis.window;delete globalThis.document;delete globalThis.confirm;delete globalThis.IS_REACT_ACT_ENVIRONMENT}
 }finally{rmSync(tmp,{recursive:true,force:true})}
})
