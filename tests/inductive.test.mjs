import test from 'node:test'
import assert from 'node:assert/strict'
import {INDUCTIVE_STAGES,EVIDENCE_TYPES,makeInductive,normalizeInductive,parseInductiveAnchor,changeAnswer,stageStatus,studyProgress,addEvidence,addQuestion,selectedVerseReference,studyMarkdown,inductiveCapture,inductiveSearchRows,safeEvidenceUrl,inductiveUrl} from '../src/lib/inductiveModel.js'
import {sessionStateForSave,sessionUrl,sessionPassage,sessionTranslations} from '../src/lib/studySessionModel.js'
import {projectRouteResource} from '../src/lib/researchProjectModel.js'
const fixture='00000000-0000-4000-8000-000000000001'
test('anchors parse disjoint and cross-chapter passages without losing endpoints or accepting invalid references',()=>{
 const a=parseInductiveAnchor('2 Chronicles 32:33–33:1')
 assert.equal(a.pages.length,2);assert.deepEqual(a.pages[0].ranges,[{start:33,end:33}]);assert.deepEqual(a.pages[1].ranges,[{start:1,end:1}])
 assert.equal(parseInductiveAnchor('John 3:16; Romans 8:28–30').pages.length,2)
 assert.throws(()=>parseInductiveAnchor('John 3:999'))
 assert.throws(()=>parseInductiveAnchor('John 3:16; Romans 999:3'))
 assert.throws(()=>parseInductiveAnchor('John 1–21'))
 assert.throws(()=>parseInductiveAnchor('John 3:16 random text'))
})
test('existing freeform session and reader metadata stay intact when enabling guided mode',()=>{
 const old={id:fixture,title:'Original',state:{book:'John',chapter:17,translation:'BSB',noteId:'n',sermonId:'s',parallel:true,compare:['ESV'],unknown:{preserve:true},sessionMeta:{custom:'keep'}}}
 const s=makeInductive('1 Peter 1:3–12','ESV')
 const updated=sessionStateForSave(old,{inductive:s})
 assert.equal(updated.noteId,'n');assert.equal(updated.sermonId,'s');assert.equal(updated.chapter,17);assert.deepEqual(updated.unknown,{preserve:true});assert.equal(updated.sessionMeta.custom,'keep')
 assert.equal(sessionUrl(old),'/bible?session='+fixture)
 assert.equal(sessionUrl({...old,state:updated}),inductiveUrl({session:fixture}))
 assert.equal(sessionPassage({...old,state:updated}),'1 Peter 1:3–12')
 assert.deepEqual(sessionTranslations({...old,state:updated}),['ESV'])
 assert.deepEqual(projectRouteResource('/study-sessions/inductive','?session='+fixture),{kind:'session',resourceKey:fixture})
 const normalSave=sessionStateForSave({...old,state:updated},{book:'Romans',chapter:8})
 assert.deepEqual(normalSave.inductive,s)
})
test('stage answers, progress, skip and reopen are independent and survive round-trip JSON',()=>{
 let s=makeInductive('John 3:16–18','NIV')
 assert.equal(INDUCTIVE_STAGES.length,5)
 s=changeAnswer(s,'observation','words','Repeated: love and believe.')
 assert.equal(s.stages.observation.status,'working')
 s=stageStatus(s,'observation','complete');s=stageStatus(s,'context','skipped')
 assert.deepEqual(studyProgress(s),{complete:1,skipped:1,total:5,finished:false})
 assert.equal(normalizeInductive(JSON.parse(JSON.stringify(s))).stages.observation.answers.words,'Repeated: love and believe.')
 s=stageStatus(s,'observation','working')
 assert.equal(studyProgress(s).complete,0)
 assert.equal(normalizeInductive({...s,version:2}),null)
})
test('verse selections, evidence classification and unsafe URLs are handled safely',()=>{
 let s=makeInductive('John 3:16–20')
 const p=parseInductiveAnchor(s.anchor).pages[0]
 assert.equal(selectedVerseReference(p,[20,16,17,99]),'John 3:16-17, 20')
 s=addEvidence(s,{title:'Love',type:'observation',body:'Repeated theme',ref:'John 3:16',url:'javascript:alert(1)'})
 assert.equal(s.evidence[0].url,'')
 assert.equal(s.evidence[0].type,'observation')
 assert.equal(safeEvidenceUrl('//example.com'),'')
 assert.equal(safeEvidenceUrl('/notebook/'+fixture),'/notebook/'+fixture)
 s=addEvidence(s,{title:'AI lead',type:'ai',body:'Verify this',url:'https://example.test/'})
 assert.equal(EVIDENCE_TYPES[s.evidence[1].type],'AI suggestion (unverified)')
 s=addQuestion(s,'What is the audience?')
 assert.equal(s.questions[0].status,'open')
})
test('captures and export preserve provenance, keep blank worksheets blank, and keep AI suggestions identified',()=>{
 let s=makeInductive('John 3:16–18','ESV',{title:'Source',url:'/studies/'+fixture})
 s=changeAnswer(s,'observation','words','PRIVATE FINDING')
 s=addEvidence(s,{title:'A guide question',type:'ai',body:'UNVERIFIED SUGGESTION'})
 s=addQuestion(s,'Follow-up?')
 const row={id:fixture,title:'John study',state:{inductive:s}}
 const capture=inductiveCapture(row,s,'https://example.test')
 assert.equal(capture.fields.note_type,'bible_study')
 assert.match(capture.fields.resource_url,/study-sessions\/inductive\?session=/)
 assert.match(capture.fields.body,/AI suggestion \(unverified\)/)
 assert.match(capture.fields.body,/PRIVATE FINDING/)
 assert.doesNotMatch(studyMarkdown(row.title,s,{blank:true}),/PRIVATE FINDING|UNVERIFIED SUGGESTION/)
 assert.match(studyMarkdown(row.title,s,{discussion:true}),/Discipleship and teaching/)
 assert.equal(inductiveSearchRows([row],'PRIVATE FINDING').length,1)
 assert.equal(inductiveSearchRows([{...row,state:{...row.state,sessionMeta:{archivedAt:'date'}}}],'PRIVATE FINDING').length,0)
})
