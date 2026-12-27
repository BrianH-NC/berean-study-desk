// Mocked component rendering only. No backend or authentication calls.
import test from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'
import { parseHTML } from 'linkedom'

test('mocked passage and evidence components render actionable links, labels and evidence states', async () => {
  process.env.VITE_SUPABASE_URL='http://127.0.0.1:54321'
  process.env.VITE_SUPABASE_ANON_KEY='local-mock-only'
  const vite = await createServer({ server:{middlewareMode:true}, appType:'custom' })
  const h=React.createElement
  try {
    const { default:PassageConnections } = await vite.ssrLoadModule('/src/components/PassageConnections.jsx')
    const { AuthContext } = await vite.ssrLoadModule('/src/App.jsx')
    const { EvidenceFindings, EvidenceFields, FrameworkDescription, AssessmentModePicker, SupportingSource } = await vite.ssrLoadModule('/src/components/DoctrineEvidence.jsx')
    const connections={
      notes:[{id:'n',title:'Note on love',ref:'John 3:16'}],
      mentionedNotes:[],sermons:[{id:'s',title:'Sermon on love'}],sessions:[],
      books:[],allBooks:[],allNotes:[{id:'n',title:'Note on love'}],
      checks:[{id:'c',title:'Check on love',verdict:'Sound'}],prayers:[],quotations:[],topics:[],
      highlights:[{id:'h',file:{id:'f',book_id:'b',filename:'Book.pdf'},quote:'See John 3:16',location:{page:5}}],
      loading:false,errors:[],reload(){}
    }
    const markup=renderToStaticMarkup(h(MemoryRouter,null,h(AuthContext.Provider,{value:{id:'fake'}},h(PassageConnections,{connections,passageRef:'John 3:16',book:'John',onOpen(){}}))))
    const {document}=parseHTML("<html><body>"+markup+"</body></html>")
    assert.match(document.body.textContent,/Connected to John 3:16/)
    assert.match(document.body.textContent,/Note on love/)
    assert.match(document.body.textContent,/Baptist Faith & Message 2000 \(historical\)/)
    assert.ok(document.querySelector('a[href="/sermons/s"]'))
    assert.ok(document.querySelector('a[href="/checks/c"]'))
    assert.ok(document.querySelector('a[href="/reading/b?file=f&annotation=h"]'))
    assert.ok(document.querySelector('select#passage-note-picker option[value=n]'))
    const report=renderToStaticMarkup(h(EvidenceFindings,{details:{sourceAccess:'Reader-supplied excerpt only',findings:[
      {topic:'resurrection',status:'alignment',claim:'Affirms resurrection',quotes:[{text:'He rose.',location:'p. 10'}],sources:[{citation:'Reader citation',excerpt:'Related source'}],interpretation:'AI analysis',evidenceExplanation:'Supports resurrection',evidenceGap:'Limited excerpt'},
      {topic:'baptism',status:'distinctive',claim:'Infant baptism',quotes:[],sources:[],interpretation:'Baptist perspective',evidenceGap:'Gap'}
    ]}}))
    const {document:reportDoc}=parseHTML("<html><body>"+report+"</body></html>")
    for(const text of ['Core evangelical findings','Baptist perspective & evangelical distinctives','Direct quotation from assessed material','External supporting sources','AI interpretation / inference','Missing or insufficient evidence','He rose.','p. 10','Reader citation','Limited excerpt']) assert.ok(reportDoc.body.textContent.includes(text),text)
    const modeMarkup=renderToStaticMarkup(h(AssessmentModePicker,{onChange(){}}))
    const {document:modeDoc}=parseHTML("<html><body>"+modeMarkup+"</body></html>")
    assert.equal(modeDoc.querySelectorAll('input[type=radio]').length,3)
    assert.ok(modeDoc.querySelector('input[value=quick][checked]'))
    assert.match(modeDoc.body.textContent,/Research Check/)
    assert.match(modeDoc.body.textContent,/Textual Analysis/)
    const citationMarkup=renderToStaticMarkup(h(SupportingSource,{source:{citation:'Publisher',excerpt:'Web snippet',url:'https://example.com/book',provenance:'web-search'}}))
    const {document:sourceDoc}=parseHTML("<html><body>"+citationMarkup+"</body></html>")
    assert.equal(sourceDoc.querySelector('a').getAttribute('href'),'https://example.com/book')
    assert.match(sourceDoc.body.textContent,/Retrieved public web snippet/)
    const unsafe=renderToStaticMarkup(h(SupportingSource,{source:{citation:'Unsafe',excerpt:'Text',url:'javascript:alert(1)',provenance:'web-search'}}))
    assert.doesNotMatch(unsafe,/href=/)
    const fields=renderToStaticMarkup(h(React.Fragment,null,h(FrameworkDescription),h(EvidenceFields,{value:{},onChange(){}})))
    const {document:form}=parseHTML("<html><body>"+fields+"</body></html>")
    assert.ok(form.querySelector('textarea#evidence-excerpt'))
    assert.ok(form.querySelector('input#evidence-externalCitation'))
    assert.match(form.body.textContent,/visible to signed-in users/)
  } finally { await vite.close() }
})
