import { assessmentModeLabel, assessmentVerdictLabel } from '../../supabase/functions/_shared/doctrineFramework.js'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, ScanBarcode, ShieldAlert, ShieldCheck, ShieldQuestion, X } from 'lucide-react'
import BookCover from './BookCover'
import { supabase } from '../lib/supabase'
import { fetchBookByISBN } from '../lib/googleBooks'
import { verdictClass } from '../lib/verdict'
import { ruleFor } from '../lib/verdictRules'
import { newestCheckFor, ownedBook, shortSummary } from '../lib/scanCheck'

const dateLabel = value => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

// The newest saved check for this ISBN, from anyone's checks (assessments are shared), so a
// book that has been checked before shows its verdict without another paid assessment.
async function savedCheckFor(isbn) {
  const { data, error } = await supabase.from('theology_checks').select('id,isbn,created_at').eq('kind', 'book').not('isbn', 'is', null)
  if (error) throw error
  const newest = newestCheckFor(isbn, data)
  if (!newest) return null
  const full = await supabase.from('theology_checks').select('*').eq('id', newest.id).single()
  if (full.error) throw full.error
  return full.data
}

// Compact result shown after a barcode scan (remounted per scan through its key, so state starts fresh): the book, and its verdict if one is known.
// A new check runs only when the person asks for it, since each one is a paid assessment.
export default function ScanResult({ isbn, library, rules, runCheck, onScanAgain, onTypeDetails, onClose }) {
  const heading = useRef(null)
  const libraryRef = useRef(library)
  useEffect(() => { libraryRef.current = library }, [library])
  const [book, setBook] = useState(null)
  const [check, setCheck] = useState(null)
  const [phase, setPhase] = useState('looking') // looking | ready | notfound | checking
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([fetchBookByISBN(isbn), savedCheckFor(isbn).catch(() => null)]).then(([found, saved]) => {
      if (!active) return
      const owned = ownedBook(isbn, libraryRef.current)
      const details = found || (saved && { title: saved.title, author: saved.authors, cover_url: saved.cover_url }) || (owned && { title: owned.title, author: owned.author })
      if (!details?.title) { setPhase('notfound'); return }
      setBook({ ...details, isbn })
      setCheck(saved)
      setPhase('ready')
    })
    return () => { active = false }
  }, [isbn])

  useEffect(() => { heading.current?.scrollIntoView({ block: 'nearest' }); heading.current?.focus({ preventScroll: true }) }, [phase])

  async function runScannedCheck(mode = 'quick') {
    setPhase('checking'); setError('')
    try {
      setCheck(await runCheck({ kind: 'book', title: book.title, authors: book.author || '', isbn, description: book.description || '', mode }, { cover_url: book.cover_url }))
      setPhase('ready')
    } catch (err) {
      setError(err.message || 'The check could not be completed.')
      setPhase('ready')
    }
  }

  const owned = ownedBook(isbn, library)
  const rule = book ? ruleFor(owned || { author: book.author }, rules) : null
  const verdict = check?.verdict || rule?.verdict || null
  const cls = verdictClass(verdict)
  const icon = cls === 'verdict-sound' ? <ShieldCheck size={18} aria-hidden="true" /> : ['verdict-caution', 'verdict-concern'].includes(cls) ? <ShieldAlert size={18} aria-hidden="true" /> : <ShieldQuestion size={18} aria-hidden="true" />
  const concern = ['verdict-caution', 'verdict-concern'].includes(verdictClass(check?.verdict)) ? check?.concerns?.[0] : null

  return <section className="card scan-result" aria-labelledby="scan-result-title" aria-busy={phase === 'looking' || phase === 'checking'}>
    <button type="button" className="scan-result-close" aria-label="Close scan result" onClick={onClose}><X size={18} aria-hidden="true" /></button>
    {phase === 'looking' && <h2 id="scan-result-title" ref={heading} tabIndex={-1} className="scan-result-status"><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Looking up ISBN {isbn}…</h2>}

    {phase === 'notfound' && <>
      <h2 id="scan-result-title" ref={heading} tabIndex={-1}>No book found for ISBN {isbn}</h2>
      <p className="scan-result-muted">The barcode may have misread, or the book isn’t listed. You can type the title instead.</p>
      <div className="scan-result-actions">
        <button type="button" className="btn btn-primary" onClick={onScanAgain}><ScanBarcode size={16} aria-hidden="true" /> Scan again</button>
        <button type="button" className="btn btn-secondary" onClick={() => onTypeDetails({ isbn })}>Type the title</button>
      </div>
    </>}

    {book && (phase === 'ready' || phase === 'checking') && <>
      <div className="scan-result-book">
        <BookCover book={{ ...book, cover_url: book.cover_url || check?.cover_url }} compact />
        <div>
          <h2 id="scan-result-title" ref={heading} tabIndex={-1}>{book.title}</h2>
          {book.author && <p className="scan-result-muted">{book.author}</p>}
          {owned && <Link className="tag scan-result-owned" to={`/shelf/${owned.id}`}>In your library</Link>}
        </div>
      </div>

      {phase === 'checking' && <p className="scan-result-status" role="status"><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Checking… this can take a little while.</p>}

      {phase === 'ready' && verdict && <div className="scan-result-verdict" data-verdict={cls}>
        <span className={`tag ${cls}`}>{icon} {check ? assessmentVerdictLabel(check) : verdict}</span>
        {rule && <p className="scan-result-muted">From your author rule for {rule.author}{check?.verdict && check.verdict !== rule.verdict ? `. The saved check says ${check.verdict}.` : '.'}</p>}
        {check && <p className="scan-result-muted">{assessmentModeLabel(check)} · Checked {dateLabel(check.created_at)}{check.confidence ? ` · ${check.confidence} confidence` : ''}</p>}
        {check?.summary && <p className="scan-result-summary">{shortSummary(check.summary)}</p>}
        {check?.assessment_details?.findings?.filter(f => ['baptism', 'polity'].includes(f.topic) && f.status === 'distinctive').map((f, i) => <p key={f.topic + i} className="scan-result-muted"><strong>{f.topic === 'baptism' ? 'Baptism' : 'Polity'} (distinctive):</strong> {shortSummary(f.claim, 160)}</p>)}
        {concern && <p className="scan-result-concern"><strong>Main concern:</strong> {shortSummary(concern, 160)}</p>}
      </div>}

      {phase === 'ready' && !verdict && <p className="scan-result-muted">Not checked yet. Quick Check offers a preliminary AI assessment against shared evangelical beliefs, with a separate Baptist perspective.</p>}
      {error && <p className="scan-result-error" role="alert">{error}</p>}

      {phase === 'ready' && <div className="scan-result-actions">
        {check ? <Link className="btn btn-primary" to={`/checks/${check.id}`}>Full report</Link>
          : <button type="button" className="btn btn-primary" onClick={()=>runScannedCheck('quick')}>{rule ? 'Run Quick Check anyway' : 'Run Quick Check'}</button>}
        <button type="button" className="btn btn-secondary" onClick={()=>runScannedCheck('research')}>Research Check</button>
        <button type="button" className="btn btn-secondary" onClick={onScanAgain}><ScanBarcode size={16} aria-hidden="true" /> Scan another</button>
        {!check && <button type="button" className="btn btn-ghost" onClick={() => onTypeDetails({ isbn, title: book.title, authors: book.author || '' })}>Edit details</button>}
      </div>}
    </>}
  </section>
}
