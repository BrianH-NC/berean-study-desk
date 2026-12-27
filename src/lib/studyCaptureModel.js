// Captures are additive and preserve the printed study as the source.
import { pageHeading } from './studyReferences.js'
export function studySource(studyId,studyTitle,sectionId,origin){
  const url=new URL('/studies/'+encodeURIComponent(studyId),origin)
  if(sectionId)url.hash=sectionId
  return {title:studyTitle||'Study',url:url.href}
}
export function capturePassageKeys(pages){
  return pages.flatMap(p=>p.whole?[p.book+' '+p.chapter]:p.ranges.map(r=>p.book+' '+p.chapter+':'+r.start+(r.start===r.end?'':'-'+r.end)))
}
export function passageCapture({pages,rows,translation,source,attribution=[],projectPages=pages}){
  const ref=capturePassageKeys(pages).join('; ')
  const title=pages.map(pageHeading).join('; ')
  const text=rows.map(({page,verses})=>pageHeading(page)+'\n'+verses.map(v=>v.number+' '+v.text).join('\n')).join('\n\n')
  const expected=pages.reduce((n,p)=>n+p.ranges.reduce((sum,r)=>sum+r.end-r.start+1,0),0)
  const count=rows.reduce((n,r)=>n+r.verses.length,0)
  return {
    label:title,kind:'passage',noteReady:count>0,
    resources:capturePassageKeys(projectPages).map(resource_key=>({kind:'passage',resource_key})),
    projectLabel:projectPages.map(pageHeading).join('; '),
    source,
    fields:{title:(title+' ('+translation+')').slice(0,300),ref,note_type:'scripture',resource_title:source.title,resource_url:source.url,
      body:translation+'\n\n'+text+(count<expected?'\n\nSome requested verses were unavailable when saved.':'')+(attribution.length?'\n\n'+attribution.join('\n'):'')+'\n\nFrom: '+source.title+'\n'+source.url,
      tags:[]}
  }
}
export function footnoteCapture(entry,source){
  const label='Footnote ['+entry.number+']'
  const url=new URL(source.url)
  if(entry.sectionId)url.hash=entry.sectionId
  source={...source,url:url.href}
  return {kind:'footnote',label,source,noteReady:true,fields:{
    title:(label+' — '+source.title).slice(0,300),note_type:'resource',ref:null,resource_title:source.title,resource_url:source.url,
    body:'['+entry.number+'] '+entry.body+'\n\nFrom: '+source.title+(entry.heading?' · '+entry.heading:'')+'\n'+source.url,tags:[]
  }}
}
