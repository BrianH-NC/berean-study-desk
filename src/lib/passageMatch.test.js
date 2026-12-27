import test from 'node:test'
import assert from 'node:assert/strict'
import { passageScope, selectionReference, citesPassage, passageMaterials, referencesOverlap } from './passageMatch.js'
import { checksCitingPassage } from './passageLibrary.js'

test('verse ranges match intersections but never nearby numbers or numbered books', () => {
  const scope = passageScope('John', 3, {start:16,end:18})
  for (const text of ['Jn 3:15–16', 'John 3:18-23', 'John 3', 'John 3:16; Romans 8:28']) assert.ok(citesPassage(text,scope,true),text)
  for (const text of ['John 3:1-15','John 3:19','John 13:16','1 John 3:16','John 3:999','John 3:16-999','John 3:16-200','John 4:16','John 3:18-16']) assert.ok(!citesPassage(text,scope,true),text)
})
test('lists, chapter ranges, and cross-chapter references use actual endpoints', () => {
  const scope = passageScope('John',4,{start:2,end:2})
  assert.ok(citesPassage('See John 3:22–4:2.',scope))
  assert.ok(!citesPassage('See John 3:22–4:1.',scope))
  assert.ok(citesPassage('John 3-4',scope,true))
  assert.ok(citesPassage('John 3:16; 4:2',scope,true))
  assert.ok(citesPassage('Ex 3:2',passageScope('Exodus',3,{start:2,end:2}),true))
  assert.ok(referencesOverlap([{book:'John',chapter:3,chapterEnd:4,verseStart:22,verseEnd:2}],scope))
  assert.ok(referencesOverlap([{book:'John',chapter:3,chapterEnd:4,verseStart:22,verseEnd:2}],passageScope('John',3,{start:30,end:30})))
})
test('noncontiguous selected verses do not match gaps and save exact references', () => {
  const scope = passageScope('John',3,null,[18,16,16])
  assert.equal(selectionReference('John',3,[18,16,16]),'John 3:16; John 3:18')
  assert.ok(citesPassage('John 3:15-16',scope))
  assert.ok(citesPassage('John 3:18',scope))
  assert.ok(!citesPassage('John 3:17',scope))
  assert.ok(!citesPassage('John 3:16, 18',passageScope('John',3,null,[17]),true))
})
test('related notes, saved highlights, sermons and doctrine reports follow explicit relationships', () => {
  const scope=passageScope('John',3,null,[16,18])
  const data={
    entries:[
      {id:'a',ref:'John 3:16',shelf_book_id:'book',sermon_id:'linked-sermon',doctrine_check_id:'linked-check'},
      {id:'b',ref:'John 3:17',body:'compare Jn 3:18'},
      {id:'c',ref:'John 3:17'},
      {id:'deleted',ref:'John 3:16',deleted_at:'yesterday',doctrine_check_id:'hidden'},
    ],
    books:[{id:'book',title:'A book'}],
    book_files:[{id:'file',book_id:'book'}],
    book_annotations:[
      {id:'a1',file_id:'file',entry_id:'a',quote:'No reference in quotation'},
      {id:'a2',file_id:'file',quote:'Compare John 3:18.'},
      {id:'a3',file_id:'file',quote:'John 3:17'},
      {id:'foreign',file_id:'not-owned',quote:'John 3:16'},
    ],
    sermons:[{id:'linked-sermon'},{id:'range',primary_ref:{book:'John',chapter:3,verseStart:16,verseEnd:17}},{id:'gap',primary_text:'John 3:17'}],
    book_quotations:[{id:'q',book_id:'book',reflection:'John 3:16'}]
  }
  const m=passageMaterials(data,scope)
  assert.deepEqual(m.filed.map(n=>n.id),['a'])
  assert.deepEqual(m.mentioned.map(n=>n.id),['b'])
  assert.deepEqual(m.highlights.map(n=>n.id),['a1','a2'])
  assert.equal(m.highlights[0].book.title,'A book')
  assert.deepEqual(m.sermons.map(s=>s.id),['linked-sermon','range'])
  assert.deepEqual(m.quotations.map(q=>q.id),['q'])
  const checks=[{id:'linked-check'},{id:'new',assessment_details:{findings:[{interpretation:'John 3:18'}]}},{id:'legacy',strengths:['John 3:16']},{id:'hidden'},{id:'gap',summary:'John 3:17'}]
  assert.deepEqual(checksCitingPassage(checks,scope,m.checkIds).map(c=>c.id),['linked-check','new','legacy'])
})
