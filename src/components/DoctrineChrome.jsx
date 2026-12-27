import AccountLink from './AccountLink'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search, BookOpen, ShieldCheck } from 'lucide-react'
import { useAuth } from '../App'
import { verdictClass, verdictIcon } from '../lib/verdict'
import { CONFESSIONS } from '../lib/theologyCheck'
import '../screens/DoctrineCheck.css'

export function DoctrineHeader({ report = false }) {
  const user = useAuth()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  return <><div className="doctrine-topbar"><form onSubmit={e => { e.preventDefault(); if(query.trim()) navigate(`/search?type=Doctrine+Checks&q=${encodeURIComponent(query.trim())}`) }}><Search size={19}/><input aria-label="Search saved doctrine checks" placeholder="Search your assessments by book, author, or topic…" value={query} onChange={e => setQuery(e.target.value)}/><button className="btn btn-primary">Search</button></form><AccountLink user={user}/></div><header className="doctrine-title"><h1>Doctrine Check</h1></header><nav className="doctrine-tabs" aria-label="Doctrine workspace"><Link to="/checks"><BookOpen size={17}/>{report ? 'New Book / Author Check' : 'Check a Book or Author'}</Link>{report && <a href="#doctrine-comparison"><ShieldCheck size={17}/>Compare Doctrinal Standards</a>}</nav></>
}

export function CreationAssessment({ value, introduction = false }) {
  return <section className="card doctrine-creation"><h2>Creation &amp; Origins</h2><strong>{introduction ? 'Creation positions remain part of every check' : value || 'Not Addressed / Unclear'}</strong><p>This records the assessed position separately from the overall verdict.</p><details><summary>Positions considered</summary><ul><li>Young-Earth Creationist</li><li>Old-Earth Creationist</li><li>Intelligent Design</li><li>Evolution</li><li>Theistic Evolutionist</li><li>Not Addressed / Unclear</li></ul><p>Intelligent Design does not, by itself, establish an age-of-earth position. Existing assessment wording is preserved.</p></details></section>
}

export function DoctrineLegend({ compact = false }) {
  const descriptions = [['Sound','Likely alignment on the topics addressed; preliminary when based on AI inference or public research.'],['Caution','Specific ambiguity or reason for further investigation, not silence.'],['Concern','A specific significant apparent conflict with the assessment standard.'],['Baptism/Polity Distinctive','Historical verdict; new reports record these separately without reducing the core verdict.'],['Unable to Assess','Insufficient subject-specific information to form a meaningful preliminary assessment.']]
  if (compact) return <details className="doctrine-legend-compact"><summary>How verdicts work</summary><div className="doctrine-legend-grid">{descriptions.map(([label,description])=>{const Icon=verdictIcon(label);return <div className="doctrine-legend-item" key={label}><span className={`tag ${verdictClass(label)}`}><Icon size={18}/></span><div><strong>{label}</strong><p>{description}</p></div></div>})}</div><p className="doctrine-legend-note">New checks assess shared evangelical beliefs with a separate Baptist perspective; optional comparisons include {CONFESSIONS.map(c=>c.name).join(', ')}. Assessments are AI-assisted study aids: examine them against Scripture. Creation and origins are assessed separately from the verdict.</p></details>
  return <aside className="doctrine-reference-rail"><section className="card"><h2>Assessment Legend</h2>{descriptions.map(([label,description])=>{const Icon=verdictIcon(label);return <div className="doctrine-legend-item" key={label}><span className={`tag ${verdictClass(label)}`}><Icon size={20}/></span><div><strong>{label}</strong><p>{description}</p></div></div>})}</section><section className="card"><h2>Doctrinal Standards</h2><p>New reports evaluate shared evangelical beliefs with a separate general Baptist perspective. The following comparisons are optional. Historical reports retain their original framework.</p><ul>{CONFESSIONS.map(c=><li key={c.slug}>{c.name}</li>)}</ul></section><section className="card doctrine-advisory"><h2>Important Note</h2><p>Assessments are AI-assisted study aids. They can miss context or make mistakes. Examine conclusions against Scripture, seek wise counsel, and study prayerfully. Scripture is the final authority.</p></section></aside>
}
