import { FRAMEWORK, frameworkLabel, isNewAssessment, materialFromReport, assessmentContext, FRAMEWORK_EXPLANATION, ASSESSMENT_VERSION, assessmentModeLabel, assessmentVerdictLabel } from '../../supabase/functions/_shared/doctrineFramework.js'
import { EvidenceFindings, EvidenceFields, AssessmentModePicker, SupportingSource } from '../components/DoctrineEvidence'
import AddedBookLabel from '../components/AddedBookLabel'
import {preferencesFor} from '../lib/preferences'
import { loadCheckLibrary } from '../lib/checkLibrary'
import { findCheckBook } from '../lib/checkLibraryMatch'
import { useEffect, useState } from 'react'
import { Link, useLocation, useParams, useNavigate } from 'react-router-dom'
import { User, Loader2 } from 'lucide-react'
import { useAuth } from '../App'
import { supabase } from '../lib/supabase'
import { verdictClass, verdictIcon } from '../lib/verdict'
import { compareConfession, askFollowup, checksUpdate, checksInsert, assessSubject, mapAssessmentToRow, CONFESSIONS } from '../lib/theologyCheck'
import { listEntriesForBook, formatEntryNum } from '../lib/entries'
import { DoctrineHeader, DoctrineLegend, CreationAssessment } from '../components/DoctrineChrome'
import { stanceClass } from '../lib/stance'

export default function DoctrineCheckReport() {
  const { id } = useParams()
  const navigate = useNavigate()
  const notice=useLocation().state?.notice
  const user = useAuth()
  const [check, setCheck] = useState(null) // null = loading, false = not found
  const [libraryReady, setLibraryReady] = useState(false)
  const [libraryError, setLibraryError] = useState('')
  const [addingBook, setAddingBook] = useState(false)
  const [labelBook, setLabelBook] = useState(null) // just added; offer a shelf label
  const [linkedBook, setLinkedBook] = useState(null) // the shelf book this check's ISBN matches, if any
  const [bookNotes, setBookNotes] = useState(null) // notes taken while reading that book
  const [confessionSlug, setConfessionSlug] = useState(preferencesFor(user).confession)
  const [comparisonEvidence, setComparisonEvidence] = useState(null)
  const [comparisonMode, setComparisonMode] = useState('quick')
  const [rerunning, setRerunning] = useState(null)
  const [rerunError, setRerunError] = useState('')
  const [comparing, setComparing] = useState(false)
  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)

  async function load() {
    const { data } = await supabase.from('theology_checks').select('*').eq('id', id).single()
    setCheck(data || false)
    setComparisonEvidence(null)
    setComparisonMode('quick')
    setRerunError('')
    setLinkedBook(null)
    setBookNotes(null)
    setLibraryReady(false)
    setLibraryError('')
    try {
      if (data?.kind === 'book') {
        const book = findCheckBook(data, await loadCheckLibrary(user.id))
        setLinkedBook(book)
        if (book) setBookNotes(await listEntriesForBook(user.id, book.id))
      }
      setLibraryReady(true)
    } catch (err) { setLibraryError(err.message) }

  }

  useEffect(() => {
    load()
  }, [id])

  async function addToLibrary() {
    setAddingBook(true)
    setLibraryError('')
    try {
      const existing = findCheckBook(check, await loadCheckLibrary(user.id))
      if (existing) { setLinkedBook(existing); return }
      const { data, error } = await supabase.from('books').insert({
        user_id: user.id, title: check.title, author: check.authors || null,
        isbn: check.isbn || null, cover_url: check.cover_url || null,
        reading_status: 'unread', tags: [],
      }).select('id,title,author,isbn').single()
      if (error) throw error
      setLinkedBook(data)
      setBookNotes([])
      setLabelBook(data)
    } catch (err) { setLibraryError(err.message) }
    finally { setAddingBook(false) }
  }

  // Run a fresh report instead of rewriting an earlier verdict or its notes.
  async function runAgain(mode) {
    setRerunning(mode)
    setRerunError('')
    try {
      const subject = check.kind==='book' ? {kind:'book',title:check.title,authors:check.authors,isbn:check.isbn} : {kind:'person',name:check.name}
      const assessment=await assessSubject({...subject,mode})
      const nextId=crypto.randomUUID()
      const row={...subject,id:nextId,cover_url:check.cover_url||null,tags:check.tags||[],is_wishlist:false,followups:[],confession_comparisons:{},created_at:new Date().toISOString(),...mapAssessmentToRow(assessment)}
      const {error}=await checksInsert(row)
      if(error)throw new Error(error)
      navigate('/checks/'+nextId)
    }catch(err){setRerunError(err.message)}finally{setRerunning(null)}
  }

  async function handleCompare() {
    const confession = CONFESSIONS.find((c) => c.slug === confessionSlug)
    if (!confession) return
    setComparing(true)
    try {
      const subject =
        check.kind === 'book'
          ? { kind: 'book', title: check.title, authors: check.authors, isbn: check.isbn }
          : { kind: 'person', name: check.name }
      const result = await compareConfession(subject, confession.name, confession.wideScope, comparisonMode==='textual'?(comparisonEvidence || materialFromReport(check)):undefined, comparisonMode)
      const nextComparisons = {
        ...(check.confession_comparisons || {}),
        [`${confessionSlug}:${FRAMEWORK}:v${ASSESSMENT_VERSION}:${comparisonMode}`]: { ...result, name: confession.name },
      }
      const { error } = await checksUpdate(id, { confession_comparisons: nextComparisons })
      if (error) throw new Error(error)
      setCheck({ ...check, confession_comparisons: nextComparisons })
    } catch (err) {
      alert('Could not run comparison: ' + err.message)
    } finally {
      setComparing(false)
    }
  }

  async function handleAsk(e) {
    e.preventDefault()
    if (!question.trim()) return
    setAsking(true)
    try {
      const checkContext = assessmentContext(check)
      const { answer, evidence } = await askFollowup(checkContext, question.trim())
      const nextFollowups = [...(check.followups || []), { question: question.trim(), answer, evidence, evidenceMode: 'recorded-context-only', ts: new Date().toISOString() }]
      const { error } = await checksUpdate(id, { followups: nextFollowups })
      if (error) throw new Error(error)
      setCheck({ ...check, followups: nextFollowups })
      setQuestion('')
    } catch (err) {
      alert('Could not get an answer: ' + err.message)
    } finally {
      setAsking(false)
    }
  }

  if (check === null) {
    return (
      <div className="max-w-[1080px] mx-auto text-center py-24 page" style={{ opacity: 0.5 }}>
        Loading…
      </div>
    )
  }
  if (check === false) {
    return (
      <div className="max-w-[1080px] mx-auto page">
        <p>Check not found.</p>
        <Link to="/checks" className="btn btn-secondary">
          ← Doctrine Check
        </Link>
      </div>
    )
  }

  const VerdictIcon = verdictIcon(check.verdict)
  const label = check.title || check.name
  const modern = isNewAssessment(check)

  return (
    <div className="page doctrine-desk">
      <DoctrineHeader report/>{notice&&<p role="status">{notice}</p>}
      <div className="doctrine-layout"><div className="doctrine-main">
      <div className="card-meta mb-3">
        <Link to="/checks" className="hover:underline">
          Doctrine Check
        </Link>{' '}
        / {label}
      </div>

      {/* Subject header */}
      <div className="card mb-6" style={{ padding: '20px 24px' }}>
        <div className="flex gap-4 items-start">
          {check.kind === 'book' ? (
            <div className="rounded-sm shrink-0 overflow-hidden bg-neutral-200" style={{ width: 96, height: 144 }}>
              {check.cover_url && <img src={check.cover_url} alt="" className="w-full h-full object-cover" />}
            </div>
          ) : (
            <div className="rounded-full shrink-0 flex items-center justify-center bg-neutral-200" style={{ width: 96, height: 96 }}>
              <User size={36} strokeWidth={2.75} style={{ opacity: 0.5 }} />
            </div>
          )}
          <div className="flex-1">
            <h2 className="!mb-1" style={{ font: '600 22px/1.4 Literata, serif' }}>
              {label}
            </h2>
            {check.kind === 'book' && check.authors && <div className="card-meta mb-2">{check.authors}</div>}
            <span className={`tag ${verdictClass(check.verdict)} flex items-center gap-1 w-fit`} style={{ fontSize: 13 }}>
              <VerdictIcon size={14} strokeWidth={2.75} />
              {assessmentVerdictLabel(check)}
            </span>
            {check.tags?.length > 0 && (
              <div className="flex gap-1.5 flex-wrap mt-2">
                {check.tags.map((t) => (
                  <span key={t} className="tag tag-neutral">
                    {t}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
        <p className="mt-3" style={{ fontSize: 12.5, opacity: 0.75, lineHeight: 1.5 }}>
          <b>AI-assisted assessment:</b> this evaluation is a study aid, not a final theological authority. AI can make
          mistakes or miss important context — examine its conclusions in light of Scripture, prayerfully seeking the
          guidance of the Holy Spirit.{' '}
          <span style={{ fontStyle: 'italic' }}>
            "Examining the Scriptures daily to see if these things were so." — Acts 17:11
          </span>
        </p>
      </div>

      <section className="card mb-4"><h3>Assessment framework</h3><strong>{frameworkLabel(check)}</strong><p className="card-meta">{assessmentModeLabel(check)}</p><p>{modern ? FRAMEWORK_EXPLANATION : 'This report was recorded under its original framework. The stored verdict has not been reinterpreted. Historical findings may not contain verified quotations or source citations.'}</p></section>
      <div className="doctrine-overall" data-verdict={verdictClass(check.verdict)}><VerdictIcon size={42}/><div><div className="card-kicker">{modern?"Core evangelical assessment":"Recorded overall assessment"}</div><h2>{assessmentVerdictLabel(check)}</h2><p>{check.summary}</p></div></div>
      <section className="card mb-4"><h3>Run a new assessment</h3><p className="card-meta">Review this book or teacher at another level. The original report and its linked notes are preserved.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary" disabled={!!rerunning} onClick={()=>runAgain('quick')}>{rerunning==='quick'?'Checking…':'Quick Check'}</button>
          <button type="button" className="btn btn-primary" disabled={!!rerunning} onClick={()=>runAgain('research')}>{rerunning==='research'?'Researching…':'Research Check'}</button>
          <Link className="btn btn-secondary" to="/checks" state={{assessmentMode:'textual',assessmentSubject:{kind:check.kind,title:check.title,authors:check.authors,isbn:check.isbn,name:check.name}}}>Textual Analysis</Link>
        </div>{rerunError&&<p role="alert">{rerunError}</p>}
      </section>
      <CreationAssessment value={check.creation_view}/>
      <Link to="/notebook/new" state={{note_type:'doctrine_check',doctrine_check_id:check.id,title:`Notes on ${check.title||check.name}`,shelf_book_id:linkedBook?.id}}>Add a linked note →</Link>
      <Link to={`/notebook?doctrine=${check.id}`} className="btn btn-ghost">Related notes →</Link>
      {labelBook && <div className="mb-3"><AddedBookLabel key={labelBook.id} book={labelBook} userId={user.id} onDone={() => setLabelBook(null)} /></div>}
      {linkedBook && <Link className="btn btn-secondary mb-3" to={`/shelf/${linkedBook.id}?tab=doctrine`}>In your library · View book →</Link>}
      {check.kind === 'book' && !linkedBook && <button className="btn btn-secondary mb-3" disabled={!libraryReady || addingBook} onClick={addToLibrary}>{addingBook ? 'Adding…' : libraryReady ? 'Add to my library' : 'Checking your library…'}</button>}
      {libraryError && <p role="alert">Could not update library information: {libraryError} <button className="btn btn-ghost" onClick={load}>Retry</button></p>}
      <div className="doctrine-counts"><span>{check.strengths?.length || 0} points of alignment</span><span>{check.concerns?.length || 0} points of concern</span><span>Confidence: {check.confidence || 'Unknown'}</span></div>
      {modern ? <section className="card mb-4"><h2 className="card-title">Doctrinal analysis and evidence</h2><EvidenceFindings details={check.assessment_details}/></section> : <section className="card doctrine-analysis"><h2 className="card-title">Doctrinal Analysis</h2><table><thead><tr><th scope="col">Finding</th><th scope="col">Recorded assessment</th></tr></thead><tbody>{(check.strengths || []).map((text,i)=><tr key={`strength-${i}`}><td>Alignment</td><td>{text}</td></tr>)}{(check.concerns || []).map((text,i)=><tr key={`concern-${i}`}><td>Concern / difference</td><td>{text}</td></tr>)}{!check.strengths?.length && !check.concerns?.length && <tr><td colSpan={2}>No individual findings were recorded. See the overall assessment.</td></tr>}</tbody></table></section>}
      <div className="doctrine-report-columns">
        {/* Left column */}
        <div className="flex flex-col gap-6">
          <div>
            <h4 className="mb-2">Recorded summary</h4>
            <p style={{ fontSize: 17, lineHeight: 1.6 }}>{check.summary}</p>
          </div>

          {check.alternative_suggestion && (
            <div className="card">
              <div className="card-kicker">A sounder alternative</div>
              <div style={{ fontSize: 14.5, lineHeight: 1.6 }}>{check.alternative_suggestion}</div>
            </div>
          )}

          {check.denominational_note && (
            <p className="card-meta">{check.denominational_note}</p>
          )}

          {linkedBook && bookNotes?.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="!mb-0">Your notes on this book</h4>
                <Link to={`/reading/${linkedBook.id}`} className="text-sm hover:underline">
                  Continue reading →
                </Link>
              </div>
              <div className="flex flex-col gap-3">
                {bookNotes.map((n) => (
                  <Link key={n.id} to={`/notebook/${n.id}`} className="card hover:shadow-sm" style={{ padding: '14px 16px' }}>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="card-meta">
                        no. {formatEntryNum(n.number)} · {new Date(n.created_at).toLocaleDateString()}
                      </div>
                      {n.stance && <span className={`tag ${stanceClass(n.stance)}`}>{n.stance}</span>}
                    </div>
                    {n.title && <div className="card-title !text-[14px] mb-0.5">{n.title}</div>}
                    {n.ref && <div className="card-meta mb-1">{n.ref}</div>}
                    <p className="card-body">{n.body}</p>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Ask about this check */}
          <div>
            <h4 className="mb-2">Ask about this check</h4><p className="card-meta">Follow-ups use this report’s original framework and recorded evidence. They cannot retrieve additional sources.</p>
            {check.followups?.length > 0 && (
              <div className="flex flex-col gap-3 mb-3">
                {check.followups.map((f, i) => (
                  <div key={i} className="card" style={{ background: 'var(--color-accent-100)' }}>
                    <div style={{ fontSize: 14, fontWeight: 500 }}>{f.question}</div>
                    <div className="card-meta">{f.evidenceMode==='recorded-context-only' ? 'AI interpretation of recorded evidence; no new source access' : 'Historical AI answer · evidence not separately verified'}</div><div style={{ fontSize: 13.5, lineHeight: 1.6 }}>{f.answer}</div>{f.evidence&&<details className="doctrine-followup-evidence"><summary>Recorded evidence and limits</summary><dl><dt>Direct quotations</dt><dd>{f.evidence.quotes?.length?f.evidence.quotes.map((q,j)=><blockquote key={j}>“{q.text}” <small>{q.location||'Location not supplied'}</small></blockquote>):'None cited from the report.'}</dd><dt>External supporting sources</dt><dd>{f.evidence.sources?.length?f.evidence.sources.map((q,j)=><SupportingSource key={j} source={q}/>):'None cited from the report.'}</dd><dt>Missing / insufficient evidence</dt><dd>{f.evidence.gap}</dd></dl></details>}
                  </div>
                ))}
              </div>
            )}
            <form onSubmit={handleAsk} className="flex gap-2">
              <input
                className="input"
                aria-label="Follow-up question" placeholder="Ask a follow-up question…"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                disabled={asking}
              />
              <button type="submit" className="btn btn-secondary shrink-0" disabled={asking || !question.trim()}>
                {asking ? <Loader2 size={14} strokeWidth={2.75} className="animate-spin" /> : 'Ask'}
              </button>
            </form>
          </div>
        </div>

        {/* Right rail */}
        <div className="flex flex-col gap-4" id="doctrine-comparison">
          <div className="card">
            <div className="card-title">Measured against</div>
            <div className="card-body">{frameworkLabel(check)}</div><p className="card-meta">Optional comparisons do not change the primary verdict.</p>

            <div className="field mt-1">
              <label htmlFor="confession-select">Compare against another</label>
              <select id="confession-select" className="input" value={confessionSlug} onChange={(e) => setConfessionSlug(e.target.value)}>
                <option value="none">Choose a comparison…</option>{CONFESSIONS.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <AssessmentModePicker name="comparison-mode" value={comparisonMode} onChange={setComparisonMode} disabled={comparing}/>
            {comparisonMode==='textual'&&<EvidenceFields value={comparisonEvidence || materialFromReport(check)} onChange={setComparisonEvidence} disabled={comparing} expanded/>}
            <button type="button" className="btn btn-secondary btn-block" onClick={handleCompare} disabled={comparing || confessionSlug==='none' || (comparisonMode==='textual'&&!(comparisonEvidence||materialFromReport(check)).excerpt?.trim())}>
              {comparing ? 'Comparing…' : 'Compare'}
            </button>
          </div>

          {Object.entries(check.confession_comparisons || {}).map(([slug, comp]) => {
            const CompIcon = verdictIcon(comp.verdict)
            return (
              <div key={slug} className="card">
                <div className="card-title !text-[14px]">{comp.name}</div>
                <span className={`tag ${verdictClass(comp.verdict)} flex items-center gap-1 w-fit`}>
                  <CompIcon size={12} strokeWidth={2.75} />
                  {assessmentVerdictLabel({verdict:comp.verdict,assessment_details:comp.details})}
                </span>
                <div className="card-body">{comp.summary}</div>{comp.details?.framework===FRAMEWORK?<EvidenceFindings details={comp.details} comparison/>:<><p className="card-meta">Historical comparison · stored findings, evidence not separately verified</p>{(comp.strengths||[]).map((t,i)=><p key={i}>Alignment: {t}</p>)}{(comp.concerns||[]).map((t,i)=><p key={i}>Concern / difference: {t}</p>)}</>}
              </div>
            )
          })}

          <div className="card">
            <div className="card-title">Confidence</div>
            <div className="card-body">
              {check.confidence || 'Unknown'}
              {check.confidence_note && <div className="mt-1">{check.confidence_note}</div>}
            </div>
          </div>


        </div>
      </div>
      </div><DoctrineLegend/></div>
    </div>
  )
}
