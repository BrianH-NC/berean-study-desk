import test from 'node:test'
import assert from 'node:assert/strict'
import { activity,visibleProjects,projectCounts,projectNextStep,passageKeys,passageUrl,normalizeResource,projectFields,material,resolveItems,packetSelection,latestSession,sourceMatches,projectRouteResource } from '../src/lib/researchProjectModel.js'
const a='10000000-0000-4000-8000-000000000001',b='10000000-0000-4000-8000-000000000002'
test('projects are independently sorted, pinned, searched and archived',()=>{
 const p={id:a,title:'Kings of Israel',status:'active',tags:['pride'],updated_at:'2026-12-01',pinned:true}
 const rows=[{id:b,title:'B',status:'active',updated_at:'2026-12-02'},p,{id:'3',title:'Old',status:'active',archived_at:'2026-12-03'}]
 assert.deepEqual(visibleProjects(rows).map(x=>x.id),[a,b])
 assert.deepEqual(visibleProjects(rows,{query:'PRIDE'}).map(x=>x.id),[a])
 assert.equal(visibleProjects(rows,{status:'archived'})[0].id,'3')
 assert.ok(activity({...p,research_questions:[{updated_at:'2026-12-26'}]})>activity(p))
 assert.deepEqual(projectFields({title:'  Original ',tags:'grace, grace, prayer'}).tags,['grace','prayer'])
 assert.throws(()=>projectFields({title:'  '}))
})
test('canonical Scripture links preserve verse choices and chapter boundaries',()=>{
 assert.deepEqual(passageKeys('2 Chr 26:15–21; John 3:16; John 3:18'),['2 Chronicles 26:15-21','John 3:16','John 3:18'])
 assert.deepEqual(passageKeys('1 Pet 1:22–2:3'),['1 Peter 1:22-25','1 Peter 2:1-3'])
 assert.deepEqual(passageKeys('John 3–4'),['John 3','John 4'])
 assert.deepEqual(passageKeys('John 3:16; John 3:16'),['John 3:16'])
 for(const input of ['John 99','John 3:999','John 3:18-16','unknown 2:1','John 0','John 3:0','John 4:1-3:2'])assert.throws(()=>passageKeys(input),input)
 assert.equal(new URL(passageUrl('2 Chronicles 26:15-21'),'https://example.invalid').searchParams.get('book'),'2 Chronicles')
 assert.equal(passageUrl('bad'),null)
})
test('source links reference stable records rather than copies',()=>{
 const book=material('book',{id:a,title:'A book',format:'logos',author:'Author'})
 const note=material('note',{id:b,title:'Quotation',note_type:'quotation',body:'Original'})
 const links=[{id:'1',kind:'book',resource_key:a,citation:'p. 17',relevance:'related'},{id:'2',kind:'note',resource_key:b},{id:'3',kind:'study',resource_key:b},{id:'4',kind:'passage',resource_key:'John 3:16'}]
 let resolved=resolveItems(links,[book,note])
 assert.equal(resolved[0].subtitle,'Author · Logos')
 assert.equal(resolved[0].citation,'p. 17')
 assert.equal(resolved[1].body,'Original')
 assert.equal(resolved[2].missing,true)
 assert.equal(resolved[2].url,undefined)
 assert.deepEqual(packetSelection(resolved),[{kind:'note',key:b},{kind:'passage',key:'John 3:16'}])
 resolved=resolveItems(links,[book,{...note,body:'Edited in Notes'}])
 assert.equal(resolved[1].body,'Edited in Notes')
 assert.equal(sourceMatches(resolved[0],'p. 17'),true)
 assert.equal(normalizeResource('book',a)[0].resource_key,a)
 assert.throws(()=>normalizeResource('book','not-an-id'))
 assert.throws(()=>normalizeResource('arbitrary',a))
})
test('questions, milestones, and session resume are meaningful',()=>{
 const qs=[{kind:'question',status:'open',title:'What?',followup:'Read chapter'}, {kind:'milestone',status:'resolved'},{kind:'question',status:'resolved'}]
 assert.deepEqual(projectCounts([{kind:'session'},{kind:'note'},{kind:'study'},{kind:'book'}],qs),{sessions:1,sources:1,notes:1,studies:1,questions:1,milestones:1,milestonesDone:1})
 assert.equal(projectNextStep({},qs),'Read chapter')
 assert.equal(projectNextStep({next_step:'My priority'},qs),'My priority')
 assert.equal(latestSession([{kind:'session',activity:'2026-12-27',archived:true},{kind:'session',activity:'2026-12-26',key:a},{kind:'session',activity:'2026-12-25',key:b}]).key,a)
})
test('actions appear only on real detail routes and selected annotations',()=>{
 assert.deepEqual(projectRouteResource('/studies/'+a),{kind:'study',resourceKey:a})
 assert.deepEqual(projectRouteResource('/bible','?session='+a),{kind:'session',resourceKey:a})
 assert.deepEqual(projectRouteResource('/reading/'+a,'?annotation='+b),{kind:'annotation',resourceKey:b})
 assert.deepEqual(projectRouteResource('/topics/personal:'+a),{kind:'topic',resourceKey:a})
 for(const route of ['/studies/new','/shelf/import','/sermons/'+a+'/edit','/research-projects/'+a,'/notebook/trash'])assert.equal(projectRouteResource(route),null)
})
