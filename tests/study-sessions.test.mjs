import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sessionWorkspaceChanged, sessionStateForSave, sessionStateWithMeta, sessionPassage, sessionTranslations, visibleStudySessions, sessionUrl, NEW_SESSION_URL, isArchivedSession } from '../src/lib/studySessionModel.js'

const older = {
  id: 'old', user_id: 'user', title: 'Living Hope', updated_at: '2026-12-01T00:00:00Z',
  state: { book: '1 Peter', chapter: 1, verseRange: { start: 3, end: 12 }, translation: 'BSB', parallel: true, compare: ['BSB', 'ESV'], commentaryId: 'commentary', noteId: 'note-one', sermonId: 'sermon-one', unknown: { future: true } },
}
const later = { id: 'later', user_id: 'user', title: 'John Study', updated_at: '2026-12-02T00:00:00Z', state: {book:'John', chapter:17, translation:'ESV'} }

test('all old sessions are active and resume the original row; links and reader choices remain intact', () => {
  assert.equal(isArchivedSession(older), false)
  assert.equal(sessionPassage(older), '1 Peter 1:3–12')
  assert.deepEqual(sessionTranslations(older), ['BSB','ESV'])
  assert.equal(sessionUrl(older), '/bible?session=old')
  assert.equal(NEW_SESSION_URL, '/bible?study=new')
  assert.equal(visibleStudySessions([older, later])[0], later)
  assert.equal(visibleStudySessions([older, later], { query: '1 peter 1:3' })[0], older)
  assert.equal(visibleStudySessions([older, later], { sort: 'title' })[0], later)
})

test('archive and restore are reversible; neither operation rewrites existing choices or associations', () => {
  const archived = {...older,state:sessionStateWithMeta(older,{archivedAt:'2026-12-27T00:00:00Z'})}
  assert.equal(isArchivedSession(archived), true)
  assert.deepEqual(visibleStudySessions([archived,later]), [later])
  assert.deepEqual(visibleStudySessions([archived,later],{archived:true}), [archived])
  const restored = {...archived,state:sessionStateWithMeta(archived,{archivedAt:null})}
  assert.deepEqual(visibleStudySessions([restored,later]), [later, restored])
  const {sessionMeta, ...original} = restored.state
  assert.deepEqual(original, older.state)
  assert.equal(sessionMeta.lastOpenedAt, older.updated_at)
  assert.equal(older.state.sessionMeta, undefined)
})

test('opening an older session makes it first; renaming and archiving do not falsify recency', () => {
  const reopened = {...older,state:sessionStateWithMeta(older,{lastOpenedAt:'2026-12-27T00:00:01Z'})}
  assert.deepEqual(visibleStudySessions([later,reopened]), [reopened,later])
  const renamed = {...reopened,title:'New title',updated_at:'2026-12-27T00:00:02Z',state:sessionStateWithMeta(reopened,{})}
  assert.equal(renamed.state.sessionMeta.lastOpenedAt, reopened.state.sessionMeta.lastOpenedAt)
})

test('saving a session retains management metadata and future state keys, updating the requested workspace only', () => {
  const archived = {...older,state:sessionStateWithMeta(older,{archivedAt:'2026-12-27T00:00:00Z'})}
  const state = sessionStateForSave(archived,{book:'1 Peter',chapter:2},'2026-12-27T00:00:02Z')
  assert.deepEqual(state.unknown, older.state.unknown)
  assert.equal(state.noteId, 'note-one')
  assert.equal(state.sermonId, 'sermon-one')
  assert.equal(state.chapter, 2)
  assert.equal(state.sessionMeta.archivedAt, archived.state.sessionMeta.archivedAt)
  assert.equal(state.sessionMeta.lastOpenedAt,'2026-12-27T00:00:02Z')
  assert.equal(sessionWorkspaceChanged({book:'1 Peter', chapter:2},state), false)
  assert.equal(sessionWorkspaceChanged({book:'1 Peter', chapter:3},state), true)
})

// Exercise actual data access using an in-memory Supabase-shaped client, not production.
const source = readFileSync(new URL('../src/lib/studySessions.js',import.meta.url),'utf8')
  .replace("import { supabase } from './supabase'",'const supabase = globalThis.__sessionTestClient')
  .replace("'./studySessionModel'",JSON.stringify(new URL('../src/lib/studySessionModel.js',import.meta.url).href))
const db = new Map([['old', structuredClone(older)], ['later', structuredClone(later)]])
let writes = 0
globalThis.__sessionTestClient = {
  from(table) {
    assert.equal(table, 'study_sessions')
    let action='select', values, predicates=[]
    const query = {
      select(){return query}, eq(k,v){predicates.push([k,v]);return query},
      update(v){action='update';values=v;return query}, delete(){action='delete';return query},
      insert(v){action='insert';values=v;return query},
      async maybeSingle(){
        if(action==='insert') {const row={id:'new', ...values};db.set(row.id,row);writes++;return {data:structuredClone(row)}}
        const row=[...db.values()].find(r=>predicates.every(([k,v])=>r[k]===v))
        if(!row)return {data:null}
        if(action==='update'){const next={...row,...values};db.set(row.id,next);writes++;return {data:structuredClone(next)}}
        return {data:structuredClone(row)}
      },
      then(resolve,reject){
        const row=[...db.values()].find(r=>predicates.every(([k,v])=>r[k]===v))
        if(action==='delete'&&row){db.delete(row.id);writes++;return Promise.resolve({data:[{id:row.id}]}).then(resolve,reject)}
        return Promise.resolve({data:[]}).then(resolve,reject)
      }
    };return query
  }
}
const service=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))

test('actual service changes require matching owner and optimistic timestamp; no note or sermon is modified',async()=>{
  const row=await service.markStudySessionOpened('user',older)
  assert.equal(row.state.noteId,older.state.noteId)
  const priorWrites=writes
  await assert.rejects(service.renameStudySession('other',row,'Not allowed'),/changed elsewhere/)
  await assert.rejects(service.saveStudySession('user',older,'Stale',older.state),/changed elsewhere/)
  assert.equal(writes,priorWrites)
  const renamed=await service.renameStudySession('user',row,'Renamed')
  const archived=await service.setStudySessionArchived('user',renamed,true)
  const restored=await service.setStudySessionArchived('user',archived,false)
  assert.equal(restored.title,'Renamed')
  assert.equal(restored.id,older.id)
  assert.deepEqual(restored.state.unknown,older.state.unknown)
  assert.equal(restored.state.noteId,older.state.noteId)
  assert.equal(restored.state.sermonId,older.state.sermonId)
  assert.equal(isArchivedSession(restored),false)
  await assert.rejects(service.deleteStudySession('user',row),/changed elsewhere/)
  assert.ok(db.has('old'))
  const created=await service.saveStudySession('user',null,'New session',{book:'John',chapter:17})
  assert.equal(created.user_id,'user')
  assert.equal(created.state.book,'John')
})

test('main navigation, mobile More, Bible direct actions, Today and legacy URLs all use existing sessions',()=>{
  const read = p => readFileSync(new URL('../'+p,import.meta.url),'utf8')
  const sidebar=read('src/components/Sidebar.jsx')
  assert.match(sidebar,/to: '\/bible', label: 'Bible'[^\n]*\n\s*\{ to: '\/research-projects', label: 'Research Projects'[^\n]*\n\s*\{ to: '\/study-sessions', label: 'Study Sessions'/)
  assert.match(sidebar,/mobileMore = \[\.\.\.\['\/research-projects', '\/study-sessions', '\/sermons', '\/shelf', '\/atlas', '\/characters'\]/)
  assert.match(read('src/App.jsx'),/<Route path="\/study-sessions" element=\{<StudySessions \/>\}/)
  const bible=read('src/screens/BibleStudy.jsx')
  assert.match(bible,/className="bible-session-actions"/)
  assert.match(bible,/Start study session/)
  assert.match(bible,/Open session/)
  assert.match(bible,/searchParams.has\('layouts'\)/)
  const today=read('src/screens/Home.jsx')
  assert.match(today,/visibleStudySessions\(sessions\)\[0\]/)
  assert.match(today,/Continue studying/)
  assert.match(today,/sessionUrl\(latestSession\)/)
})
