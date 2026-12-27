import JSZip from 'jszip'
import {publicationStudy,sectionText,filename,TRIMS} from './publishingModel.js'
import {findStudyScripture} from './studyReferences.js'
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'')
const fmt=v=>esc(v).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\*([^*]+)\*/g,'<em>$1</em>').replace(/\r?\n/g,'<br />')
const page=(title,body)=>'<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en"><head><title>'+esc(title)+'</title><link rel="stylesheet" href="style.css" type="text/css"/></head><body>'+body+'</body></html>'
export function indexEntries(d){
 const map=new Map()
 for(const s of d.content.sections)for(const r of findStudyScripture(sectionText(s))){
   const key=r.label||r.raw;if(!key)continue
   const list=map.get(key)||[];if(!list.includes(s.title))list.push(s.title);map.set(key,list)
 }
 return [...map].map(([ref,titles])=>ref+' — '+titles.join('; '))
}
function prepared(d){
 const st=publicationStudy(d)
 if(d.settings.includeIndex){const items=indexEntries(d);if(items.length)st.content.sections.push({id:'scripture-index',title:'Scripture reference index',blocks:[{type:'refs',items}],status:'done'})}
 return st
}
function imageAsset(zip,src,id,manifest){
 const m=String(src||'').match(/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=\r\n]+)$/)
 if(!m)return ''
 const name='image-'+id+'.'+(m[1]==='jpeg'?'jpg':'png')
 zip.file('OEBPS/'+name,m[2],{base64:true});manifest.push('<item id="img'+id+'" href="'+name+'" media-type="image/'+m[1]+'"/>')
 return name
}
function block(b,zip,id,manifest){
 switch(b.type){
 case 'h':return '<h3>'+fmt(b.text)+'</h3>'
 case 'quote':return '<blockquote><p>'+fmt(b.text)+'</p><p>'+fmt(b.ref)+'</p></blockquote>'
 case 'callout':return '<aside><h3>'+fmt(b.title)+'</h3><p>'+fmt(b.text)+'</p></aside>'
 case 'figure':{const img=imageAsset(zip,b.image?.src,id,manifest);return '<figure>'+(img?'<img src="'+img+'" alt="'+esc(b.alt||'Illustration')+'"/>':'<p>'+fmt(b.alt)+'</p>')+'<figcaption>'+fmt(b.caption)+'</figcaption></figure>'}
 case 'table':return '<figure><h3>'+fmt(b.title)+'</h3><table><thead><tr>'+ (b.header||[]).map(c=>'<th>'+fmt(c)+'</th>').join('')+'</tr></thead><tbody>'+(b.rows||[]).map(r=>'<tr>'+r.map(c=>'<td>'+fmt(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table><figcaption>'+fmt(b.caption)+'</figcaption></figure>'
 case 'refs':return '<ul>'+(b.items||[]).map(x=>'<li>'+fmt(x)+'</li>').join('')+'</ul>'
 case 'glossary':return '<dl>'+(b.items||[]).map(x=>'<dt>'+fmt(x.term)+'</dt><dd>'+fmt(x.def)+'</dd>').join('')+'</dl>'
 case 'cards':return '<aside><h3>'+fmt(b.title)+'</h3>'+(b.items||[]).map(x=>'<h4>'+fmt(x.label)+'</h4><p>'+fmt(x.text)+'</p>').join('')+'<p>'+fmt(b.caption)+'</p></aside>'
 default:return '<p>'+fmt(b.text)+'</p>'
 }
}
export async function buildEpub(d){
 const st=prepared(d),zip=new JSZip(),uid='urn:uuid:'+globalThis.crypto.randomUUID(),manifest=[],spine=[],links=[]
 zip.file('mimetype','application/epub+zip',{compression:'STORE'})
 zip.file('META-INF/container.xml','<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
 const add=(key,title,body)=>{zip.file('OEBPS/'+key+'.xhtml',page(title,body));manifest.push('<item id="'+key+'" href="'+key+'.xhtml" media-type="application/xhtml+xml"/>');spine.push('<itemref idref="'+key+'"/>');links.push('<li><a href="'+key+'.xhtml">'+esc(title)+'</a></li>')}
 const cv=st.content.cover||{},cover=imageAsset(zip,cv.image?.src,'cover',manifest)
 if(cover)manifest[manifest.length-1]=manifest[manifest.length-1].replace('/>',' properties="cover-image"/>')
 add('title',d.title,'<h1>'+esc(d.title)+'</h1><p>'+esc(d.subtitle)+'</p><p>'+esc(d.settings.author)+'</p>'+(cover?'<img alt="Cover artwork" src="'+cover+'"/>':'')+'<p>'+fmt(cv.description)+'</p>')
 st.content.sections.forEach((s,i)=>add('s'+i,s.title,(s.part?'<p class="part">'+esc(s.part)+'</p>':'')+'<h2>'+esc(s.title)+'</h2>'+(s.read?'<p>'+fmt(s.read)+'</p>':'')+s.blocks.map((b,j)=>block(b,zip,i+'-'+j,manifest)).join('')))
 zip.file('OEBPS/nav.xhtml',page('Contents','<nav epub:type="toc" id="toc"><h1>Contents</h1><ol>'+links.join('')+'</ol></nav>'))
 zip.file('OEBPS/style.css','body{font-family:serif;line-height:1.55;}h1,h2,h3{color:#2f4a3a;}img{max-width:100%;height:auto;}table{border-collapse:collapse;width:100%;}th,td{padding:.35em;border:1px solid #999;}aside,blockquote{border-left:3px solid #ad8d50;padding-left:1em;}figure{margin:1em 0;}figcaption{font-size:.85em;}')
 zip.file('OEBPS/content.opf','<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id" xml:lang="en"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="pub-id">'+uid+'</dc:identifier><dc:title>'+esc(d.title)+'</dc:title><dc:language>en</dc:language><dc:creator>'+esc(d.settings.author||'')+'</dc:creator><meta property="dcterms:modified">'+new Date().toISOString().replace(/\.\d{3}Z$/,'Z')+'</meta></metadata><manifest><item id="nav" href="nav.xhtml" properties="nav" media-type="application/xhtml+xml"/><item id="css" href="style.css" media-type="text/css"/>'+manifest.join('')+'</manifest><spine>'+spine.join('')+'</spine></package>')
 return zip.generateAsync({type:'uint8array',compression:'DEFLATE'})
}
export async function buildEdition(d,kind){
 if(kind==='epub')return {bytes:await buildEpub(d),name:filename(d,'Digital_Edition.epub'),mime:'application/epub+zip'}
 const {buildStudioEdition,imposeBooklet}=await import('./studyPdf.js')
 const dimensions=kind==='book'?TRIMS[d.settings.trim]||TRIMS['6x9']:TRIMS['5.5x8.5']
 const reading=await buildStudioEdition(prepared(d),d.settings,{dimensions,padBooklet:kind!=='book'})
 return {bytes:kind==='booklet'?await imposeBooklet(reading):reading,name:filename(d,({reading:'Reading_Edition',booklet:'Booklet_Printing_Edition',book:'Book_Interior'})[kind]+'.pdf'),mime:'application/pdf'}
}
export async function buildPublicationArchive(d,onProgress=()=>{}){
 const zip=new JSZip()
 const {buildStudioEdition,imposeBooklet}=await import('./studyPdf.js')
 onProgress('Typesetting reading and booklet editions…')
 const reading=await buildStudioEdition(prepared(d),d.settings,{dimensions:TRIMS['5.5x8.5'],padBooklet:true})
 zip.file(filename(d,'Reading_Edition.pdf'),reading);zip.file(filename(d,'Booklet_Printing_Edition.pdf'),await imposeBooklet(reading))
 onProgress('Typesetting book interior…');const book=await buildEdition(d,'book');zip.file(book.name,book.bytes)
 onProgress('Creating EPUB…');const epub=await buildEdition(d,'epub');zip.file(epub.name,epub.bytes)
 zip.file('manuscript.json',JSON.stringify(d,null,2));zip.file('README.txt','Berean Study Desk publication archive\nReading edition: sequential 5.5 × 8.5 pages.\nBooklet: US Letter landscape, double-sided, flip short edge.\nBook interior: '+d.settings.trim+' inches, no bleed. Check margins, page count, cover and platform requirements before submission. No publication service submission is performed.\nEPUB: reflowable digital edition. Validate on your target reader.')
 return new Blob([await zip.generateAsync({type:'uint8array',compression:'DEFLATE'})],{type:'application/zip'})
}
export function download(bytes,name,mime){const blob=bytes instanceof Blob?bytes:new Blob([bytes],{type:mime});const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1500)}
