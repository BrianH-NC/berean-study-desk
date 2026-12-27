import test from 'node:test'
import assert from 'node:assert/strict'
import { findStudyScripture,scriptureSize,scripturePages,pageHeading,biblePageUrl,studyFootnotes,findFootnotes,studyInlineTokens } from '../src/lib/studyReferences.js'
const one=raw=>{const found=findStudyScripture(raw);assert.equal(found.length,1,raw);return found[0]}
test('short passages use popups; 6+ verses or a whole chapter use a reader',()=>{
 for(const [ref,count,short] of [['John 3:16',1,true],['1 Peter 1:3–7',5,true],['2 Chronicles 26:15–21',7,false],['Psalm 117',2,false],['2 Kings 15–17',99,false],['1 Pet 1:25–2:3',4,true],['Philemon 4–7',4,true],['Jude 5',1,true]]){
  const parsed=one(ref)
  const size=scriptureSize(parsed.segments)
  assert.equal(parsed.raw,ref)
  assert.equal(size.count,count,ref);assert.equal(size.short,short,ref)
 }
})
test('exact canonical, shorthand, cross-chapter and disjoint Scripture selections',()=>{
 assert.deepEqual(one('John 3:16, 18, 20–21').segments.map(s=>[s.start,s.end]),[[16,16],[18,18],[20,21]])
 assert.deepEqual(scripturePages(one('John 3:16, 16–18').segments)[0].ranges,[{start:16,end:18}])
 assert.equal(scriptureSize(one('John 3:16, 16–18').segments).count,3)
 assert.deepEqual(one('1 Pet 1:25–2:3').segments.map(s=>[s.book,s.chapter,s.start,s.end]),[['1 Peter',1,25,25],['1 Peter',2,1,3]])
 assert.equal(one('2 Chron. 26:1-5').segments[0].book,'2 Chronicles')
 assert.equal(one('Song of Songs 2:1').segments[0].book,'Song of Solomon')
 const pages=scripturePages(one('John 3:16; 4:2').segments)
 assert.deepEqual(pages.map(pageHeading),['John 3:16','John 4:2'])
 assert.equal(new URL(biblePageUrl(pages[0]),'https://example.invalid').searchParams.get('verse'),'16')
 assert.equal(new URL(biblePageUrl(pages[0],true),'https://example.invalid').searchParams.get('verse'),null)
 assert.equal(one('John 3:16a').raw,'John 3:16a')
})
test('invalid and malformed references never open a plausible but incorrect partial range',()=>{
 for(const ref of ['John 99','John 3:0','John 3:9999','John 3:16–9999','John 3:18–16','John 4:1–3:2','Unknown 3:16','2 Chronicles 99:1'])assert.deepEqual(findStudyScripture(ref),[],ref)
 assert.equal(findStudyScripture('John 3:16, 200 people agreed.')[0].raw,'John 3:16')
})
test('citations and external URLs retain their original text; non-HTTP schemes are never links',()=>{
 const input='See 2 Chronicles 26:15–21 [2, 4–5]; https://example.org/books/(title).'
 const tokens=studyInlineTokens(input)
 assert.equal(tokens.map(t=>t.raw).join(''),input)
 assert.deepEqual(tokens.find(t=>t.kind==='citation').numbers,[2,4,5])
 assert.equal(tokens.find(t=>t.kind==='url').href,'https://example.org/books/(title)')
 assert.equal(studyInlineTokens('javascript:alert(1)').some(t=>t.kind==='url'),false)
 assert.equal(studyInlineTokens('[2]',{citations:false}).some(t=>t.kind==='citation'),false)
})
test('footnote lookup handles duplicate numbers, scoped citations, missing and unnumbered sources without guessing',()=>{
 const content={sections:[
  {id:'a',title:'References',blocks:[{type:'refs',items:['[1] First source. https://example.org','[2] The second source.','Unnumbered source']}]},
  {id:'b',title:'Sources consulted',blocks:[{type:'refs',items:['1. Different source']},{type:'p',text:'[3] A recovered paragraph citation.'}]},
  {id:'c',title:'Body',blocks:[{type:'p',text:'[4] Ordinary text, not a source definition.'}]},
 ]}
 const index=studyFootnotes(content)
 assert.equal(index.get(1).length,2)
 assert.equal(findFootnotes(index,[1],'b')[0].entries[0].body,'Different source')
 assert.equal(findFootnotes(index,[1],'c')[0].entries.length,2)
 assert.equal(findFootnotes(index,[2],'c')[0].entries[0].body,'The second source.')
 assert.equal(findFootnotes(index,[3],'c')[0].entries[0].body,'A recovered paragraph citation.')
 assert.equal(findFootnotes(index,[4,99],'c').every(x=>x.entries.length===0),true)
})
