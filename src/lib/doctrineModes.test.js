import test from 'node:test'
import assert from 'node:assert/strict'
import { ASSESSMENT_VERSION, FRAMEWORK, normalizeAssessment, normalizeModeAssessment, assessmentModeLabel, assessmentVerdictLabel, normalizeFollowup, assessmentContext, materialFromReport } from '../../supabase/functions/_shared/doctrineFramework.js'
import { modeAssessmentPrompt } from '../../supabase/functions/_shared/doctrinePrompts.js'
import { collectResearchCitations, RESEARCH_TOOL, researchPrompt } from '../../supabase/functions/_shared/doctrineResearch.js'

const known=(topic,status,more={})=>({topic,status,claim:'Recognized teaching on '+topic,knowledgeConfidence:'medium',interpretation:'A known subject-specific interpretation.',...more})
const row=r=>({verdict:r.verdict,assessment_details:r.details})

test('Quick Check permits useful preliminary verdicts without excerpts and keeps Baptist distinctives separate',()=>{
  const r=normalizeModeAssessment({confidence:'medium',findings:[known('christ','alignment'),known('resurrection','alignment'),known('baptism','concern'),known('polity','concern')]},{})
  assert.equal(r.verdict,'Sound')
  assert.equal(r.confidence,'Medium')
  assert.equal(r.details.framework,FRAMEWORK)
  assert.equal(r.details.assessmentVersion,ASSESSMENT_VERSION)
  assert.equal(r.details.mode,'quick')
  assert.equal(r.details.provisional,true)
  assert.deepEqual(r.details.findings.map(f=>f.status),['alignment','alignment','distinctive','distinctive'])
  assert.deepEqual(r.details.findings.map(f=>f.basis),['ai','ai','ai','ai'])
  assert.deepEqual(r.details.findings.flatMap(f=>[...f.quotes,...f.sources]),[])
  assert.equal(assessmentVerdictLabel(row(r)),'Sound · Preliminary')
  assert.equal(assessmentModeLabel(row(r)),'Quick Check')
})

test('Quick concern is explicitly preliminary and unknown positions never count as error',()=>{
  const unknown=normalizeModeAssessment({findings:[known('christ','concern',{knowledgeConfidence:'low'}),known('trinity','concern',{interpretation:''})]}, {})
  assert.equal(unknown.verdict,'Unable to Assess')
  assert.deepEqual(unknown.concerns,[])
  const concern=normalizeModeAssessment({findings:[known('resurrection','concern')]}, {})
  assert.equal(concern.verdict,'Concern')
  assert.equal(concern.confidence,'Low')
  assert.equal(assessmentVerdictLabel(row(concern)),'Concern · Preliminary')
  assert.equal(normalizeModeAssessment({findings:[known('baptism','concern')]}, {}).verdict,'Unable to Assess')
})

test('Textual Analysis preserves exact match rules and does not let AI confidence establish a verdict',()=>{
  const direct=normalizeModeAssessment({findings:[known('resurrection','alignment',{quote:'Christ rose bodily.',evidenceExplanation:'A direct affirmation.'})]}, {excerpt:'Christ rose bodily.',location:'p. 12'}, {mode:'textual'})
  assert.equal(direct.verdict,'Sound')
  assert.equal(direct.details.provisional,false)
  assert.deepEqual(direct.details.findings[0].quotes,[{text:'Christ rose bodily.',location:'p. 12'}])
  assert.equal(assessmentVerdictLabel(row(direct)),'Sound')
  assert.equal(normalizeModeAssessment({findings:[known('resurrection','alignment',{quote:'Made up.'})]}, {excerpt:'Unrelated text.'}, {mode:'textual'}).verdict,'Unable to Assess')
})

const webResponse={content:[
  {type:'text',text:'An example with native citations.',citations:[
    {type:'web_search_result_location',url:'https://example.com/book',title:'Publisher description',cited_text:'The book discusses the bodily resurrection.',encrypted_index:'not stored'},
    {type:'web_search_result_location',url:'javascript:alert(1)',title:'Unsafe',cited_text:'No'},
    {type:'web_search_result_location',url:'https://example.com/book',title:'Publisher description',cited_text:'The book discusses the bodily resurrection.'},
    {type:'web_search_result_location',url:'https://example.com/no-snippet',title:'No snippet',cited_text:''},
  ]},
  {type:'text',text:'{"url":"https://fake.example","citation":"Invented"}'},
  {type:'web_search_tool_result',content:[{type:'web_search_result',url:'https://example.com/uncited',title:'Not cited'}]},
]}

test('Research uses only native cited snippets, caps searches, rejects untrusted links and duplicates',()=>{
  const sources=collectResearchCitations([webResponse])
  assert.equal(RESEARCH_TOOL.max_uses,5)
  assert.equal(sources.length,1)
  assert.deepEqual(sources[0],{id:'source-1',url:'https://example.com/book',citation:'Publisher description',excerpt:'The book discusses the bodily resurrection.',provenance:'web-search'})
  const report=normalizeModeAssessment({findings:[known('resurrection','alignment',{sourceIds:['source-1','fake'],evidenceExplanation:'The snippet directly describes the book’s topic.',knowledgeConfidence:'low',quote:'Invented text',externalQuote:'Invented source',citation:'Invented'})]}, {}, {mode:'research',researchSources:sources})
  assert.equal(report.verdict,'Sound')
  assert.equal(report.details.mode,'research')
  assert.equal(report.details.researchStatus,'cited-sources')
  assert.equal(report.details.findings[0].basis,'research')
  assert.equal(report.details.findings[0].sources.length,1)
  assert.deepEqual(report.details.findings[0].quotes,[])
  assert.equal(report.details.findings[0].sources[0].url,'https://example.com/book')
  assert.equal(materialFromReport(row(report)).externalExcerpt,'')
  const followup=normalizeFollowup({interpretation:'An interpretation.',findingIndexes:[0],sources:[{url:'https://fake.example'}]},assessmentContext(row(report)))
  assert.equal(followup.evidence.sources[0].url,'https://example.com/book')
})

test('Research falls back explicitly when the search fails or no retrieved source is relevant',()=>{
  const fallback=normalizeModeAssessment({findings:[known('christ','alignment',{sourceIds:['bogus']})]}, {}, {mode:'quick',requestedMode:'research',researchStatus:'search-unavailable'})
  assert.equal(fallback.verdict,'Sound')
  assert.equal(fallback.details.mode,'quick')
  assert.equal(fallback.details.requestedMode,'research')
  assert.equal(fallback.details.researchStatus,'search-unavailable')
  assert.equal(fallback.details.findings[0].sources.length,0)
  const noRelevant=normalizeModeAssessment({findings:[known('christ','alignment',{sourceIds:['not-a-real-id'],evidenceExplanation:'No actual source.'})]}, {}, {mode:'research',researchSources:collectResearchCitations([webResponse]),researchStatus:'cited-sources'})
  assert.equal(noRelevant.details.mode,'quick')
  assert.equal(noRelevant.details.researchStatus,'no-relevant-citations')
})

test('Historical and evidence-first reports remain unchanged, and comparison never modifies the core',()=>{
  const legacy={verdict:'Concern'}
  const evidenceFirst=row(normalizeAssessment({findings:[]},{}))
  assert.equal(assessmentModeLabel(legacy),'Historical BFM assessment')
  assert.equal(assessmentModeLabel(evidenceFirst),'Evidence-first assessment (original)')
  assert.equal(assessmentVerdictLabel(legacy),'Concern')
  assert.equal(assessmentVerdictLabel(evidenceFirst),'Unable to Assess')
  const compare=normalizeModeAssessment({findings:[known('baptism','concern')]}, {}, {comparisonName:'BFM 2000'})
  assert.equal(compare.details.scope,'comparison')
  assert.equal(compare.verdict,'Concern')
  assert.equal(compare.details.provisional,true)
  assert.equal(legacy.verdict,'Concern')
})

test('Prompts explicitly prohibit source fabrication and separate the book from the author',()=>{
  const p=modeAssessmentPrompt({title:'Sample',isbn:'123'},'quick',[])
  assert.match(p,/preliminary AI interpretation/)
  assert.match(p,/distinguish what you know about its author/)
  assert.match(p,/Never invent quotations, citations/)
  assert.match(p,/Missing information is insufficient/)
  assert.match(modeAssessmentPrompt({title:'Sample'},'research',collectResearchCitations([webResponse])),/Use ONLY their actual content/)
  assert.match(researchPrompt({title:'Sample'}),/no more than five searches/)
})
