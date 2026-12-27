import {saveOwned,ownedRows} from './dailyStudyData'
import {localDay} from './dailyStudyModel'
import {studyPassage} from './studyPassage'
import {passageCard,alreadyInDeck} from './reviewCards'
import {saveQuestion,linkResources} from './researchProjects'
import {studyMarkdown} from './inductiveModel'
export async function addStudyPrayer(userId,row,state,text){
 const body=String(text||'').trim()
 if(!body)throw Error('Record a prayer first.')
 const source=('Inductive study: '+row.title).slice(0,100),title=('Prayer — '+row.title).slice(0,200)
 const rows=await ownedRows('prayer_requests',userId)
 const exists=rows.find(r=>r.title===title&&r.source===source&&r.ref===state.anchor&&r.body===body)
 if(exists)return {row:exists,existing:true}
 return {row:await saveOwned('prayer_requests',userId,null,{title,source,body,ref:state.anchor,category:'personal',request_date:localDay(),updates:[]}),existing:false}
}
export async function addStudyReview(userId,ref){
 const passage=await studyPassage(ref)
 try{return {row:await saveOwned('study_review_cards',userId,null,passageCard(passage,localDay())),existing:false}}
 catch(e){if(alreadyInDeck(e))return {existing:true};throw e}
}
export async function promoteStudyQuestion(userId,row,projectId,question){
 // Explicit, additive link. If the session link fails, do not create a question.
 await linkResources(userId,[projectId],[{kind:'session',resource_key:row.id}],{citation:'From inductive study: '+row.title})
 return saveQuestion(userId,projectId,null,{kind:'question',title:question.title,status:question.status==='resolved'?'resolved':'open',conclusion:question.conclusion,followup:'From inductive session: '+row.title})
}
export function downloadStudyMarkdown(row,state,options={}){
 const safe=(row.title||'inductive-study').replace(/[^a-z0-9-]+/gi,'-').replace(/^-|-$/g,'').slice(0,80)||'inductive-study'
 const url=URL.createObjectURL(new Blob([studyMarkdown(row.title,state,options)],{type:'text/markdown;charset=utf-8'})),a=document.createElement('a')
 a.href=url;a.download=safe+(options.blank?'-worksheet':options.discussion?'-discussion':'-study')+'.md';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export function exportRecovery(row,state){
 const url=URL.createObjectURL(new Blob([JSON.stringify({sessionId:row.id,title:row.title,inductive:state},null,2)],{type:'application/json'})),a=document.createElement('a')
 a.href=url;a.download='bsd-inductive-recovery.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
