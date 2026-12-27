import { supabase } from './supabase'
import { material, normalizeResource, resourceIdentity, projectFields, resolveItems } from './researchProjectModel'

const SELECTS={
  note:['entries','id,title,body,ref,page,note_type,tags,created_at,updated_at,deleted_at'],
  book:['books','id,title,author,format,description,updated_at,created_at'],
  session:['study_sessions','id,title,state,created_at,updated_at'],
  study:['studies','id,title,subtitle,passages,themes,status,created_at,updated_at'],
  sermon:['sermons','id,title,speaker,primary_text,description,created_at,updated_at'],
  podcast:['podcasts','id,title,series,primary_text,description,created_at,updated_at'],
  check:['theology_checks','id,title,name,authors,verdict,summary,created_at'],
  annotation:['book_annotations','id,file_id,location,quote,created_at,book_files(id,book_id,filename,books(title))'],
  topic:['topics','id,name,description,category,tags,created_at,updated_at'],
}
export function checked(result) {if(result.error)throw Error(result.error.message||'Research data could not be loaded.');return result.data}
async function paginate(make){
  const rows=[]
  for(let i=0;;i+=500){
    const page=checked(await make().order('id').range(i,i+499))||[]
    rows.push(...page)
    if(page.length<500)return rows
  }
}
function changed(){if(typeof window!=='undefined')window.dispatchEvent(new Event('research-projects-changed'))}
export async function listProjects(userId,{details=false}={}){
  const owned=(table,columns)=>paginate(()=>supabase.from(table).select(columns).eq('user_id',userId))
  const projects=await owned('research_projects','*')
  if(!details||!projects.length)return projects

  // Evidence refers to its question and item via composite foreign keys, not
  // directly to research_projects. PostgREST cannot embed that relationship.
  // Fetch owner-scoped summaries independently and group by project_id. Each
  // collection is paginated so counts and recent activity remain accurate.
  const summaries=[
    ['research_project_items','id,project_id,kind,updated_at'],
    ['research_questions','id,project_id,kind,status,title,followup,updated_at'],
    ['research_question_evidence','id,project_id,created_at'],
  ]
  const rows=await Promise.all(summaries.map(([table,columns])=>owned(table,columns)))
  const byProject=new Map(projects.map(project=>[project.id,{
    ...project,research_project_items:[],research_questions:[],research_question_evidence:[],
  }]))
  summaries.forEach(([table],index)=>{
    for(const row of rows[index]){
      const project=byProject.get(row.project_id)
      if(project)project[table].push(row)
    }
  })
  return [...byProject.values()]
}
export async function getProject(userId,id){
  const project=checked(await supabase.from('research_projects').select('*').eq('user_id',userId).eq('id',id).maybeSingle())
  if(!project)throw Error('This research project is unavailable.')
  const [items,questions,evidence]=await Promise.all(['research_project_items','research_questions','research_question_evidence'].map(table=>paginate(()=>supabase.from(table).select('*').eq('user_id',userId).eq('project_id',id))))
  return {project,items,questions,evidence}
}
export async function loadCatalog(userId,kind,ids=null){
  if(kind==='passage')return []
  const spec=SELECTS[kind]
  if(!spec)throw Error('Unsupported resource type.')
  const [table,columns]=spec
  let hidden=new Set()
  if(kind==='check'){
    // Reports are shared, but the user's existing hidden list remains private.
    const hiddenRows=[]
    for(let i=0;;i+=500){const page=checked(await supabase.from('hidden_doctrine_checks').select('check_id').eq('user_id',userId).order('check_id').range(i,i+499))||[];hiddenRows.push(...page);if(page.length<500)break}
    hidden=new Set(hiddenRows.map(h=>h.check_id))
  }
  const query=()=>{
    let q=supabase.from(table).select(columns)
    if(kind!=='check')q=q.eq('user_id',userId)
    if(kind==='note')q=q.is('deleted_at',null)
    return q
  }
  let rows=[]
  if(ids!==null){
    const keys=[...new Set(ids)]
    for(let i=0;i<keys.length;i+=100)rows.push(...(checked(await query().in('id',keys.slice(i,i+100)))||[]))
  }else rows=await paginate(query)
  return rows.filter(r=>!hidden.has(r.id)).map(r=>material(kind,r)).filter(Boolean).sort((a,b)=>String(a.title).localeCompare(String(b.title)))
}
export async function loadLinkedResources(userId,items){
  const kinds=[...new Set(items.map(i=>i.kind))].filter(k=>k!=='passage')
  const rows=await Promise.all(kinds.map(k=>loadCatalog(userId,k,items.filter(i=>i.kind===k).map(i=>i.resource_key))))
  return resolveItems(items,rows.flat())
}
export async function saveProject(userId,row,input){
  const fields=projectFields(input)
  let next
  if(!row)next=checked(await supabase.from('research_projects').insert({...fields,user_id:userId}).select('*').single())
  else next=checked(await supabase.from('research_projects').update(fields).eq('user_id',userId).eq('id',row.id).eq('updated_at',row.updated_at).select('*').maybeSingle())
  if(!next)throw Error('This project changed on another device. Refresh before saving.')
  changed();return next
}
export async function patchProject(userId,row,patch){
  const fields={}
  for(const k of ['archived_at','pinned','last_opened_at'])if(Object.hasOwn(patch,k))fields[k]=patch[k]
  const next=checked(await supabase.from('research_projects').update(fields).eq('user_id',userId).eq('id',row.id).eq('updated_at',row.updated_at).select('*').maybeSingle())
  if(!next)throw Error('This project changed on another device. Refresh and retry.')
  changed();return next
}
export async function removeProject(userId,row){
  const data=checked(await supabase.from('research_projects').delete().eq('user_id',userId).eq('id',row.id).eq('updated_at',row.updated_at).select('id'))
  if(!data?.length)throw Error('This project changed. Refresh before deleting.')
  changed()
}
export async function duplicateProject(userId,project,questions){
  const next=await saveProject(userId,null,{...project,title:(project.title+' — copy').slice(0,200),status:'planned',pinned:false,next_step:''})
  if(questions.length){
    try{checked(await supabase.from('research_questions').insert(questions.map(q=>({user_id:userId,project_id:next.id,kind:q.kind,title:q.title,status:'open'}))))}
    catch(e){return {project:next,warning:'Project template created, but its questions could not be copied: '+e.message}}
  }
  changed();return {project:next}
}
export async function linkedProjects(userId,resources){
  const keys=[...new Set(resources.map(r=>r.resource_key))]
  if(!keys.length)return []
  const rows=checked(await supabase.from('research_project_items').select('project_id,kind,resource_key,research_projects(id,title,archived_at)').eq('user_id',userId).in('resource_key',keys))||[]
  const ids=new Set(resources.map(r=>resourceIdentity(r.kind,r.resource_key)))
  return rows.filter(r=>ids.has(resourceIdentity(r.kind,r.resource_key)))
}
export async function linkResources(userId,projectIds,resources,{citation}={}){
  const links=[...new Map(resources.flatMap(r=>normalizeResource(r.kind,r.resource_key)).map(r=>[resourceIdentity(r.kind,r.resource_key),r])).values()]
  if(!links.length||!projectIds.length)return
  // One insert across chosen projects; existing associations are left untouched.
  const values=[...new Set(projectIds)].flatMap(project_id=>links.map(r=>({user_id:userId,project_id,...r,...(citation?{citation}: {})})))
  checked(await supabase.from('research_project_items').upsert(values,{onConflict:'project_id,kind,resource_key',ignoreDuplicates:true}))
  changed()
}
export async function updateProjectItem(userId,row,patch){
  const fields={source_status:patch.source_status,citation:patch.citation,relevance:patch.relevance}
  const next=checked(await supabase.from('research_project_items').update(fields).eq('user_id',userId).eq('id',row.id).eq('updated_at',row.updated_at).select('*').maybeSingle())
  if(!next)throw Error('This project resource changed. Refresh and retry.')
  changed();return next
}
export async function removeProjectItem(userId,row){
  const removed=checked(await supabase.from('research_project_items').delete().eq('user_id',userId).eq('id',row.id).eq('updated_at',row.updated_at).select('id'))
  if(!removed?.length)throw Error('This association changed. Refresh and retry.')
  changed()
}
export async function saveQuestion(userId,projectId,row,fields){
  const values={kind:fields.kind==='milestone'?'milestone':'question',title:fields.title.trim(),status:fields.status,conclusion:fields.conclusion||'',followup:fields.followup||''}
  const next=checked(await (row?supabase.from('research_questions').update(values).eq('id',row.id).eq('user_id',userId).eq('project_id',projectId).eq('updated_at',row.updated_at):supabase.from('research_questions').insert({...values,user_id:userId,project_id:projectId})).select('*').maybeSingle())
  if(!next)throw Error('This question changed. Refresh before saving.')
  changed();return next
}
export async function removeQuestion(userId,row){
  const removed=checked(await supabase.from('research_questions').delete().eq('id',row.id).eq('user_id',userId).eq('updated_at',row.updated_at).select('id'))
  if(!removed?.length)throw Error('This question changed. Refresh before deleting.')
  changed()
}
export async function addEvidence(userId,projectId,questionId,itemId,note=''){
  checked(await supabase.from('research_question_evidence').upsert({user_id:userId,project_id:projectId,question_id:questionId,item_id:itemId,note},{onConflict:'question_id,item_id',ignoreDuplicates:true}))
  changed()
}
export async function removeEvidence(userId,row){
  checked(await supabase.from('research_question_evidence').delete().eq('id',row.id).eq('user_id',userId))
  changed()
}
