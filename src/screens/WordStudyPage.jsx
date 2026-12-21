import { Link, useSearchParams } from 'react-router-dom'
import './DailyStudy.css'
import WordStudyWorkspace from './WordStudyWorkspace'

// Look up a Strong's number or the textual variants of any verse.
export default function WordStudyPage(){
 const [params]=useSearchParams(),tab=params.get('tool')==='variants'?'variants':'words'
 return <div className="daily-study"><header><div><h1>Word study</h1></div></header><nav className="study-actions" aria-label="Word study tools">{[['words','Strong’s lookup'],['variants','Textual variants']].map(([key,label])=><Link key={key} className={`btn ${tab===key?'btn-primary':'btn-secondary'}`} aria-current={tab===key?'page':undefined} to={`/word-study?tool=${key}`}>{label}</Link>)}</nav>{tab==='variants'?<WordStudyWorkspace key="variants" variant/>:<WordStudyWorkspace key="words"/>}</div>
}

