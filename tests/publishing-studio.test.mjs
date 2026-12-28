import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import JSZip from 'jszip'
import {PDFDocument} from 'pdf-lib'
import {newManuscript,compileManuscripts,validateManuscript,readyToPublish,CHECKLIST,editDocument,sourceFromResource,publicationStudy,moveItem} from '../src/lib/publishingModel.js'
import {buildEpub,buildEdition,buildPublicationArchive,indexEntries} from '../src/lib/publishingExport.js'
const series={id:'series',title:'Rival Gods',template:'workbook',standards:'Study Scripture.'}
const original={id:'study',title:'The Fallen Idol',status:'ready',number:7,series_id:'series',responses:{'old:0':'PRIVATE ANSWER'},study_files:[{path:'original.pdf'}],content:{template:'workbook',cover:{series:'Rival Gods'},sections:[{id:'old',title:'Historical context',read:'1 Samuel 5:1–5',status:'done',blocks:[{type:'p',text:'See 1 Samuel 5:1–5. The LORD is sovereign.'},{type:'table',header:['A','B'],rows:[['One','Two']]},{type:'refs',items:['[1] Example source']}]}]}}
test('copy preserves original study files, responses and stable study data; drafts are separate',()=>{
 const before=JSON.stringify(original),d=newManuscript({study:original,series})
 assert.equal(d.title,original.title);assert.equal(d.status,'review');assert.notEqual(d.content.sections[0].id,'old')
 d.content.sections[0].blocks[0].text='Revised';assert.equal(JSON.stringify(original),before)
 assert.ok(!JSON.stringify(d).includes('PRIVATE ANSWER'));assert.ok(!JSON.stringify(d).includes('original.pdf'));assert.equal(d.seriesTitle,series.title)
})
test('compilation keeps selected study order and distinct scoped parts',()=>{
 const a=newManuscript({study:original,series}),b=newManuscript({title:'Second',series});b.content.sections[0].blocks[0].text='New text'
 const d=compileManuscripts('Collected Studies',[b,a],series);assert.equal(d.kind,'book');assert.deepEqual(d.content.sections.map(s=>s.part),['Second','The Fallen Idol']);assert.equal(d.sourceStudyIds.length,1)
 assert.equal(new Set(d.content.sections.map(s=>s.id)).size,2);assert.equal(original.content.sections[0].id,'old')
})
test('publication requires full review, drafted content and no unverified AI note; edits invalidate approval',()=>{
 let d=newManuscript({study:original,series});d.status='ready';assert.equal(readyToPublish(d),false)
 d.checklist=Object.fromEntries(Object.keys(CHECKLIST).map(k=>[k,true]));assert.ok(readyToPublish(d))
 d.content.sections[0].blocks.push({type:'callout',title:'Editorial note — AI suggestion (unverified)',text:'Check'});assert.equal(readyToPublish(d),false);d.content.sections[0].blocks.pop()
 assert.equal(editDocument(d,{title:'Changed'}).status,'drafting');assert.deepEqual(editDocument(d,{title:'Changed'}).checklist,{})
})
test('validation and source URLs prevent unsafe or malformed document input',()=>{
 const d=newManuscript({title:'Title'});assert.ok(validateManuscript(d))
 assert.throws(()=>validateManuscript({...d,title:''}));assert.equal(sourceFromResource({title:'a',url:'javascript:alert(1)'}).url,'')
 assert.equal(sourceFromResource({title:'a',url:'/studies/abc'}).url,'/studies/abc')
 d.content.sections[0].blocks.push({type:'figure',image:{src:'https://example.test/track'}});assert.throws(()=>validateManuscript(d))
})
test('source bibliography is deduplicated; Scripture index and front matter are generated',()=>{
 const d=newManuscript({study:original,series});d.settings.foreword='Welcome';d.sources=[sourceFromResource({title:'Book'}),sourceFromResource({title:'Book'})]
 const st=publicationStudy(d);assert.equal(st.content.sections[0].title,'Foreword');assert.deepEqual(st.content.sections.at(-1).blocks[0].items,['Book']);assert.match(indexEntries(d).join(' '),/1 Samuel 5:1/)
 assert.deepEqual(moveItem(['a','b'],0,1),['b','a'])
})
test('EPUB archive contains mimetype as first entry, navigation and escaped content',async()=>{
 const d=newManuscript({study:original,series});d.title='Test & <Book>';d.settings.author='Author';const zip=await JSZip.loadAsync(await buildEpub(d));assert.equal(Object.keys(zip.files)[0],'mimetype');assert.equal(await zip.file('mimetype').async('string'),'application/epub+zip')
 assert.match(await zip.file('OEBPS/content.opf').async('string'),/Test &amp; &lt;Book&gt;/);assert.match(await zip.file('OEBPS/nav.xhtml').async('string'),/Scripture reference index/);assert.match(await zip.file('OEBPS/s0.xhtml').async('string'),/<table>/)
})
const projectFont=new URL('../public/fonts/study/PlayfairDisplay-Bold.ttf',import.meta.url)
const systemFont='/usr/share/fonts/truetype/artifacts/playfair-display/PlayfairDisplay_700Bold.ttf'
test('real PDF and archive bytes: trim, booklet imposition, publication ZIP and EPUB', {skip:!existsSync(projectFont)&&!existsSync(systemFont)},async()=>{
 const prev=globalThis.fetch
 globalThis.fetch=async path=>{
   const file=String(path).split('/').at(-1),local=new URL('../public/fonts/study/'+file,import.meta.url)
   if(existsSync(local))return new Response(readFileSync(local))
   const [family,variant]=file.replace('.ttf','').split('-'),slug=family==='PlayfairDisplay'?'playfair-display':family.toLowerCase()
   const style=variant==='Bold'?'700Bold':variant==='Italic'?'400Regular_Italic':'400Regular'
   return new Response(readFileSync('/usr/share/fonts/truetype/artifacts/'+slug+'/'+family+'_'+style+'.ttf'))
 }
 try{
 const d=newManuscript({study:original,series});d.settings.trim='6x9';d.settings.author='Brian';d.content.sections[0].blocks.push({type:'table',header:['Long','Deep'],rows:[['longword'.repeat(140),'text '.repeat(900)]]})
 const reading=await PDFDocument.load((await buildEdition(d,'reading')).bytes);assert.equal(reading.getPageCount()%4,0);assert.deepEqual(reading.getPages()[0].getSize(),{width:396,height:612})
 const booklet=await PDFDocument.load((await buildEdition(d,'booklet')).bytes);assert.equal(booklet.getPageCount(),reading.getPageCount()/2);assert.deepEqual(booklet.getPages()[0].getSize(),{width:792,height:612})
 const book=await PDFDocument.load((await buildEdition(d,'book')).bytes);assert.deepEqual(book.getPages()[0].getSize(),{width:432,height:648})
 const archive=await JSZip.loadAsync(await (await buildPublicationArchive(d)).arrayBuffer());assert.ok(archive.file('manuscript.json'));assert.equal(Object.keys(archive.files).filter(x=>x.endsWith('.pdf')).length,3);assert.equal(Object.keys(archive.files).filter(x=>x.endsWith('.epub')).length,1)
 }finally{globalThis.fetch=prev}
})
test('new schema is additive and owner scoped; revisions have no update or delete grant',()=>{
 const sql=readFileSync(new URL('../supabase/migrations/20261227234956_publishing_studio.sql',import.meta.url),'utf8');assert.match(sql,/foreign key \(manuscript_id,user_id\)/);assert.match(sql,/grant select,insert on public.publishing_revisions/);assert.match(sql,/publishing-artifacts','publishing-artifacts',false/);assert.doesNotMatch(sql,/alter table public\.(studies|study_files|study_series)\b/i)
})
test('compiling two studies renumbers duplicate footnote IDs and keeps source definitions aligned',()=>{
 const a=newManuscript({study:original,series}),b=newManuscript({study:{...original,id:'second',title:'Second'},series})
 a.content.sections[0].blocks[0].text='Claim [1]';b.content.sections[0].blocks[0].text='Other claim [1]';b.content.sections[0].blocks.at(-1).items=['1. Another source']
 const c=compileManuscripts('Volume',[a,b]);assert.equal(c.content.sections[0].blocks[0].text,'Claim [1]');assert.equal(c.content.sections[1].blocks[0].text,'Other claim [2]');assert.equal(c.content.sections[1].blocks.at(-1).items[0],'2. Another source')
 assert.equal(b.content.sections[0].blocks[0].text,'Other claim [1]')
})
