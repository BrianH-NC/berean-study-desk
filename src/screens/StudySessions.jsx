import {inductiveUrl,normalizeInductive,studyProgress} from '../lib/inductiveModel'
import { ProjectLinkButton } from '../components/ResearchProjectActions'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Archive, BookOpen, NotebookPen, Mic, Plus, RotateCcw, Search } from 'lucide-react'
import { useAuth } from '../App'
import { listStudySessions, renameStudySession, setStudySessionArchived, deleteStudySession } from '../lib/studySessions'
import { isArchivedSession, NEW_SESSION_URL, sessionActivity, sessionPassage, sessionTranslations, sessionUrl, visibleStudySessions } from '../lib/studySessionModel'
import './StudySessions.css'

export default function StudySessions() {
  const user = useAuth()
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [archived, setArchived] = useState(false)
  const [sort, setSort] = useState('recent')
  const [retry, setRetry] = useState(0)
  const [editing, setEditing] = useState(null)
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    setRows(null); setError(''); setEditing(null)
    listStudySessions(user.id).then(data => { if (active) setRows(data) })
      .catch(err => { if (active) { setRows([]); setError(err.message) } })
    return () => { active = false }
  }, [user.id, retry])

  const shown = visibleStudySessions(rows, { archived, query, sort })
  const activeCount = rows?.filter(row => !isArchivedSession(row)).length
  const archivedCount = rows?.filter(isArchivedSession).length
  const refresh = () => { setRetry(n => n + 1) }
  async function change(row, action) {
    if (busy) return
    setBusy(true); setError('')
    try {
      const next = await action()
      setRows(old => next ? old.map(r => r.id === row.id ? next : r) : old.filter(r => r.id !== row.id))
      setEditing(null)
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  function remove(row) {
    if (!window.confirm(`Permanently delete “${row.title}”? Its linked note and sermon will be kept.`)) return
    change(row, async () => { await deleteStudySession(user.id, row); return null })
  }

  return <div className="page study-sessions">
    <header className="sessions-page-head">
      <div><h1>Study Sessions</h1><p className="sessions-muted">Return to your passage, translations, commentary, sermon and study note.</p></div>
      <div className="session-actions"><Link className="btn btn-secondary" to={NEW_SESSION_URL}><Plus size={18} aria-hidden="true"/>Freeform session</Link><Link className="btn btn-primary" to={inductiveUrl()}><Plus size={18} aria-hidden="true"/>Inductive study</Link></div>
    </header>
    <div className="sessions-toolbar">
      <div className="sessions-filters" role="group" aria-label="Session status">
        <button type="button" className="btn btn-secondary" aria-pressed={!archived} disabled={busy} onClick={() => { setArchived(false); setEditing(null) }}>Active{activeCount != null ? ` (${activeCount})` : ''}</button>
        <button type="button" className="btn btn-secondary" aria-pressed={archived} disabled={busy} onClick={() => { setArchived(true); setEditing(null) }}>Archived{archivedCount != null ? ` (${archivedCount})` : ''}</button>
      </div>
      <label className="sessions-search"><Search size={18} aria-hidden="true"/><input type="search" className="input" aria-label="Search study sessions" placeholder="Search by title or passage…" value={query} onChange={e => setQuery(e.target.value)}/></label>
      <select className="input sessions-sort" value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort study sessions"><option value="recent">Most recent</option><option value="title">Title A–Z</option></select>
    </div>
    {error && <div role="alert" className="sessions-error"><p>{error}</p><button type="button" className="btn btn-secondary" disabled={busy} onClick={refresh}>Refresh sessions</button></div>}
    {rows === null ? <p role="status">Loading study sessions…</p> : shown.length ? <div className="session-list">{shown.map(row => {
      const state = row.state || {}, activity = sessionActivity(row), translations = sessionTranslations(row), inductive=normalizeInductive(state.inductive)
      return <article className="card session-card" key={row.id}>
        <div>
          <h2>{row.title || 'Untitled session'}</h2>
          <p className="sessions-passage">{sessionPassage(row)}{translations.length > 0 && ` · ${translations.join(' / ')}`}</p>
          {activity && <p className="sessions-muted">Recent activity {new Date(activity).toLocaleDateString()}</p>}
        </div>
        <div className="session-links">{inductive&&<span>Inductive · {studyProgress(inductive).complete}/5 stages complete</span>}{state.noteId && <span><NotebookPen size={15} aria-hidden="true"/>Linked note</span>}{state.sermonId && <span><Mic size={15} aria-hidden="true"/>Linked sermon</span>}</div>
        {editing === row.id ? <form className="session-rename" onSubmit={e => { e.preventDefault(); change(row, () => renameStudySession(user.id, row, title)) }}>
          <label>Session name<input className="input" autoFocus maxLength={200} required value={title} onChange={e => setTitle(e.target.value)}/></label>
          <div className="session-actions"><button className="btn btn-primary" disabled={busy || !title.trim()}>Save name</button><button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setEditing(null)}>Cancel</button></div>
        </form> : <div className="session-actions"><ProjectLinkButton kind="session" resourceKey={row.id} sourceLabel={row.title}/>
          {archived ? <button type="button" className="btn btn-primary" disabled={busy} onClick={() => change(row, () => setStudySessionArchived(user.id, row, false))}><RotateCcw size={16} aria-hidden="true"/>Restore</button>
            : <Link className="btn btn-primary" to={sessionUrl(row)}><BookOpen size={16} aria-hidden="true"/>Resume study</Link>}
          {!archived&&<Link className="btn btn-secondary" to={inductive?"/bible?session="+row.id:inductiveUrl({session:row.id})}>{inductive?"Open freeform":"Enable inductive mode"}</Link>}
          <button type="button" className="btn btn-secondary" disabled={busy} aria-label={`Rename ${row.title}`} onClick={() => { setEditing(row.id); setTitle(row.title) }}>Rename</button>
          {archived ? <button type="button" className="btn btn-ghost" disabled={busy} aria-label={`Delete ${row.title}`} onClick={() => remove(row)}>Delete</button>
            : <button type="button" className="btn btn-ghost" disabled={busy} aria-label={`Archive ${row.title}`} onClick={() => change(row, () => setStudySessionArchived(user.id, row, true))}><Archive size={16} aria-hidden="true"/>Archive</button>}
        </div>}
      </article>
    })}</div> : !error && <section className="card session-empty">
      <h2>{query.trim() ? 'No matching sessions' : archived ? 'No archived sessions' : 'No active study sessions'}</h2>
      <p className="sessions-muted">{query.trim() ? 'Try a different search.' : archived ? 'Archived sessions can be restored at any time.' : 'Start a session to keep your Bible study workspace together, or restore an archived session.'}</p>
      {!query.trim() && !archived && <Link className="btn btn-primary" to={NEW_SESSION_URL}><Plus size={18} aria-hidden="true"/>New session</Link>}
    </section>}
  </div>
}
