import test from 'node:test'
import assert from 'node:assert/strict'
import React,{act} from 'react'
import {createRoot} from 'react-dom/client'
import {parseHTML} from 'linkedom'
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {transformWithOxc} from 'vite'

test('study previews use the preferred translation, preserve the study DOM, and navigate longer readings without routing',async()=>{
  const rootPath=fileURLToPath(new URL('..',import.meta.url))
  const tmp=mkdtempSync(join(rootPath,'.study-reference-fixture-'))
  const moduleUrl=path=>new URL(path,import.meta.url).href
  const source=readFileSync(new URL('../src/components/StudyReferences.jsx',import.meta.url),'utf8')
    .replace("'../lib/atlasModel'",JSON.stringify(moduleUrl('../src/lib/atlasModel.js')))
    .replace("'../lib/inductiveModel'",JSON.stringify(moduleUrl('../src/lib/inductiveModel.js')))
    .replace("'../lib/studyReferences'",JSON.stringify(moduleUrl('../src/lib/studyReferences.js')))
    .replace("'../lib/preferences'",JSON.stringify(moduleUrl('../src/lib/preferences.js')))
    .replace("'../lib/studyScripture'","'./scripture.mjs'")
    .replace("'../lib/translationCatalog'","'./catalog.mjs'")
    .replace("'../lib/studyCaptureModel'",JSON.stringify(moduleUrl('../src/lib/studyCaptureModel.js')))
    .replace("'../lib/bibleBookNames'",JSON.stringify(moduleUrl('../src/lib/bibleBookNames.js')))
    .replace("'../lib/verseCounts'",JSON.stringify(moduleUrl('../src/lib/verseCounts.js')))
    .replace("'./StudyCaptureActions'","'./capture.mjs'")
  const captureSource=readFileSync(new URL('../src/components/StudyCaptureActions.jsx',import.meta.url),'utf8')
    .replace("'../lib/studyCapture'","'./capture-data.mjs'")
    .replace("'../lib/researchProjects'","'./capture-data.mjs'")
  writeFileSync(join(tmp,'capture.mjs'),(await transformWithOxc(captureSource,'StudyCaptureActions.jsx',{jsx:{runtime:'automatic'}})).code)
  writeFileSync(join(tmp,'capture-data.mjs'),`
    export const saves=[],links=[]
    export async function saveStudyCapture(userId,capture){saves.push({userId,capture});return {id:'note-'+saves.length}}
    export async function listProjects(){return [{id:'p',title:'Manasseh'},{id:'archived',title:'Archived',archived_at:'date'}]}
    export async function linkStudyCapture(userId,projectIds,capture,note){links.push({userId,projectIds,capture,note})}
  `)
  writeFileSync(join(tmp,'scripture.mjs'),`
    export const calls=[]
    export async function fetchStudyChapter(translation,book,chapter){
      calls.push({translation,book,chapter})
      return {verses:Array.from({length:50},(_,i)=>({number:i+1,text:'Fixture '+translation+' '+chapter+':'+(i+1)})),copyright:'Fixture attribution'}
    }
    export const selectStudyVerses=(verses,page,whole=false)=>whole||page.whole?verses:verses.filter(v=>page.ranges.some(r=>v.number>=r.start&&v.number<=r.end))
  `)
  writeFileSync(join(tmp,'catalog.mjs'),`export const TRANSLATIONS=[{id:'NIV',short:'NIV'},{id:'BSB',short:'BSB'},{id:'ESV',short:'ESV'}]`)
  writeFileSync(join(tmp,'page.mjs'),(await transformWithOxc(source,'StudyReferences.jsx',{jsx:{runtime:'automatic'}})).code)
  const {StudyReferenceProvider,StudyInline,StudyReferenceScope}=await import(pathToFileURL(join(tmp,'page.mjs')).href)
  const {calls}=await import(pathToFileURL(join(tmp,'scripture.mjs')).href)
  const {saves,links}=await import(pathToFileURL(join(tmp,'capture-data.mjs')).href)
  const {window}=parseHTML('<html><body><div id="root"></div></body></html>')
  globalThis.window=window;globalThis.document=window.document;globalThis.IS_REACT_ACT_ENVIRONMENT=true
  globalThis.requestAnimationFrame=callback=>{callback();return 1}
  const dialogProto=Object.getPrototypeOf(document.createElement('dialog'))
  dialogProto.showModal=function(){this.setAttribute('open','')}
  dialogProto.close=function(){this.removeAttribute('open')}
  const host=document.getElementById('root'),root=createRoot(host)
  const h=React.createElement
  const button=text=>[...host.querySelectorAll('button')].find(b=>b.textContent.trim()===text)
  const click=async text=>{const b=button(text);assert.ok(b,text);await act(async()=>b.dispatchEvent(new window.Event('click',{bubbles:true})))}
  const content={sections:[{id:'sources',title:'References',blocks:[{type:'refs',items:['[2] A source that cites John 3:16 and https://example.org/source.']}]}]}
  const preferences={translation:'NIV',order:['NIV','BSB','ESV'],enabled:['NIV','BSB','ESV'],favorites:[]}
  try{
    await act(async()=>root.render(h(StudyReferenceProvider,{content,studyId:'fixture',userId:'user',studyTitle:'Fixture study',preferences},
      h('article',{id:'study'},h('textarea',{defaultValue:'Keep my answer'}),h(StudyReferenceScope,{sectionId:'body'},
        h(StudyInline,{text:'Read **John 3:16–20** and 2 Kings 15–16. See (15:1) and [2].'}))))))
    const original=host.querySelector('#study')
    const answer=original.querySelector('textarea')
    assert.equal(calls.length,0)
    assert.equal(button('John 3:16–20').closest('strong').textContent,'John 3:16–20')
    await click('John 3:16–20')
    assert.ok(host.querySelector('dialog[open]'))
    assert.equal(host.querySelector('.sd-reference-drawer'),null)
    assert.equal(host.querySelectorAll('.sd-reference-verses p').length,5)
    assert.deepEqual(calls[0],{translation:'NIV',book:'John',chapter:3})
    await click('Save to Notes')
    assert.equal(saves[0].capture.fields.ref,'John 3:16-20')
    assert.match(saves[0].capture.fields.body,/Fixture NIV 3:16/)
    assert.match(saves[0].capture.fields.resource_url,/studies\/fixture#body/)
    assert.equal(host.querySelector('dialog a[href="/notebook/note-1"]').getAttribute('target'),'_blank')
    await click('Read whole chapter')
    assert.ok(host.querySelector('.sd-reference-drawer'))
    assert.equal(host.querySelectorAll('.sd-reference-verses p').length,50)
    assert.equal(calls.length,1,'expanding uses the already loaded chapter')
    await click('Back to study')
    assert.equal(host.querySelector('dialog'),null)
    assert.equal(host.querySelector('#study'),original)
    assert.equal(original.querySelector('textarea'),answer)
    await click('2 Kings 15–16')
    assert.ok(host.querySelector('.sd-reference-drawer'))
    assert.match(host.querySelector('.sd-reference-verses h3').textContent,/2 Kings 15/)
    const next=host.querySelector('button[aria-label="Next chapter"]')
    await act(async()=>next.dispatchEvent(new window.Event('click',{bubbles:true})))
    assert.match(host.querySelector('.sd-reference-verses h3').textContent,/2 Kings 16/)
    assert.deepEqual(calls.slice(1).map(c=>c.chapter),[15,16])
    await click('Back to study')
    await click('15:1')
    assert.equal(host.querySelector('dialog h2').textContent,'2 Kings 15:1')
    await click('Back to study')
    await click('[2]')
    assert.match(host.querySelector('dialog').textContent,/A source that cites/)
    assert.equal(host.querySelector('dialog a[href="https://example.org/source"]').getAttribute('target'),'_blank')
    await click('Save to Notes')
    assert.equal(saves[1].capture.fields.note_type,'resource')
    assert.match(saves[1].capture.fields.body,/\[2\] A source/)
    await click('Add to Research Project')
    assert.equal(host.querySelectorAll('dialog .sd-capture-projects button').length,1)
    await click('Manasseh')
    await click('Add selected')
    assert.equal(saves.length,2,'linking a saved footnote reuses its note')
    assert.equal(links[0].note.id,'note-2')
    await click('John 3:16')
    assert.equal(host.querySelectorAll('.sd-reference-verses p').length,1)
    await click('Back to reference')
    assert.match(host.querySelector('dialog').textContent,/A source that cites/)
    await click('Back to study')
    assert.equal(host.querySelector('dialog'),null)
    assert.equal(host.querySelector('#study'),original)
    assert.equal(original.querySelector('textarea'),answer)
  }finally{
    await act(async()=>root.unmount());rmSync(tmp,{recursive:true,force:true})
    delete globalThis.requestAnimationFrame
  }
})
