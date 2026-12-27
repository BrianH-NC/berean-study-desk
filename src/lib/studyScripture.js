// The same translation providers used by Bible Study. Nothing is fetched
// until a reader actually opens a reference; no new credentials or API calls
// outside the normal authenticated translation services are introduced.
import { fetchChapter } from './bsb'
import { fetchEsvChapterVerses } from './esv'
import { BIBLEPLUS_TRANSLATIONS,fetchBibleplusChapter } from './bibleplus'
import { fetchTranslationChapter } from './helloao'
import { TRANSLATIONS } from './translationCatalog'

const licensedIds=new Set(BIBLEPLUS_TRANSLATIONS.map(t=>t.id))
export async function fetchStudyChapter(translation,book,chapter){
  if(!TRANSLATIONS.some(t=>t.id===translation))throw Error('This Bible translation is not available.')
  let rows
  if(translation==='BSB')rows=(await fetchChapter(book,chapter)).map(v=>({number:v.verse,text:v.text}))
  else if(translation==='ESV')rows=await fetchEsvChapterVerses(book,chapter)
  else if(licensedIds.has(translation))rows=await fetchBibleplusChapter(translation,book,chapter)
  else rows=await fetchTranslationChapter(translation,book,chapter)
  const verses=rows.filter(v=>Number.isInteger(Number(v.number))&&typeof v.text==='string'&&v.text.trim()).map(v=>({...v,number:Number(v.number)}))
  if(!verses.length)throw Error('No verse text was returned for this chapter.')
  return {verses,copyright:rows.copyright||(translation==='ESV'?'Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, a publishing ministry of Good News Publishers. Used by permission. All rights reserved.':'')}
}
export const selectStudyVerses=(verses,page,whole=false)=>whole||page.whole?verses:verses.filter(v=>page.ranges.some(r=>v.number>=r.start&&v.number<=r.end))
