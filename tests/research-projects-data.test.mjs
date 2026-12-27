import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { activity,projectCounts } from '../src/lib/researchProjectModel.js'

const source=readFileSync(new URL('../src/lib/researchProjects.js',import.meta.url),'utf8')
  .replace("import { supabase } from './supabase'","const supabase=globalThis.__researchProjectTestClient")
  .replace("'./researchProjectModel'",JSON.stringify(new URL('../src/lib/researchProjectModel.js',import.meta.url).href))

const data={
  research_projects:[
    {id:'p1',user_id:'alice',title:'Kings',updated_at:'2026-12-01'},
    {id:'p2',user_id:'alice',title:'Grace',updated_at:'2026-12-02'},
    {id:'p3',user_id:'bob',title:'Private',updated_at:'2026-12-03'},
  ],
  research_project_items:[
    ...Array.from({length:505},(_,i)=>({id:'item'+String(i).padStart(3,'0'),user_id:'alice',project_id:'p1',kind:'note',updated_at:'2026-12-04'})),
    {id:'other',user_id:'bob',project_id:'p3',kind:'passage'},
  ],
  research_questions:[
    {id:'q1',user_id:'alice',project_id:'p1',kind:'question',status:'open',title:'Question',followup:'Read',updated_at:'2026-12-05'},
  ],
  research_question_evidence:[
    {id:'e1',user_id:'alice',project_id:'p1',created_at:'2026-12-27'},
    {id:'e2',user_id:'bob',project_id:'p3',created_at:'2026-12-27'},
  ],
}
const calls=[]
let errorTable=null
globalThis.__researchProjectTestClient={
  from(table){
    let columns,owner,ordered=false
    const query={
      select(value){columns=value;return query},
      eq(field,value){assert.equal(field,'user_id');owner=value;return query},
      order(field){assert.equal(field,'id');ordered=true;return query},
      async range(start,end){
        assert.ok(owner,'All queries must be scoped to an account')
        assert.equal(ordered,true)
        calls.push({table,columns,owner,start,end})
        // Model PostgREST's real failure on an embedded non-FK relationship.
        if(table==='research_projects'&&columns.includes('research_question_evidence('))return {error:{message:"Could not find a relationship between 'research_projects' and 'research_question_evidence' in the schema cache"}}
        if(table===errorTable)return {error:{message:'Fixture read failed'}}
        const rows=data[table].filter(r=>r.user_id===owner).sort((a,b)=>a.id.localeCompare(b.id)).slice(start,end+1)
        return {data:rows.map(row=>columns==='*'?{...row}:Object.fromEntries(columns.split(',').map(key=>[key,row[key]])))}
      },
    }
    return query
  },
}
const {listProjects}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))

test('dashboard details load using valid owner-scoped queries, including evidence beyond project relationships',async()=>{
  calls.length=0
  const rows=await listProjects('alice',{details:true})
  assert.deepEqual(rows.map(r=>r.id),['p1','p2'])
  assert.equal(rows[0].research_project_items.length,505)
  assert.equal(projectCounts(rows[0].research_project_items,rows[0].research_questions).notes,505)
  assert.equal(rows[0].research_questions[0].title,'Question')
  assert.equal(rows[0].research_question_evidence[0].id,'e1')
  assert.equal(activity(rows[0]),Date.parse('2026-12-27'))
  assert.deepEqual(rows[1].research_question_evidence,[])
  assert.deepEqual(rows[1].research_project_items,[])
  assert.equal(calls.filter(c=>c.table==='research_project_items').length,2)
  assert.ok(calls.every(c=>c.owner==='alice'&&!c.columns.includes('(')))
})

test('plain project picker and empty dashboard do not query relationship summaries',async()=>{
  calls.length=0
  assert.equal((await listProjects('alice')).length,2)
  assert.deepEqual(calls.map(c=>c.table),['research_projects'])
  calls.length=0
  assert.deepEqual(await listProjects('new-user',{details:true}),[])
  assert.deepEqual(calls.map(c=>c.table),['research_projects'])
})

test('a summary read error is surfaced rather than presenting incomplete counts',async()=>{
  errorTable='research_question_evidence'
  try{await assert.rejects(listProjects('alice',{details:true}),/Fixture read failed/)}
  finally{errorTable=null}
})
