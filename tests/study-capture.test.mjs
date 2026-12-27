import test from 'node:test'
import assert from 'node:assert/strict'
import {capturePassageKeys,passageCapture,footnoteCapture,studySource} from '../src/lib/studyCaptureModel.js'
import {findStudyScripture,scripturePages} from '../src/lib/studyReferences.js'
import {passageKeys} from '../src/lib/researchProjectModel.js'

test('capture keys preserve disjoint and cross-chapter ranges and use the existing project locator format',()=>{
 const pages=scripturePages(findStudyScripture('(32:33–33:1)','2 Chronicles')[0].segments)
 assert.deepEqual(capturePassageKeys(pages),['2 Chronicles 32:33','2 Chronicles 33:1'])
 const source=studySource('study','Manasseh','historical','https://example.org')
 const capture=passageCapture({pages,translation:'BSB',source,rows:[{page:pages[0],verses:[{number:33,text:'Fixture verse'}]}]})
 assert.deepEqual(passageKeys(capture.fields.ref),capture.resources.map(r=>r.resource_key))
 assert.equal(capture.fields.note_type,'scripture')
 assert.match(capture.fields.body,/Some requested verses were unavailable/)
 assert.equal(source.url,'https://example.org/studies/study#historical')
 const note=footnoteCapture({number:3,body:'A citation',heading:'Sources'},source)
 assert.equal(note.fields.note_type,'resource')
 assert.match(note.fields.body,/\[3\] A citation/)
 assert.equal(note.fields.resource_url,source.url)
})
test('long citation links all cited chapters while note captures only the displayed chapter',()=>{
 const pages=scripturePages(findStudyScripture('2 Chronicles 29–31')[0].segments)
 const capture=passageCapture({pages:[pages[1]],projectPages:pages,rows:[],translation:'NIV',source:studySource('s','Study',null,'https://example.org')})
 assert.equal(capture.fields.ref,'2 Chronicles 30')
 assert.equal(capture.noteReady,false)
 assert.deepEqual(capture.resources.map(r=>r.resource_key),['2 Chronicles 29','2 Chronicles 30','2 Chronicles 31'])
})

test('footnotes link back to the definition, so repeated citations reuse the same source identity',()=>{
 const a=studySource('s','Study','chapter-a','https://example.org')
 const b=studySource('s','Study','chapter-b','https://example.org')
 const entry={number:4,body:'Footnote definition',sectionId:'references',heading:'References'}
 assert.deepEqual(footnoteCapture(entry,a),footnoteCapture(entry,b))
 assert.match(footnoteCapture(entry,a).fields.resource_url,/#references$/)
})
