import test from 'node:test'
import assert from 'node:assert/strict'
import { FRAMEWORK, LEGACY_FRAMEWORK, normalizeAssessment, frameworkLabel, isNewAssessment, assessmentContext, materialFromReport } from '../../supabase/functions/_shared/doctrineFramework.js'
import { evidencePrompt, followupPrompt } from '../../supabase/functions/_shared/doctrinePrompts.js'
import { normalizePreferences } from './preferences.js'

const material={excerpt:'Christ bodily rose from the dead. Infants of believers should be baptized. The church is governed by elders in a presbytery.',location:'p. 10',externalExcerpt:'Believers differ on the subjects of baptism.',externalCitation:'Reader supplied source, p. 22'}
const finding=(topic,status,quote,more={})=>({topic,status,quote,claim:'A finding about '+topic,interpretation:'AI interpretation.',evidenceExplanation:'This quote addresses the topic.',...more})
test('core verdict excludes baptism, polity, and secondary evangelical disagreements',()=>{
  const result=normalizeAssessment({findings:[
    finding('resurrection','alignment','Christ bodily rose from the dead.'),
    finding('baptism','concern','Infants of believers should be baptized.'),
    finding('polity','concern','The church is governed by elders in a presbytery.'),
    finding('other-secondary','concern','Infants of believers should be baptized.'),
  ]},material)
  assert.equal(result.verdict,'Sound')
  assert.deepEqual(result.details.findings.map(f=>f.status),['alignment','distinctive','distinctive','distinctive'])
  assert.deepEqual(result.concerns,[])
  assert.equal(result.details.framework,FRAMEWORK)
})
test('fabricated quotes and external citations are dropped, silence never lowers the core assessment',()=>{
  const result=normalizeAssessment({verdict:'Concern',findings:[
    finding('salvation','concern','Invented quotation',{externalQuote:'Invented excerpt',citation:'Unverified source, p. 53'}),
    finding('trinity','concern','',{externalQuote:'Believers differ on the subjects of baptism.'}),
  ]},material)
  assert.equal(result.verdict,'Unable to Assess')
  assert.deepEqual(result.concerns,[])
  const f=result.details.findings[0]
  assert.equal(f.status,'insufficient')
  assert.deepEqual(f.quotes,[])
  assert.deepEqual(f.sources,[])
  assert.match(f.evidenceGap,/omitted/)
  assert.equal(result.details.findings[1].sources[0].citation,material.externalCitation)
  assert.equal(result.details.findings[1].status,'insufficient')
})
test('literal quotations use reader-supplied locations; external sources are distinct from interpretation',()=>{
  const result=normalizeAssessment({findings:[finding('resurrection','alignment','Christ bodily rose from the dead.',{location:'p. 999',externalQuote:'Believers differ on the subjects of baptism.',externalCitation:'fabricated'})]},material)
  const f=result.details.findings[0]
  assert.deepEqual(f.quotes,[{text:'Christ bodily rose from the dead.',location:'p. 10'}])
  assert.deepEqual(f.sources,[{citation:material.externalCitation,excerpt:material.externalExcerpt}])
  assert.ok(f.evidenceExplanation)
  assert.equal(f.interpretation,'AI interpretation.')
})
test('genuine supported core conflicts can yield concern, but no evidence yields unable to assess',()=>{
  const m={excerpt:'Jesus did not rise bodily from the dead.'}
  assert.equal(normalizeAssessment({findings:[finding('resurrection','concern',m.excerpt)]},m).verdict,'Concern')
  const r=normalizeAssessment({findings:[finding('christ','concern','Invented quote')]},{})
  assert.equal(r.verdict,'Unable to Assess')
  assert.equal(r.confidence,'Low')
  assert.deepEqual(r.details.findings.slice(-2).map(f=>f.topic),['baptism','polity'])
  assert.equal(normalizeAssessment({findings:[finding('resurrection','concern',m.excerpt,{evidenceExplanation:''})]},m).verdict,'Unable to Assess')
})
test('comparisons are scoped separately and never change a primary or historical verdict',()=>{
  const legacy={title:'Earlier report',verdict:'Baptism/Polity Distinctive',strengths:['Old finding'],confession_comparisons:{'1689':{verdict:'Sound'}}}
  const before=structuredClone(legacy)
  assert.match(frameworkLabel(legacy),/Baptist Faith.*historical/)
  assert.equal(isNewAssessment(legacy),false)
  assert.equal(assessmentContext(legacy).framework,LEGACY_FRAMEWORK)
  const comparison=normalizeAssessment({findings:[finding('baptism','concern','Infants of believers should be baptized.')]},material,{comparisonName:'Baptist Faith & Message 2000'})
  assert.equal(comparison.details.scope,'comparison')
  assert.equal(comparison.verdict,'Concern')
  assert.deepEqual(legacy,before)
  const newRow={assessment_details:normalizeAssessment({findings:[finding('resurrection','alignment','Christ bodily rose from the dead.')]},material).details}
  assert.ok(isNewAssessment(newRow))
  assert.match(frameworkLabel(newRow),/Evangelical core/)
  assert.equal(materialFromReport(newRow).location,'p. 10')
})
test('prompts explicitly identify evidence limits and preserve historical follow-up framework',()=>{
  const p=evidencePrompt({title:'Example'},material)
  assert.match(p,/NO access/)
  assert.match(p,/never lower the core verdict/)
  assert.match(p,/Missing information is insufficient/)
  assert.match(followupPrompt({framework:LEGACY_FRAMEWORK},'Question'),/Historical report assessed against Baptist Faith/)
  assert.match(followupPrompt({framework:FRAMEWORK},'Question'),/Baptist perspective/)
  assert.match(followupPrompt({framework:FRAMEWORK},'Question'),/do not generate new quotations/)
  assert.equal(normalizePreferences({confession:'bfm2000'}).confession,'bfm2000')
  assert.equal(normalizePreferences({confession:'none'}).confession,'none')
})

test('follow-up evidence resolves stored findings by index, never model-provided quotes or citations',async()=>{
  const {normalizeFollowup}=await import('../../supabase/functions/_shared/doctrineFramework.js')
  const report=normalizeAssessment({findings:[finding('resurrection','alignment','Christ bodily rose from the dead.',{externalQuote:material.externalExcerpt})]},material)
  const context=assessmentContext({assessment_details:report.details})
  const result=normalizeFollowup({interpretation:'AI interpretation of the recorded claim.',findingIndexes:[0,0,999,-1],quotes:[{text:'Fake'}],sources:[{citation:'Fake'}],evidenceGap:'Only one statement supplied.'},context)
  assert.equal(result.evidenceMode,'recorded-context-only')
  assert.deepEqual(result.evidence.quotes,[{text:'Christ bodily rose from the dead.',location:'p. 10'}])
  assert.equal(result.evidence.sources[0].citation,material.externalCitation)
  assert.equal(result.evidence.gap,'Only one statement supplied.')
  assert.deepEqual(normalizeFollowup({interpretation:'Historical explanation.',findingIndexes:[0]}, {framework:LEGACY_FRAMEWORK,details:report.details}).evidence.quotes,[])
})
