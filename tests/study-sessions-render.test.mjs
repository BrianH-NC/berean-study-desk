import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {join} from 'node:path'
import React,{act} from 'react'
import {createRoot} from 'react-dom/client'
import {MemoryRouter} from 'react-router-dom'
import {parseHTML} from 'linkedom'
import {transformWithOxc} from 'vite'

// Mount the actual page with fixture data. The stub neither contacts Supabase
// nor rewrites the source or existing data. Tests also assert the original IDs.
test('Study Sessions page renders and archives/restores existing sessions without changing links',async()=>{
  const rootPath=fileURLToPath(new URL('..',import.meta.url))
  const tmp=mkdtempSync(join(rootPath,'.sessions-fixture-'))
  const model=new URL('../src/lib/studySessionModel.js',import.meta.url).href
  const src=readFileSync(new URL('../src/screens/StudySessions.jsx',import.meta.url),'utf8')
    .replace("'../App'","'./auth.mjs'")
    .replace("'../lib/studySessions'","'./service.mjs'")
    .replace("'../lib/studySessionModel'",JSON.stringify(model))
    .replace("'../lib/inductiveModel'",JSON.stringify(new URL('../src/lib/inductiveModel.js',import.meta.url).href))
    .replace("import './StudySessions.css'","")
    .replace("'../components/ResearchProjectActions'","'./project-actions.mjs'")
  writeFileSync(join(tmp,"project-actions.mjs"),"export const ProjectLinkButton = () => null")
  writeFileSync(join(tmp,'auth.mjs'),"export const useAuth = () => ({id:'fixture'})")
  writeFileSync(join(tmp,'service.mjs'),`
    import {sessionStateWithMeta} from ${JSON.stringify(model)}
    export let rows=[
      {id:'living-hope',title:'Living Hope',updated_at:'2026-12-27T10:00:00Z',state:{book:'1 Peter',chapter:1,verseRange:{start:3,end:12},translation:'BSB',noteId:'original-note',sermonId:'original-sermon'}},
      {id:'john',title:'John Study',updated_at:'2026-12-26T10:00:00Z',state:{book:'John',chapter:17,translation:'ESV'}}
    ]
    export async function listStudySessions(){return rows.slice()}
    export async function renameStudySession(user,row,title){const next={...row,title};rows=rows.map(r=>r.id===row.id?next:r);return next}
    export async function setStudySessionArchived(user,row,archived){const next={...row,state:sessionStateWithMeta(row,{archivedAt:archived?'2026-12-27T12:00:00Z':null})};rows=rows.map(r=>r.id===row.id?next:r);return next}
    export async function deleteStudySession(){throw Error('unexpected delete')}
  `)
  const {code}=await transformWithOxc(src,'StudySessions.jsx',{jsx:{runtime:'automatic'}})
  writeFileSync(join(tmp,'page.mjs'),code)
  const {default:StudySessions}=await import(pathToFileURL(join(tmp,'page.mjs')).href)
  const service=await import(pathToFileURL(join(tmp,'service.mjs')).href)
  const {window}=parseHTML('<html><body><div id="root"></div></body></html>')
  globalThis.window=window;globalThis.document=window.document;globalThis.IS_REACT_ACT_ENVIRONMENT=true
  const host=document.getElementById('root')
  const root=createRoot(host)
  const button = name => Array.from(host.querySelectorAll('button')).find(b=>b.getAttribute('aria-label')===name || b.textContent.trim()===name)
  try{
    await act(async()=>root.render(React.createElement(MemoryRouter,null,React.createElement(StudySessions))))
    assert.match(host.textContent,/Study Sessions/)
    assert.match(host.textContent,/1 Peter 1:3–12/)
    assert.equal(host.querySelector('a[href="/bible?session=living-hope"]').textContent.trim(),'Resume study')
    assert.ok(host.querySelector('a[href="/bible?study=new"]'))
    await act(async()=>button('Archive Living Hope').click())
    assert.equal(host.querySelector('a[href="/bible?session=living-hope"]'),null)
    await act(async()=>button('Archived (1)').click())
    assert.match(host.textContent,/Living Hope/)
    await act(async()=>button('Restore').click())
    assert.match(host.textContent,/No archived sessions/)
    await act(async()=>button('Active (2)').click())
    assert.ok(host.querySelector('a[href="/bible?session=living-hope"]'))
    assert.equal(service.rows[0].state.noteId,'original-note')
    assert.equal(service.rows[0].state.sermonId,'original-sermon')
    await act(async()=>button('Rename Living Hope').click())
    assert.equal(host.querySelector('.session-rename input').value, "Living Hope")
    await act(async()=>button('Cancel').click())
    assert.ok(host.querySelector('a[href="/bible?session=living-hope"]'))
  }finally{
    await act(async()=>root.unmount())
    rmSync(tmp,{recursive:true,force:true})
  }
})
