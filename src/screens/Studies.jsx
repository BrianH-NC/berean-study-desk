import CharacterContextButton from '../components/CharacterContextButton'
import {inductiveUrl} from '../lib/inductiveModel'
import AtlasContextButton from '../components/AtlasContextButton'
import { linkResources } from '../lib/researchProjects'
// Studies: Brian's long-form study guides. The index files them by category, series family and
// series with theme filters; each study reads in the app with its Reading and Booklet PDF editions;
// studies can be imported from their PDFs or generated from a topic with the series' standards.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, BookMarked, Download, FileUp, Hammer, Pencil, Plus, RefreshCw, Search, Sparkles, Trash2, X } from 'lucide-react'
import { useAuth } from '../App'
import { DEFAULT_CATEGORIES, EDITIONS, fileStudies, generationProgress, matchesFilter, pairStudyFiles, sectionLabel, tableOfContents, themeCounts, wordCount } from '../lib/studyModel'
import { buildStudyPdfs, deleteStudy, deleteSeries, getStudy, importStudyFromPdfs, listSeries, listStudies, openStudyFile, planStudy, rereadStudy, saveResponse, saveSeries, saveStudy, uploadStudyFile, writePendingSections } from '../lib/studies'
import { TEMPLATES, standardsFor } from '../../supabase/functions/_shared/studyTemplates.js'
import { StudyBlock } from '../components/StudyBlocks'
import { StudyInline,StudyReferenceProvider,StudyReferenceScope } from '../components/StudyReferences'
import { findStudyScripture,studySectionBookContexts } from '../lib/studyReferences'
import { preferencesFor } from '../lib/preferences'
import './Studies.css'


function EditionButtons({ files = [], compact = false }) {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  async function open(file) { setBusy(file.id); setError(''); try { await openStudyFile(file) } catch (e) { setError(e.message) } finally { setBusy('') } }
  const byEdition = EDITIONS.map(e => ({ ...e, file: files.find(f => f.edition === e.id) })).filter(e => e.file)
  if (!byEdition.length) return compact ? null : <p className="sd-muted">No PDF editions yet.</p>
  return <div className="sd-editions">
    {byEdition.map(e => <button key={e.id} type="button" className={`btn ${compact ? 'btn-ghost sd-edition-chip' : 'btn-secondary'}`} disabled={busy === e.file.id} onClick={() => open(e.file)} title={e.sub}>
      <Download size={16} aria-hidden="true" />{busy === e.file.id ? 'Opening…' : compact ? (e.id === 'reading' ? 'Reading PDF' : 'Booklet PDF') : e.label}
    </button>)}
    {error && <p role="alert" className="sd-error">{error}</p>}
  </div>
}

function StudyCard({ study }) {
  const cover = { description: study.cover_description }
  return <li className="sd-study-card">
    <Link to={`/studies/${study.id}`} className="sd-study-link">
      <span className="sd-study-kicker">{study.number != null ? `Study ${study.number}` : cover.description?.match(/king\s+[A-Z][\w-]+/i)?.[0] || (study.source === 'generated' ? 'Generated study' : 'Study')}{study.status !== 'ready' && <span className="sd-status">{study.status === 'generating' ? 'Writing…' : 'Draft'}</span>}</span>
      <strong>{study.title}</strong>
      {study.subtitle && <span className="sd-study-sub">{study.subtitle}</span>}
      {study.passages && <span className="sd-study-passages">{study.passages}</span>}
    </Link>
    {study.themes?.length > 0 && <ul className="sd-tags" aria-label="Themes">{study.themes.map(t => <li key={t}>{t}</li>)}</ul>}
    <EditionButtons files={study.study_files} compact />
  </li>
}

export function StudiesIndex() {
  const user = useAuth()
  const [studies, setStudies] = useState(null)
  const [series, setSeries] = useState([])
  const [error, setError] = useState('')
  const [params, setParams] = useSearchParams()
  const query = params.get('q') || ''
  const themes = params.getAll('theme')
  useEffect(() => {
    let active = true
    Promise.all([listStudies(user.id), listSeries(user.id)]).then(([st, se]) => { if (active) { setStudies(st); setSeries(se) } }).catch(e => { if (active) { setStudies([]); setError(e.message) } })
    return () => { active = false }
  }, [user.id])
  const shown = useMemo(() => (studies || []).filter(s => matchesFilter(s, { themes, query })), [studies, themes, query])
  const filtering = themes.length > 0 || query.trim() !== ''
  const filed = useMemo(() => fileStudies(shown, filtering ? series.filter(se => shown.some(s => s.series_id === se.id)) : series), [shown, series, filtering])
  const allThemes = useMemo(() => themeCounts(studies || []), [studies])
  function toggleTheme(t) { const next = new URLSearchParams(params); const list = next.getAll('theme'); next.delete('theme'); (list.includes(t) ? list.filter(x => x !== t) : [...list, t]).forEach(x => next.append('theme', x)); setParams(next, { replace: true }) }
  function setQuery(q) { const next = new URLSearchParams(params); if (q) next.set('q', q); else next.delete('q'); setParams(next, { replace: true }) }
  const [rereading, setRereading] = useState('')
  const rereadable = (studies || []).filter(s => s.source === 'imported' && (s.study_files || []).some(f => f.edition === 'reading'))
  // Reads every imported study again from its saved Reading Edition (to bring in illustrations).
  async function rereadAll() {
    if (!confirm(`Read all ${rereadable.length} imported studies again from their saved Reading Edition PDFs? Illustrations come in as pictures; your written answers, series, numbers and themes stay.`)) return
    setError(''); const failed = []
    for (const [i, st] of rereadable.entries()) {
      setRereading(`Reading ${st.title} again (${i + 1} of ${rereadable.length})…`)
      try { await rereadStudy(user.id, st.id) } catch (e) { failed.push(`${st.title}: ${e.message}`) }
    }
    setRereading('')
    if (failed.length) setError(`Some studies could not be read again. ${failed.join(' ')}`)
    listStudies(user.id).then(setStudies).catch(() => {})
  }

  return <div className="page sd-page">
    <header className="sd-head">
      <div><h1>Studies</h1><p className="sd-muted">Your study guides by category and series. Read them here, print either edition, or write a new one.</p></div>
      <div className="sd-actions">
        {rereadable.length > 0 && <button type="button" className="btn btn-ghost" disabled={!!rereading} onClick={rereadAll}><RefreshCw size={16} aria-hidden="true" />Re-read imported</button>}
        <Link className="btn btn-secondary" to="/studies/studio"><Pencil size={16} aria-hidden="true" />Publishing Studio</Link>
        <Link className="btn btn-secondary" to="/studies/import"><FileUp size={16} aria-hidden="true" />Import PDFs</Link>
        <Link className="btn btn-primary" to="/studies/new"><Sparkles size={16} aria-hidden="true" />New study</Link>
      </div>
    </header>
    {rereading && <p role="status" className="sd-work">{rereading}</p>}
    {error && <p role="alert" className="sd-error">{error.includes('study') && error.includes('exist') ? 'Studies isn’t set up in the database yet.' : error}</p>}
    {studies === null ? <p role="status">Loading studies…</p> : studies.length === 0 && series.length === 0 ? <section className="sd-card sd-empty">
      <BookMarked size={28} aria-hidden="true" /><h2>No studies yet</h2>
      <p className="sd-muted">Import the PDFs of studies you already have (both editions at once), or write a new study from a topic.</p>
      <div className="sd-actions"><Link className="btn btn-primary" to="/studies/import"><FileUp size={16} aria-hidden="true" />Import PDFs</Link><Link className="btn btn-secondary" to="/studies/new">New study</Link></div>
    </section> : <>
      <div className="sd-filters">
        <label className="sd-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Search studies</span><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search titles, passages, themes" /></label>
        {allThemes.length > 0 && <div className="sd-theme-chips" role="group" aria-label="Filter by theme">
          {allThemes.map(({ theme, count }) => <button key={theme} type="button" aria-pressed={themes.includes(theme)} className={`sd-chip${themes.includes(theme) ? ' is-on' : ''}`} onClick={() => toggleTheme(theme)}>{theme}<small>{count}</small></button>)}
          {themes.length > 0 && <button type="button" className="btn btn-ghost" onClick={() => setParams({}, { replace: true })}><X size={14} aria-hidden="true" />Clear</button>}
        </div>}
      </div>
      {filtering && shown.length === 0 && <p className="sd-muted">No study matches {themes.length ? 'every theme you picked' : 'that search'}.</p>}
      {filed.map(cat => <section key={cat.category} className="sd-category" aria-labelledby={`cat-${cat.category}`}>
        <h2 id={`cat-${cat.category}`}>{cat.category}</h2>
        {cat.families.map(fam => <div key={fam.family} className="sd-family">
          {(fam.series.length > 1 || fam.series[0]?.series.title !== fam.family) && <h3 className="sd-family-title">{fam.family}</h3>}
          {fam.series.map(({ series: se, studies: list }) => <div key={se.id} className="sd-series">
            <div className="sd-series-head">
              <div><h4>{se.title}</h4><p className="sd-muted">{TEMPLATES[se.template]?.label || 'Study'} · {list.length} {list.length === 1 ? 'study' : 'studies'}{se.description ? ` · ${se.description}` : ''}</p></div>
              <div className="sd-actions"><Link className="btn btn-ghost" to={`/studies/studio?series=${se.id}`}>Studio</Link><Link className="btn btn-ghost" to={`/studies/series/${se.id}`}><Pencil size={16} aria-hidden="true" />Standards</Link><Link className="btn btn-ghost" to={`/studies/new?series=${se.id}`}><Plus size={16} aria-hidden="true" />Next study</Link></div>
            </div>
            {list.length ? <ul className="sd-study-list">{list.map(s => <StudyCard key={s.id} study={s} />)}</ul> : <p className="sd-muted">No studies in this series yet.</p>}
          </div>)}
        </div>)}
        {cat.loose.length > 0 && <ul className="sd-study-list">{cat.loose.map(s => <StudyCard key={s.id} study={s} />)}</ul>}
      </section>)}
    </>}
  </div>
}

// ---------- Reader ----------

export function StudyReader() {
  const user = useAuth()
  const navigate = useNavigate()
  const { id } = useParams()
  const [study, setStudy] = useState(null)
  const [series, setSeries] = useState([])
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [work, setWork] = useState('')
  const abort = useRef(null)
  const load = useCallback(async () => { const row = await getStudy(user.id, id); setStudy(row || false); return row }, [user.id, id])
  useEffect(() => { load().catch(e => { setError(e.message); setStudy(false) }); listSeries(user.id).then(setSeries).catch(() => {}) }, [load, user.id])
  useEffect(() => () => abort.current?.abort(), [])
  const onAnswer = useCallback((key, value) => saveResponse(id, key, value), [id])
  // Captured sources link to the section, which is rendered only after the
  // asynchronous study load. Restore that anchor once the study is available.
  const loadedId=study?.id
  useEffect(()=>{
    if(!loadedId||!window.location.hash)return
    let anchor
    try{anchor=decodeURIComponent(window.location.hash.slice(1))}catch{return}
    const frame=requestAnimationFrame(()=>document.getElementById(anchor)?.scrollIntoView({block:'start'}))
    return()=>cancelAnimationFrame(frame)
  },[loadedId])

  if (study === null) return <div className="page sd-page"><p role="status">Loading study…</p></div>
  if (!study) return <div className="page sd-page"><p role="alert">{error || 'This study could not be found.'}</p><Link to="/studies">Back to Studies</Link></div>

  const content = study.content || {}, cover = content.cover || {}
  const progress = generationProgress(content)
  const seriesRow = series.find(s => s.id === study.series_id)
  const toc = tableOfContents(content)

  async function writeStudy() {
    abort.current = new AbortController(); setError('')
    try {
      const done = await writePendingSections(study.id, load, { signal: abort.current.signal, onProgress: p => setWork(`Writing section ${Math.min(p.done + 1, p.total)} of ${p.total}${p.current ? `: ${p.current}` : ''}…`) })
      setStudy(done)
      if (generationProgress(done.content).complete) { setWork('Making the two PDF editions…'); await buildStudyPdfs(user.id, done, { onProgress: setWork }); await load() }
    } catch (e) { setError(e.message) } finally { setWork(''); await load().catch(() => {}) }
  }
  async function rebuildPdfs(replaceUploaded) {
    if (replaceUploaded && !confirm('Replace the PDFs you uploaded with editions built from the text here? Your uploaded files will be deleted.')) return
    setError(''); try { await buildStudyPdfs(user.id, study, { onProgress: setWork, keepUploaded: !replaceUploaded }); await load() } catch (e) { setError(e.message) } finally { setWork('') }
  }
  async function reread() {
    setError(''); try { setStudy({ ...(await rereadStudy(user.id, study.id, { onProgress: setWork })), study_files: study.study_files }); await load() } catch (e) { setError(e.message) } finally { setWork('') }
  }
  async function remove() {
    if (!confirm(`Delete “${study.title}”, its written answers and its PDF editions?`)) return
    try { await deleteStudy(user.id, study); navigate('/studies') } catch (e) { setError(e.message) }
  }

  return <StudyReferenceProvider studyId={id} userId={user.id} studyTitle={study.title} content={content} preferences={preferencesFor(user)}><div className="page sd-page sd-reader-page">
    <Link className="sd-back" to="/studies"><ArrowLeft size={16} aria-hidden="true" />Studies</Link>
    <header className="sd-cover">
      {(cover.series || seriesRow?.title) && <p className="sd-cover-series">{cover.series || seriesRow?.title}{study.number != null ? ` · Study ${study.number}` : ''}</p>}
      <h1><StudyInline text={study.title}/></h1>
      {study.subtitle && <p className="sd-cover-sub"><StudyInline text={study.subtitle}/></p>}
      {cover.image?.src && <img className="sd-cover-art" src={cover.image.src} width={cover.image.width} height={cover.image.height} alt="" />}
      {cover.description && <p className="sd-muted"><StudyInline text={cover.description}/></p>}
      {(cover.texts || []).map(t => <p key={t.label} className="sd-cover-texts"><strong>{t.label}:</strong> <StudyInline text={t.refs}/></p>)}
      {cover.key_verse?.text && <blockquote className="sd-quote"><p>“<StudyInline text={cover.key_verse.text}/>”</p>{cover.key_verse.ref && <cite><StudyInline text={cover.key_verse.ref}/></cite>}</blockquote>}
      {study.themes?.length > 0 && <ul className="sd-tags" aria-label="Themes">{study.themes.map(t => <li key={t}><Link to={`/studies?theme=${encodeURIComponent(t)}`}>{t}</Link></li>)}</ul>}
      <div className="sd-cover-bar">
        <EditionButtons files={study.study_files} />
        <Link className="btn btn-secondary" to={`/studies/studio?study=${study.id}`}><Pencil size={16}/> Copy to Publishing Studio</Link>
        <div className="sd-actions">
          {study.source === 'imported' && (study.study_files || []).some(f => f.edition === 'reading') && <button type="button" className="btn btn-ghost" disabled={!!work} onClick={reread} title="Read this study again from its saved Reading Edition PDF"><RefreshCw size={16} aria-hidden="true" />Re-read PDF</button>}
          <button type="button" className="btn btn-ghost" onClick={() => setEditing(v => !v)}><Pencil size={16} aria-hidden="true" />Details</button>
          <button type="button" className="btn btn-ghost" onClick={remove}><Trash2 size={16} aria-hidden="true" />Delete</button>
        </div>
      </div>
      {work && <p role="status" className="sd-work">{work}</p>}
      {error && <p role="alert" className="sd-error">{error}</p>}
    </header>

    {editing && <StudyDetails study={study} series={series} onSaved={row => { setStudy(s => ({ ...s, ...row })); setEditing(false) }} onFiles={load} onBuild={rebuildPdfs} busy={!!work} />}

    {study.status !== 'ready' && <section className="sd-card sd-generate">
      {progress.total ? <>
        <h2>{progress.complete ? 'Written' : `Written ${progress.done} of ${progress.total} sections`}</h2>
        <progress max={progress.total} value={progress.done} />
        <p className="sd-muted">The outline is below. Each section is written at the series’ depth and saved as it finishes, so you can leave and come back; Continue picks up where it stopped. When the last section is done, both PDF editions are made.</p>
        <div className="sd-actions">{!work && <button className="btn btn-primary" onClick={writeStudy}><Sparkles size={16} aria-hidden="true" />{progress.done ? 'Continue writing' : 'Write the study'}</button>}{work && <button className="btn btn-secondary" onClick={() => abort.current?.abort()}>Pause after this section</button>}</div>
      </> : <><h2>Not planned yet</h2><p className="sd-muted">This study has a topic but no outline. Start it again from New study.</p></>}
    </section>}

    <div className="sd-reader">
      <nav className="sd-toc" aria-label="Contents">
        <h2>Contents</h2>
        <ol>{toc.map((g, gi) => <li key={gi}>{g.part && <span className="sd-toc-part">{g.part}</span>}<ol>{g.sections.filter(s => !(s.part && s.title === s.part)).map(s => <li key={s.id}><a href={`#${s.id}`} className={s.status === 'pending' ? 'is-pending' : ''}>{sectionLabel(s)}</a></li>)}</ol></li>)}</ol>
        <p className="sd-muted">{wordCount(content).toLocaleString()} words</p>
      </nav>
      <article className="sd-article">
        {(content.sections || []).map((s, si) => {
          const prev = content.sections[si - 1]
          const partHead = s.part && s.part !== prev?.part
          const bookContexts = studySectionBookContexts(s)
          const contextText=[s.title,s.read,...(s.blocks||[]).flatMap(b=>[b.title,b.text,b.ref,b.caption])].filter(Boolean).join(' ')
          const contextRefs=[...new Set([s.read,...findStudyScripture(contextText).map(r=>r.label||r.raw)].filter(Boolean))].join('; ')

          return <StudyReferenceScope key={s.id} sectionId={s.id}><section id={s.id} className="sd-section" aria-labelledby={`${s.id}-t`}>
            {partHead && <p className="sd-part"><StudyInline text={s.part}/></p>}
            {s.kicker && <p className="sd-kicker"><StudyInline text={s.kicker}/></p>}
            {!(s.part && s.title === s.part && partHead) ? <h2 id={`${s.id}-t`}><StudyInline text={sectionLabel(s)}/></h2> : <h2 id={`${s.id}-t`} className="sr-only">{s.title}</h2>}
            {s.read && <p className="sd-read">Read <StudyInline text={s.read}/></p>}
            <AtlasContextButton reference={contextRefs} text={contextText} hideIfEmpty label="Historical & geographical context" className="btn btn-ghost atlas-study-context"/>
            <CharacterContextButton reference={contextRefs} text={contextText} hideIfEmpty label="People in this study" className="btn btn-ghost atlas-study-context"/>
            {findStudyScripture(contextRefs).length>0&&<a className="btn btn-ghost atlas-study-context" href={inductiveUrl({ref:findStudyScripture(contextRefs)[0].label||findStudyScripture(contextRefs)[0].raw,study:id,section:s.id})} target="_blank" rel="noopener noreferrer">Start inductive study</a>}
            {s.status === 'pending' ? <p className="sd-muted sd-brief">Not written yet. <StudyInline text={s.brief}/></p> : (s.blocks || []).map((b, i) => <StudyReferenceScope key={i} sectionId={s.id} initialBook={bookContexts[i]}><StudyBlock block={b} section={s} index={i} responses={study.responses} onAnswer={onAnswer} /></StudyReferenceScope>)}
          </section></StudyReferenceScope>
        })}
        <p className="sd-muted sd-footnote">{study.source === 'generated' ? 'AI-drafted at your series’ standards. Check it against Scripture and its sources before you rely on it.' : 'Read from your Reading Edition PDF. If something looks out of place here, the PDFs above are the originals.'}</p>
      </article>
    </div>
  </div></StudyReferenceProvider>
}

function StudyDetails({ study, series, onSaved, onFiles, onBuild, busy }) {
  const user = useAuth()
  const [f, setF] = useState({ title: study.title, subtitle: study.subtitle, number: study.number ?? '', themes: (study.themes || []).join(', '), passages: study.passages, series_id: study.series_id || '', category: study.category })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  async function save(e) {
    e.preventDefault(); setSaving(true); setError('')
    try {
      const se = series.find(s => s.id === f.series_id)
      const row = await saveStudy(user.id, study, { ...f, number: f.number === '' ? null : Number(f.number), themes: f.themes.split(',').map(t => t.trim()).filter(Boolean).slice(0, 20), series_id: f.series_id || null, category: se?.category || f.category })
      onSaved(row)
    } catch (err) { setError(err.message) } finally { setSaving(false) }
  }
  async function upload(edition, file) { if (!file) return; setError(''); try { await uploadStudyFile(user.id, study.id, edition, file); await onFiles() } catch (err) { setError(err.message) } }
  const uploaded = (study.study_files || []).some(x => x.origin === 'uploaded')
  return <section className="sd-card sd-details">
    <form onSubmit={save} className="sd-form">
      <h2>Study details</h2>
      <label>Title<input value={f.title} onChange={e => setF({ ...f, title: e.target.value })} required maxLength={300} /></label>
      <label>Subtitle<input value={f.subtitle} onChange={e => setF({ ...f, subtitle: e.target.value })} maxLength={500} /></label>
      <div className="sd-row">
        <label>Series<select value={f.series_id} onChange={e => setF({ ...f, series_id: e.target.value })}><option value="">No series</option>{series.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}</select></label>
        <label className="sd-narrow">Number in series<input type="number" min="0" max="999" value={f.number} onChange={e => setF({ ...f, number: e.target.value })} /></label>
      </div>
      {!f.series_id && <label>Category<input list="sd-categories" value={f.category} onChange={e => setF({ ...f, category: e.target.value })} maxLength={100} /></label>}
      <label>Themes <small>(comma separated; these are the filters on Studies)</small><input value={f.themes} onChange={e => setF({ ...f, themes: e.target.value })} /></label>
      <label>Passages<input value={f.passages} onChange={e => setF({ ...f, passages: e.target.value })} maxLength={1000} /></label>
      <datalist id="sd-categories">{DEFAULT_CATEGORIES.map(c => <option key={c} value={c} />)}</datalist>
      <div className="sd-actions"><button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save details'}</button></div>
    </form>
    <div className="sd-form">
      <h2>PDF editions</h2>
      {EDITIONS.map(e => { const file = (study.study_files || []).find(x => x.edition === e.id); return <div key={e.id} className="sd-file-row">
        <span><strong>{e.label}</strong><small>{file ? `${file.filename} · ${file.origin === 'built' ? 'made in the app' : 'uploaded'}` : 'None yet'} · {e.sub}</small></span>
        <label className="btn btn-secondary sd-upload"><FileUp size={16} aria-hidden="true" />{file ? 'Replace' : 'Upload'}<input type="file" accept="application/pdf" className="sr-only" onChange={ev => { void upload(e.id, ev.target.files?.[0]); ev.target.value = '' }} /></label>
      </div> })}
      <div className="sd-actions">
        <button type="button" className="btn btn-secondary" disabled={busy || study.status !== 'ready'} onClick={() => onBuild(false)}><Hammer size={16} aria-hidden="true" />{uploaded ? 'Make missing editions' : 'Make both editions'}</button>
        {uploaded && <button type="button" className="btn btn-ghost" disabled={busy || study.status !== 'ready'} onClick={() => onBuild(true)}><RefreshCw size={16} aria-hidden="true" />Rebuild from this text</button>}
      </div>
      <p className="sd-muted">Made editions use the series’ design: 5.5 × 8.5 in reading pages, and the booklet imposed two pages a side on US Letter landscape. Print the booklet double-sided, flipping on the short edge, then fold.</p>
      {error && <p role="alert" className="sd-error">{error}</p>}
    </div>
  </section>
}

// ---------- Import ----------

export function StudyImport() {
  const user = useAuth()
  const [groups, setGroups] = useState([])
  const [states, setStates] = useState({})
  const [running, setRunning] = useState(false)
  const [done, setDone] = useState([])
  function choose(files) { setGroups(pairStudyFiles([...files])); setStates({}); setDone([]) }
  async function run() {
    setRunning(true)
    const seriesList = await listSeries(user.id).catch(() => [])
    let existing = await listStudies(user.id).catch(() => [])
    const finished = []
    for (const g of groups) {
      const set = s => setStates(st => ({ ...st, [g.base]: s }))
      if (!g.reading) { set({ error: 'No Reading Edition chosen for this study.' }); continue }
      try {
        const study = await importStudyFromPdfs(user.id, g, { seriesList, existing, onProgress: msg => set({ msg }) })
        existing = [...existing.filter(s => s.id !== study.id), study]
        finished.push(study); set({ ok: true, id: study.id, msg: `${study.content?.sections?.length || 0} sections` })
      } catch (e) { set({ error: e.message }) }
    }
    setDone(finished); setRunning(false)
  }
  return <div className="page sd-page">
    <Link className="sd-back" to="/studies"><ArrowLeft size={16} aria-hidden="true" />Studies</Link>
    <h1>Import study PDFs</h1>
    <p className="sd-muted sd-intro">Choose both editions of each study at once (for example all twelve PDFs of six studies). Each Reading Edition is read into the app; the Booklet Printing Edition is attached for printing. Files pair up by name, and importing a study again updates it instead of making a copy.</p>
    <label className="btn btn-primary sd-upload"><FileUp size={16} aria-hidden="true" />Choose PDFs<input type="file" accept="application/pdf" multiple className="sr-only" disabled={running} onChange={e => choose(e.target.files || [])} /></label>
    {groups.length > 0 && <>
      <ul className="sd-import-list">{groups.map(g => { const s = states[g.base] || {}; return <li key={g.base} className="sd-card">
        <strong>{g.base}</strong>
        <small>{[g.reading && 'Reading Edition', g.booklet && 'Booklet Printing Edition'].filter(Boolean).join(' + ') || 'No editions'}{g.extra ? ` · ${g.extra.length} duplicate file${g.extra.length > 1 ? 's' : ''} skipped` : ''}</small>
        {s.msg && !s.ok && <span role="status" className="sd-muted">{s.msg}</span>}
        {s.ok && <Link to={`/studies/${s.id}`}>Imported · {s.msg} · Open</Link>}
        {s.error && <span role="alert" className="sd-error">{s.error}</span>}
      </li> })}</ul>
      <div className="sd-actions"><button className="btn btn-primary" disabled={running} onClick={run}>{running ? 'Importing…' : `Import ${groups.length} ${groups.length === 1 ? 'study' : 'studies'}`}</button>{done.length > 0 && !running && <Link className="btn btn-secondary" to="/studies">See them on Studies</Link>}</div>
    </>}
  </div>
}

// ---------- New study (generator) ----------

export function StudyNew() {
  const user = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [series, setSeries] = useState(null)
  const [seriesId, setSeriesId] = useState(params.get('series') || '')
  const [creating, setCreating] = useState({ family: '', title: '', category: DEFAULT_CATEGORIES[0], template: 'character' })
  const [topic, setTopic] = useState('')
  const [number, setNumber] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  useEffect(() => { listSeries(user.id).then(list => { setSeries(list); if (!params.get('series') && list[0]) setSeriesId(id => id || list[0].id) }).catch(e => { setSeries([]); setError(e.message) }) }, [user.id, params])
  const chosen = series?.find(s => s.id === seriesId)
  const template = chosen?.template || creating.template
  useEffect(() => {
    if (!chosen) return
    listStudies(user.id).then(list => { const nums = list.filter(s => s.series_id === chosen.id).map(s => s.number).filter(n => n != null); if (nums.length) setNumber(String(Math.max(...nums) + 1)) }).catch(() => {})
  }, [chosen, user.id])

  async function start(e) {
    e.preventDefault(); setError('')
    try {
      setBusy('Saving…')
      let se = chosen
      if (seriesId === 'new') {
        if (!creating.title.trim()) throw new Error('Name the new series.')
        se = await saveSeries(user.id, null, { ...creating, family: creating.family.trim() || creating.title.trim(), title: creating.title.trim(), position: series.length })
      }
      const study = await saveStudy(user.id, null, { series_id: se?.id || null, number: number === '' ? null : Number(number), title: topic.split('\n')[0].slice(0, 120) || 'New study', category: se?.category || creating.category, topic, source: 'generated', status: 'draft', content: { template } })
      if(params.get('project')){try{await linkResources(user.id,[params.get('project')],[{kind:'study',resource_key:study.id}])}catch{alert('Study draft saved. Its project link could not be added; use Add to project on the study.')}}
      setBusy('Planning the study: cover, parts and sections. This takes about a minute…')
      await planStudy(study.id)
      navigate(`/studies/${study.id}`)
    } catch (err) { setError(err.message); setBusy('') }
  }

  return <div className="page sd-page">
    <Link className="sd-back" to="/studies"><ArrowLeft size={16} aria-hidden="true" />Studies</Link>
    <h1>New study</h1>
    <p className="sd-muted sd-intro">Describe what you’re curious about. The study is planned first (cover, parts and sections), then written section by section at the series’ standards, then made into both PDF editions.</p>
    {series === null ? <p role="status">Loading series…</p> : <form className="sd-card sd-form" onSubmit={start}>
      <label>Series<select value={seriesId} onChange={e => setSeriesId(e.target.value)}>
        {series.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
        <option value="new">New series…</option>
        <option value="">No series</option>
      </select></label>
      {seriesId === 'new' && <fieldset className="sd-fieldset"><legend>New series</legend>
        <div className="sd-row"><label>Family <small>(groups sibling series, e.g. The Heart of a King)</small><input value={creating.family} onChange={e => setCreating({ ...creating, family: e.target.value })} maxLength={200} /></label>
          <label>Series name<input value={creating.title} onChange={e => setCreating({ ...creating, title: e.target.value })} placeholder="The Heart of a King · Israel" maxLength={200} required /></label></div>
        <div className="sd-row"><label>Category<input list="sd-categories-new" value={creating.category} onChange={e => setCreating({ ...creating, category: e.target.value })} maxLength={100} /></label>
          <label>Kind of study<select value={creating.template} onChange={e => setCreating({ ...creating, template: e.target.value })}>{Object.values(TEMPLATES).map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label></div>
        <datalist id="sd-categories-new">{DEFAULT_CATEGORIES.map(c => <option key={c} value={c} />)}</datalist>
        <p className="sd-muted">{TEMPLATES[creating.template].description} It starts with the built-in standards from your ChatGPT prompt; you can edit them under Standards.</p>
      </fieldset>}
      {seriesId === '' && <label>Kind of study<select value={creating.template} onChange={e => setCreating({ ...creating, template: e.target.value })}>{Object.values(TEMPLATES).map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>}
      <label>Topic and notes<textarea rows={7} required value={topic} onChange={e => setTopic(e.target.value)} placeholder={template === 'character' ? 'Jeroboam I, the first king of the Northern Kingdom of Israel. 1 Kings 11:26–14:20; 2 Chronicles 10–13.' : 'Baal: the storm god, Elijah on Carmel, and the Lord who sends the rain.'} maxLength={4000} /></label>
      <label className="sd-narrow">Number in series<input type="number" min="0" max="999" value={number} onChange={e => setNumber(e.target.value)} /></label>
      {chosen && <details className="sd-standards-peek"><summary>Standards this study follows</summary><pre>{standardsFor(chosen, chosen.template)}</pre><Link to={`/studies/series/${chosen.id}`}>Edit the series standards</Link></details>}
      <p className="sd-muted">{template === 'character' ? 'A character study runs about 20,000–25,000 words, so writing it takes a while (roughly 40 sections).' : 'A workbook is 28 pages (about 26 sections).'} You can leave the page while it writes and continue later.</p>
      {error && <p role="alert" className="sd-error">{error}</p>}
      {busy ? <p role="status" className="sd-work">{busy}</p> : <div className="sd-actions"><button className="btn btn-primary"><Sparkles size={16} aria-hidden="true" />Plan the study</button></div>}
    </form>}
  </div>
}

// ---------- Series standards ----------

export function StudySeriesEdit() {
  const user = useAuth()
  const navigate = useNavigate()
  const { id } = useParams()
  const [row, setRow] = useState(null)
  const [f, setF] = useState(null)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  useEffect(() => { listSeries(user.id).then(list => { const r = list.find(s => s.id === id); setRow(r || false); if (r) setF({ family: r.family, title: r.title, category: r.category, template: r.template, description: r.description, standards: r.standards }) }).catch(e => { setError(e.message); setRow(false) }) }, [id, user.id])
  if (row === null) return <div className="page sd-page"><p role="status">Loading series…</p></div>
  if (!row) return <div className="page sd-page"><p role="alert">{error || 'This series could not be found.'}</p><Link to="/studies">Back to Studies</Link></div>
  const builtIn = standardsFor({ ...row, standards: '', title: f.title }, f.template)
  async function save(e) { e.preventDefault(); setError(''); try { const r = await saveSeries(user.id, row, f); setRow(r); setSaved('Saved') } catch (err) { setError(err.message) } }
  async function remove() { if (!confirm(`Delete the series “${row.title}”? Its studies stay, without a series.`)) return; try { await deleteSeries(user.id, row); navigate('/studies') } catch (err) { setError(err.message) } }
  return <div className="page sd-page">
    <Link className="sd-back" to="/studies"><ArrowLeft size={16} aria-hidden="true" />Studies</Link>
    <h1>{row.title}</h1>
    <form className="sd-card sd-form" onSubmit={save}>
      <div className="sd-row"><label>Family<input value={f.family} onChange={e => setF({ ...f, family: e.target.value })} maxLength={200} /></label><label>Series name<input value={f.title} onChange={e => setF({ ...f, title: e.target.value })} maxLength={200} required /></label></div>
      <div className="sd-row"><label>Category<input list="sd-categories-edit" value={f.category} onChange={e => setF({ ...f, category: e.target.value })} maxLength={100} required /></label>
        <label>Kind of study<select value={f.template} onChange={e => setF({ ...f, template: e.target.value })}>{Object.values(TEMPLATES).map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label></div>
      <datalist id="sd-categories-edit">{DEFAULT_CATEGORIES.map(c => <option key={c} value={c} />)}</datalist>
      <label>Description<input value={f.description} onChange={e => setF({ ...f, description: e.target.value })} maxLength={4000} /></label>
      <label>Standards for new studies <small>(the generator follows these word for word; leave empty to use the built-in standards below)</small><textarea rows={18} value={f.standards} onChange={e => setF({ ...f, standards: e.target.value })} placeholder={builtIn} maxLength={40000} /></label>
      <div className="sd-actions">
        <button className="btn btn-primary">Save series</button>
        {!f.standards && <button type="button" className="btn btn-secondary" onClick={() => setF({ ...f, standards: builtIn })}>Copy the built-in standards to edit</button>}
        {f.standards && f.standards !== builtIn && <button type="button" className="btn btn-ghost" onClick={() => setF({ ...f, standards: '' })}>Use the built-in standards</button>}
        <button type="button" className="btn btn-ghost" onClick={remove}><Trash2 size={16} aria-hidden="true" />Delete series</button>
        {saved && <span className="sd-muted" role="status">{saved}</span>}
      </div>
      {error && <p role="alert" className="sd-error">{error}</p>}
      <p className="sd-muted">Built-in standards come from your ChatGPT prompts: {f.template === 'character' ? 'The Heart of a King (Jeroboam I prompt). A series named for Israel also gets the kings of Israel emphasis.' : 'Rival Gods (Study Eight prompt).'}</p>
    </form>
  </div>
}
