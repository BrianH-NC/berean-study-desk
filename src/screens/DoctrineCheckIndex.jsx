import { assessmentContext, frameworkLabel, assessmentModeLabel, assessmentVerdictLabel } from '../../supabase/functions/_shared/doctrineFramework.js'
import { FrameworkDescription, EvidenceFields, AssessmentModePicker } from '../components/DoctrineEvidence'
import CreatePanel from '../components/CreatePanel'
import FindMissingCovers from '../components/FindMissingCovers'
import { useAuth } from '../App'
import { loadCheckLibrary } from '../lib/checkLibrary'
import { findCheckBook } from '../lib/checkLibraryMatch'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Search as SearchIcon, User, Loader2, ScanBarcode, Camera, Images } from 'lucide-react'
import { verdictClass, verdictIcon } from '../lib/verdict'
import {
  assessSubject, askFollowup, checksList, checksSetHidden, checksInsert, checksUpdate, listHolyShelfUnchecked, mapAssessmentToRow,
} from '../lib/theologyCheck'
import { loadVerdictRules } from '../lib/verdictData'
import ScanResult from '../components/ScanResult'
import { identifyShelfPhoto } from '../lib/shelfPhoto'
import { DoctrineHeader, DoctrineLegend } from '../components/DoctrineChrome'
import { saveTopicLink } from '../lib/topics'
import BarcodeScanner from '../components/BarcodeScanner'
import { preloadBarcodeReaderWhenIdle } from '../lib/barcodeReader'

const VERDICT_FILTERS = ['All', 'Sound', 'Caution', 'Concern', 'Distinctive', 'Unable to Assess']

function verdictBucket(verdict) {
  if (!verdict) return 'Unable to Assess'
  if (verdict.startsWith('Sound')) return 'Sound'
  if (verdict.startsWith('Caution')) return 'Caution'
  if (verdict.startsWith('Concern')) return 'Concern'
  if (verdict.startsWith('Baptism')) return 'Distinctive'
  return 'Unable to Assess'
}

export default function DoctrineCheckIndex() {
  useEffect(() => { preloadBarcodeReaderWhenIdle() }, [])
  const navigate = useNavigate()
  const location = useLocation()
  const topicContext = location.state?.topicContext
  const prefill = location.state?.assessmentSubject
  const user = useAuth()
  const [library, setLibrary] = useState([])
  useEffect(() => { let active = true; loadCheckLibrary(user.id).then(books => { if (active) setLibrary(books) }).catch(() => {}); return () => { active = false } }, [user.id])
  const [rules, setRules] = useState([])
  useEffect(() => { let active = true; loadVerdictRules(user.id).then(rows => { if (active) setRules(rows) }).catch(() => {}); return () => { active = false } }, [user.id])

  const [hiddenOnly, setHiddenOnly] = useState(false)
  const [changingVisibility, setChangingVisibility] = useState(null)
  const [visibilityError, setVisibilityError] = useState('')
  const [checks, setChecks] = useState(null) // null = loading
  const [unchecked, setUnchecked] = useState(null)
  const [checkingIsbn, setCheckingIsbn] = useState(null) // isbn currently being checked from the shelf panel

  const [subjectKind, setSubjectKind] = useState(prefill?.kind || 'book')
  const [title, setTitle] = useState(prefill?.title || '')
  const [authors, setAuthors] = useState(prefill?.authors || '')
  const [isbn, setIsbn] = useState(prefill?.isbn || '')
  const [name, setName] = useState(prefill?.name || '')
  const [mode, setMode] = useState(location.state?.assessmentMode || 'quick')
  const [evidence, setEvidence] = useState({})
  const [running, setRunning] = useState(false)
  const [runError, setRunError] = useState('')
  const [scanParams, setScanParams] = useSearchParams()
  // The phone's Doctrine Check tab links here with ?scan=1 so the camera opens straight away.
  const [showScanner, setShowScanner] = useState(() => scanParams.get('scan') === '1')
  useEffect(() => { if (scanParams.get('scan') === '1') { setShowScanner(true); setScanParams(params => { params.delete('scan'); return params }, { replace: true }) } }, [scanParams, setScanParams])
  const [scanned, setScanned] = useState(null) // { isbn, key } of the barcode whose compact result is showing
  const titleInput = useRef(null)

  const shelfFileRef = useRef(null)
  const [showShelfScan, setShowShelfScan] = useState(false)
  const [shelfPhotoUrl, setShelfPhotoUrl] = useState(null)
  const [shelfScanning, setShelfScanning] = useState(false)
  const [shelfScanError, setShelfScanError] = useState('')
  const [shelfFound, setShelfFound] = useState(null) // [{ title, author, confidence, include }]
  const [shelfChecking, setShelfChecking] = useState(false)
  const [shelfProgress, setShelfProgress] = useState(null) // { done, total }

  const [verdictFilter, setVerdictFilter] = useState('All')
  const [kindFilter, setKindFilter] = useState('All')
  const [query, setQuery] = useState('')

  async function loadChecks() {
    try {
      const { data } = await checksList(hiddenOnly)
      setChecks(data || [])
    } catch (err) {
      alert('Could not load checks: ' + err.message)
      setChecks([])
    }
  }

  async function loadUnchecked() {
    try {
      const { data } = await listHolyShelfUnchecked()
      setUnchecked(data || [])
    } catch {
      setUnchecked([])
    }
  }

  useEffect(() => {
    loadUnchecked()
  }, [])

  useEffect(() => { loadChecks() }, [hiddenOnly])

  const stats = useMemo(() => {
    if (!checks) return null
    const s = { total: checks.length, Sound: 0, Caution: 0, Concern: 0, Distinctive: 0, 'Unable to Assess': 0 }
    checks.forEach((c) => {
      s[verdictBucket(c.verdict)]++
    })
    return s
  }, [checks])

  const filtered = useMemo(() => {
    if (!checks) return []
    let list = checks
    if (verdictFilter !== 'All') list = list.filter((c) => verdictBucket(c.verdict) === verdictFilter)
    if (kindFilter !== 'All') list = list.filter((c) => c.kind === kindFilter)
    if (query.trim()) {
      const q = query.trim().toLowerCase()
      list = list.filter(
        (c) => c.title?.toLowerCase().includes(q) || c.name?.toLowerCase().includes(q) || c.authors?.toLowerCase().includes(q)
      )
    }
    return [...list].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  }, [checks, verdictFilter, kindFilter, query])

  async function changeVisibility(check) {
    if (!hiddenOnly && !window.confirm(`Remove “${check.title || check.name}” from your view? You can restore it from Hidden checks. The shared assessment and library book will remain.`)) return
    setChangingVisibility(check.id)
    setVisibilityError('')
    try {
      await checksSetHidden(check.id, !hiddenOnly)
      setChecks(current => current.filter(row => row.id !== check.id))
    } catch (err) {
      setVisibilityError(err.message)
    } finally {
      setChangingVisibility(null)
    }
  }

  async function runCheck(subject, extraRowFields = {}) {
    const assessment = await assessSubject(subject)
    const id = crypto.randomUUID()
    const row = {
      id,
      kind: subject.kind,
      isbn: subject.isbn || null,
      title: subject.title || null,
      authors: subject.authors || null,
      name: subject.name || null,
      cover_url: extraRowFields.cover_url || null,
      tags: extraRowFields.topicFocus ? [extraRowFields.topicFocus.name] : [],
      is_wishlist: false,
      followups: [],
      confession_comparisons: {},
      created_at: new Date().toISOString(),
      ...mapAssessmentToRow(assessment),
    }
    const { error } = await checksInsert(row)
    if (error) throw new Error(error)
    if(extraRowFields.topicFocus){
      const topic=extraRowFields.topicFocus
      try{
        await saveTopicLink(user.id,topic.key,'doctrine_check',id,row.title||row.name)
        const question=`Evaluate this subject specifically in relation to ${topic.name}. Explain its teaching, relevant Scripture, and any doctrinal concerns. Distinguish documented evidence from uncertainty.`
        const {answer,evidence}=await askFollowup(assessmentContext(row),question)
        const result=await checksUpdate(id,{followups:[{question,answer,evidence,evidenceMode:'recorded-context-only',ts:new Date().toISOString()}]})
        if(result.error)throw new Error(result.error)
      }catch{const failure=new Error('The main assessment was saved, but the topic follow-up or link could not be completed. You can retry a topic question below.');failure.savedId=id;throw failure}
    }
    return row
  }

  async function handleNewCheck(e) {
    e.preventDefault()
    setRunError('')
    setRunning(true)
    try {
      const subject =
        subjectKind === 'book'
          ? { kind: 'book', title: title.trim(), authors: authors.trim(), isbn: isbn.trim() || null }
          : { kind: 'person', name: name.trim() }
      if (mode==='textual' && !evidence.excerpt?.trim()) throw new Error('Add an excerpt for Textual Analysis, or choose Quick Check or Research Check.')
      const { id } = await runCheck({...subject,mode,...(mode==='textual'?{evidence}:{})}, {topicFocus:topicContext})
      navigate(`/checks/${id}`)
    } catch (err) {
      if(err.savedId)navigate(`/checks/${err.savedId}`,{state:{notice:err.message}});else setRunError(err.message)
    } finally {
      setRunning(false)
    }
  }

  function handleScan(scannedIsbn) {
    setShowScanner(false)
    setSubjectKind('book')
    setScanned({ isbn: scannedIsbn, key: Date.now() })
  }

  // Scanned checks reload the history so the new row appears below.
  async function runScannedCheck(subject, extraRowFields) {
    const row = await runCheck(subject, extraRowFields)
    loadChecks()
    return row
  }

  function typeScannedDetails(details) {
    setScanned(null)
    setSubjectKind('book')
    setIsbn(details.isbn || '')
    if (details.title !== undefined) setTitle(details.title)
    if (details.authors !== undefined) setAuthors(details.authors)
    requestAnimationFrame(() => titleInput.current?.focus())
  }

  async function handleCheckShelfBook(book) {
    setCheckingIsbn(book.isbn)
    try {
      const { id } = await runCheck(
        { kind: 'book', title: book.title, authors: book.author, isbn: book.isbn },
        { cover_url: book.cover_url }
      )
      navigate(`/checks/${id}`)
    } catch (err) {
      alert('Could not run check: ' + err.message)
      setCheckingIsbn(null)
    }
  }

  async function handleShelfFileChange(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setShelfPhotoUrl(URL.createObjectURL(file))
    setShelfFound(null)
    setShelfScanError('')
    setShelfScanning(true)
    try {
      const result = await identifyShelfPhoto(file)
      setShelfFound((result.books || []).map((b) => ({ ...b, include: true })))
    } catch (err) {
      setShelfScanError(err.message)
    } finally {
      setShelfScanning(false)
    }
  }

  function updateShelfFound(i, patch) {
    setShelfFound((prev) => prev.map((b, idx) => (idx === i ? { ...b, ...patch } : b)))
  }

  // Runs checks sequentially (not in parallel) -- each is a real paid Anthropic
  // call, so the user sees exactly what's running and can't accidentally fire
  // a burst of simultaneous requests.
  async function handleRunShelfChecks() {
    const toRun = shelfFound.filter((b) => b.include && b.title?.trim())
    if (toRun.length === 0) return
    setShelfChecking(true)
    let done = 0
    setShelfProgress({ done, total: toRun.length })
    for (const b of toRun) {
      try {
        await runCheck({ kind: 'book', title: b.title.trim(), authors: b.author?.trim() || '' })
      } catch {
        // Continue with the rest even if one subject fails to resolve.
      }
      done++
      setShelfProgress({ done, total: toRun.length })
    }
    setShelfChecking(false)
    setShelfFound(null)
    setShelfPhotoUrl(null)
    await loadChecks()
  }

  return (
    <div className="page doctrine-desk doctrine-index">
      <DoctrineHeader/>
      <div className="doctrine-layout is-single"><div className="doctrine-main"><DoctrineLegend compact/>
      {scanned && <ScanResult key={scanned.key} isbn={scanned.isbn} library={library} rules={rules} runCheck={runScannedCheck}
        onScanAgain={() => setShowScanner(true)} onTypeDetails={typeScannedDetails} onClose={() => setScanned(null)} />}

      {/* New check card */}
      <CreatePanel title="Check a book or teacher" editing={!!topicContext || !!prefill} defaultOpen>
      <div className="card mb-5 doctrine-new-check" style={{ background: 'var(--color-accent-100)', padding: '18px 20px' }}>
        <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
          <div className="seg self-start">
            <button
              type="button"
              className="seg-opt"
              style={subjectKind === 'book' ? { background: 'var(--color-accent)', color: 'var(--color-bg)' } : undefined}
              onClick={() => setSubjectKind('book')}
            >
              Book or ISBN
            </button>
            <button
              type="button"
              className="seg-opt"
              style={subjectKind === 'person' ? { background: 'var(--color-accent)', color: 'var(--color-bg)' } : undefined}
              onClick={() => setSubjectKind('person')}
            >
              Author or teacher
            </button>
          </div>
          {subjectKind === 'book' && (
            <div className="flex gap-2">
              <button type="button" className="btn btn-secondary" onClick={() => setShowScanner(true)}>
                <ScanBarcode size={15} strokeWidth={2.75} />
                Scan barcode
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setShowShelfScan((v) => !v)}>
                <Images size={15} strokeWidth={2.75} />
                Scan a shelf
              </button>
            </div>
          )}
        </div>

        <FrameworkDescription/>
        {topicContext&&<p className="card-meta">Topic focus: <strong>{topicContext.name}</strong>. Choose a book or author; the check will include a focused follow-up and be linked to this topic. <Link to="/checks" state={null}>Clear topic focus</Link></p>}
        <form onSubmit={handleNewCheck} className="flex gap-2 flex-wrap items-end">
          {subjectKind === 'book' ? (
            <>
              <div className="field" style={{ minWidth: 220 }}>
                <label htmlFor="chk-title">Title</label>
                <input id="chk-title" ref={titleInput} className="input" value={title} onChange={(e) => setTitle(e.target.value)} required />
              </div>
              <div className="field" style={{ minWidth: 180 }}>
                <label htmlFor="chk-authors">Author(s)</label>
                <input id="chk-authors" className="input" value={authors} onChange={(e) => setAuthors(e.target.value)} />
              </div>
              <div className="field" style={{ minWidth: 140 }}>
                <label htmlFor="chk-isbn">ISBN (optional)</label>
                <input id="chk-isbn" className="input" value={isbn} onChange={(e) => setIsbn(e.target.value)} />
              </div>
            </>
          ) : (
            <div className="field" style={{ minWidth: 260 }}>
              <label htmlFor="chk-name">Name</label>
              <input id="chk-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
          )}
          <AssessmentModePicker value={mode} onChange={setMode} disabled={running}/>
          {mode==='textual'&&<EvidenceFields value={evidence} onChange={setEvidence} disabled={running} expanded/>}
          <button type="submit" className="btn btn-primary" disabled={running || (mode==='textual'&&!evidence.excerpt?.trim())}>
            {running ? (
              <>
                <Loader2 size={14} strokeWidth={2.75} className="animate-spin" /> Checking…
              </>
            ) : (
              mode==='research'?'Run Research Check':mode==='textual'?'Run Textual Analysis':'Run Quick Check'
            )}
          </button>
        </form>
        {runError && (
          <div className="mt-2 text-sm" style={{ color: 'var(--color-accent-800)' }}>
            {runError}
          </div>
        )}

        {unchecked && unchecked.length > 0 && (
          <div className="mt-3 pt-3" style={{ borderTop: '1px solid var(--color-divider)' }}>
            <div className="text-sm mb-2">
              Or check your shelf — <b>{unchecked.length}</b> of your books have no verdict yet.
            </div>
            <div className="flex flex-col gap-1.5 max-h-[240px] overflow-y-auto">
              {unchecked.map((b) => (
                <div key={b.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate">
                    {b.title} {b.author ? <span style={{ opacity: 0.6 }}>· {b.author}</span> : null}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary shrink-0"
                    style={{ padding: '4px 12px', fontSize: 12 }}
                    disabled={checkingIsbn === b.isbn}
                    onClick={() => handleCheckShelfBook(b)}
                  >
                    {checkingIsbn === b.isbn ? 'Checking…' : 'Check'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Scan a shelf -- for browsing a real shelf (e.g. in a store) rather
            than your own library; identifies whatever it can read from a
            photo, then runs the checks you select. Nested in this same card
            behind the button above rather than its own separate panel, since
            it's really just a third way to find a subject alongside typing
            one in or scanning a barcode. */}
        {showShelfScan && (
          <div className="mt-4 pt-4" style={{ borderTop: '1px solid var(--color-divider)' }}>
            <div className="card-body mb-2">
              Photograph any shelf — a store, a friend's study — and check whichever books you pick from what's read.
            </div>

            {!shelfFound && !shelfScanning && (
              <button type="button" className="btn btn-secondary" onClick={() => shelfFileRef.current?.click()}>
                <Camera size={15} strokeWidth={2.75} />
                Choose a photo
              </button>
            )}
            <input
              ref={shelfFileRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handleShelfFileChange}
            />

            {shelfPhotoUrl && (shelfScanning || shelfFound) && (
              <div className="flex gap-5 mt-3 flex-wrap">
                <img src={shelfPhotoUrl} alt="" className="rounded-md" style={{ width: 140, objectFit: 'cover' }} />
                <div className="flex-1" style={{ minWidth: 260 }}>
                  {shelfScanning && (
                    <div className="flex items-center gap-2" style={{ opacity: 0.7 }}>
                      <Loader2 size={16} strokeWidth={2.75} className="animate-spin" /> Reading spines…
                    </div>
                  )}
                  {shelfScanError && (
                    <div className="text-sm" style={{ color: 'var(--color-accent-800)' }}>
                      {shelfScanError}
                    </div>
                  )}
                  {shelfFound && (
                    <>
                      <div className="card-kicker mb-2">
                        {shelfFound.length} spines read · {shelfFound.filter((b) => b.include).length} selected
                      </div>
                      <div className="flex flex-col gap-1.5 mb-3" style={{ maxHeight: 280, overflowY: 'auto' }}>
                        {shelfFound.map((b, i) => (
                          <div key={i} className="flex items-center gap-2 text-sm">
                            <input type="checkbox" checked={b.include} onChange={(e) => updateShelfFound(i, { include: e.target.checked })} />
                            <input
                              className="input flex-1"
                              style={{ minHeight: 28, padding: '3px 8px', fontSize: 13 }}
                              value={b.title || ''}
                              onChange={(e) => updateShelfFound(i, { title: e.target.value })}
                            />
                            <input
                              className="input flex-1"
                              style={{ minHeight: 28, padding: '3px 8px', fontSize: 13 }}
                              value={b.author || ''}
                              onChange={(e) => updateShelfFound(i, { author: e.target.value })}
                            />
                            <span className="tag tag-neutral shrink-0" style={{ fontSize: 10 }} title={`${b.confidence} confidence`}>
                              {b.confidence}
                            </span>
                          </div>
                        ))}
                      </div>
                      {shelfChecking ? (
                        <div className="flex items-center gap-2 text-sm" style={{ opacity: 0.7 }}>
                          <Loader2 size={15} strokeWidth={2.75} className="animate-spin" />
                          Checking {shelfProgress.done} of {shelfProgress.total}…
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={handleRunShelfChecks}
                            disabled={shelfFound.filter((b) => b.include).length === 0}
                          >
                            Check {shelfFound.filter((b) => b.include).length} book
                            {shelfFound.filter((b) => b.include).length === 1 ? '' : 's'}
                          </button>
                          <button type="button" className="btn btn-secondary" onClick={() => shelfFileRef.current?.click()}>
                            Try another photo
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      </CreatePanel>
      <div className="mb-4"><FindMissingCovers books={checks} saveCover={async (book, cover) => { await checksUpdate(book.id, {cover_url: cover}) }} onComplete={loadChecks}/></div>
      {/* Filters */}
      <p className="card-meta">Counts reflect recorded verdicts under their original frameworks. New reports show baptism and polity separately.</p>
      <div className="flex items-center gap-3 flex-wrap mb-3">
        <div className="seg">
          {VERDICT_FILTERS.map((v) => (
            <button
              key={v}
              type="button"
              className="seg-opt"
              style={verdictFilter === v ? { background: 'var(--color-accent)', color: 'var(--color-bg)' } : undefined}
              onClick={() => setVerdictFilter(v)}
              aria-pressed={verdictFilter === v}
            >
              {v}{stats && <span className="seg-count">{v === 'All' ? stats.total : stats[v]}</span>}
            </button>
          ))}
        </div>
        <div className="seg">
          {['All', 'book', 'person'].map((k) => (
            <button
              key={k}
              type="button"
              className="seg-opt"
              style={kindFilter === k ? { background: 'var(--color-accent)', color: 'var(--color-bg)' } : undefined}
              onClick={() => setKindFilter(k)}
            >
              {k === 'All' ? 'All' : k === 'book' ? 'Books' : 'People'}
            </button>
          ))}
        </div>
        <div className="relative ml-auto" style={{ width: 210 }}>
          <SearchIcon size={14} strokeWidth={2.75} className="absolute top-1/2 -translate-y-1/2" style={{ left: 12, opacity: 0.5 }} />
          <input className="input" style={{ paddingLeft: 32 }} placeholder="Filter…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      <div className="flex gap-2 items-center mb-3">
        <button className="btn btn-secondary" disabled={changingVisibility !== null} onClick={() => { setChecks(null); setHiddenOnly(value => !value) }}>{hiddenOnly ? 'Back to visible checks' : 'Hidden checks'}</button>
        <span className="card-meta">{hiddenOnly ? 'Restore a check to show it again.' : 'Remove hides an assessment only for your account.'}</span>
      </div>
      {visibilityError && <p role="alert">Could not update visibility: {visibilityError}</p>}
      {/* Table */}
      {checks === null ? (
        <div className="text-center py-24" style={{ opacity: 0.5 }}>
          Loading…
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-24" style={{ opacity: 0.5 }}>
          No checks match that filter.
        </div>
      ) : (
        <div className="overflow-x-auto">
        <table className="table w-full doctrine-checks-table" style={{ minWidth: 620 }}>
          <thead>
            <tr>
              <th style={{ width: '48%' }}>Subject</th>
              <th style={{ width: '12%' }}>Type</th>
              <th style={{ width: '20%' }}>Verdict</th>
              <th style={{ width: '20%' }}>Checked</th><th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((c) => {
              const VerdictIcon = verdictIcon(c.verdict)
              return (
                <tr key={c.id} className="cursor-pointer" onClick={() => navigate(`/checks/${c.id}`)}>
                  <td>
                    <div className="flex items-center gap-2.5">
                      {c.kind === 'book' ? (
                        <div className="rounded-sm shrink-0 overflow-hidden bg-neutral-200" style={{ width: 30, height: 45 }}>
                          {c.cover_url && <img src={c.cover_url} alt="" className="w-full h-full object-cover" />}
                        </div>
                      ) : (
                        <div
                          className="rounded-full shrink-0 flex items-center justify-center bg-neutral-200"
                          style={{ width: 30, height: 30 }}
                        >
                          <User size={14} strokeWidth={2.75} style={{ opacity: 0.5 }} />
                        </div>
                      )}
                      <div>
                        <div className="doctrine-subject-title">{c.title || c.name}</div>{findCheckBook(c, library) && <span className="card-meta" style={{color: 'var(--bsd-forest)'}}>In your library</span>}
                        {c.kind === 'book' && c.authors && <div className="card-meta">{c.authors}</div>}<div className="card-meta">{frameworkLabel(c)} · {assessmentModeLabel(c)}</div>{c.assessment_details?.findings?.some(f=>f.topic==='baptism'&&f.status==='distinctive')&&<span className="tag tag-neutral">Baptism distinctive</span>}{c.assessment_details?.findings?.some(f=>f.topic==='polity'&&f.status==='distinctive')&&<span className="tag tag-neutral">Polity distinctive</span>}
                      </div>
                    </div>
                  </td>
                  <td style={{ textTransform: 'capitalize' }}>{c.kind}</td>
                  <td>
                    <span className={`tag doctrine-list-verdict ${verdictClass(c.verdict)}`} title={assessmentVerdictLabel(c)} aria-label={assessmentVerdictLabel(c)}>
                      <VerdictIcon size={12} strokeWidth={2.75} />
                      {c.verdict?.startsWith('Baptism') ? 'Distinctive' : assessmentVerdictLabel(c)}
                    </span>
                  </td>
                  <td className="card-meta">{new Date(c.created_at).toLocaleDateString()}</td>
                  <td><button type="button" className="btn btn-ghost" style={{padding:'4px 8px',fontSize:12}} aria-label={`${hiddenOnly ? 'Restore' : 'Remove'} ${c.title || c.name}`} disabled={changingVisibility !== null} onClick={event => { event.stopPropagation(); changeVisibility(c) }}>{changingVisibility === c.id ? 'Saving…' : hiddenOnly ? 'Restore' : 'Remove'}</button></td>
                </tr>
              )
            })}
          </tbody>
        </table>
        </div>
      )}

            <div className="card mb-5 doctrine-advisory-full" style={{ padding: '16px 20px', borderLeft: '3px solid var(--color-accent)' }}>
        <div className="card-title mb-1">A Note on Theological Assessments</div>
        <div className="card-body mb-1">
          The theological assessments in Berean Study Desk are generated with the assistance of artificial
          intelligence. They are intended to support careful study, comparison, and reflection — not to serve as an
          infallible judgment on a book, teacher, doctrine, or theological position.
        </div>
        <div className="card-body mb-1">
          AI can misunderstand context, overlook nuance, or reach conclusions that deserve further examination. For
          that reason, every assessment should be weighed carefully against Scripture. As the Bereans did, "they
          received the word with all eagerness, examining the Scriptures daily to see if these things were so" (Acts
          17:11).
        </div>
        <div className="card-body">
          <b>Scripture is the final authority.</b> Confessions, commentaries, teachers, and the tools in BSD can help
          us understand the faith, but they remain subordinate to the Word of God. Study prayerfully, seek wise
          counsel when appropriate, and depend on the Holy Spirit to lead into truth.
        </div>
      </div>


      </div></div>
      {showScanner && <BarcodeScanner onScan={handleScan} onClose={() => setShowScanner(false)} />}
    </div>
  )
}
