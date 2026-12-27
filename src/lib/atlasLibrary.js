import {supabase} from './supabase'
import {referencesOverlap} from './atlasModel'
async function owned(userId,table,columns){
 const rows=[]
 for(let start=0;;start+=500){
  const {data,error}=await supabase.from(table).select(columns).eq('user_id',userId).order('id').range(start,start+499)
  if(error)throw Error(error.message)
  rows.push(...(data||[]))
  if(!data||data.length<500)return rows
 }
}
export async function atlasLibrary(userId){
 const [books,studies]=await Promise.allSettled([owned(userId,'books','id,title,author,tags,subjects,description'),owned(userId,'studies','id,title,subtitle,passages,themes')])
 return {books:books.status==='fulfilled'?books.value:[],studies:studies.status==='fulfilled'?studies.value:[],errors:[books,studies].filter(r=>r.status==='rejected').map(r=>r.reason.message)}
}
export function relatedAtlasLibrary(data,record){
 const names=[record.name,...(record.aliases||[])].map(s=>s.toLowerCase()).filter(s=>s.length>3)
 const asArray=value=>Array.isArray(value)?value:value?[value]:[]
 const hay=r=>[r.title,r.author,r.description,r.subtitle,...asArray(r.tags),...asArray(r.subjects),...asArray(r.themes)].filter(Boolean).join(' ').toLowerCase()
 const direct=row=>names.some(n=>hay(row).includes(n))
 const books=data.books.map(row=>({row,score:direct(row)?3:/\b(atlas|geography|archaeolog\w*|ancient near east|bible dictionary|biblical history)\b/i.test(hay(row))?1:0})).filter(r=>r.score).sort((a,b)=>b.score-a.score||a.row.title.localeCompare(b.row.title)).slice(0,8).map(r=>r.row)
 const studies=data.studies.filter(row=>direct(row)||(row.passages&&referencesOverlap(record.refs,Array.isArray(row.passages)?row.passages.join('; '):row.passages))).slice(0,8)
 return {books,studies}
}
