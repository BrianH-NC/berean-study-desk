import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { listStudySessions } from '../lib/studySessions'
import { sessionPassage, sessionTranslations, visibleStudySessions } from '../lib/studySessionModel'
import './Highlights.css'

// Legacy ?layouts=1 links still open this quick picker. Management belongs on
// the dedicated Study Sessions page; archived rows are not offered for resume.
export default function LayoutList({ userId, onOpen, onClose }) {
  const dialog = useRef(null)
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [retry, setRetry] = useState(0)
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal() }, [])
  useEffect(() => {
    let active = true
    setRows(null); setError('')
    listStudySessions(userId).then(r => { if (active) setRows(r) }).catch(err => { if (active) { setRows([]); setError(err.message) } })
    return () => { active = false }
  }, [userId, retry])
  const shown = visibleStudySessions(rows, { query })
  async function resume(row) {
    setBusy(true)
    try { await onOpen(row) }
    catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  return <dialog ref={dialog} className="hl-list-dialog layout-list-dialog" aria-labelledby="layout-list-title" onClose={onClose}>
    <div className="hl-list-head"><h2 id="layout-list-title">Study Sessions</h2><button type="button" className="btn btn-icon btn-ghost" aria-label="Close" onClick={() => dialog.current?.close()}><X size={18} aria-hidden="true" /></button></div>
    <input className="input" type="search" aria-label="Find a study session" placeholder="Find a study session…" value={query} onChange={e => setQuery(e.target.value)} />
    {rows === null ? <p role="status">Loading study sessions…</p>
      : error ? <p role="alert">Could not load or open study sessions. {error} <button type="button" className="btn btn-ghost" onClick={() => setRetry(n => n + 1)}>Retry</button></p>
      : !shown.length ? <p className="hl-empty">{query.trim() ? 'No matching sessions.' : 'No active study sessions. Start a new session from Bible Study, or restore one from the Study Sessions page.'}</p>
      : <ul className="hl-list layout-list">{shown.map(row => <li key={row.id}>
        <button type="button" className="hl-list-item" disabled={busy} onClick={() => resume(row)}>
          <strong>{row.title}</strong><small>{[sessionPassage(row), ...sessionTranslations(row)].join(' · ')}</small>
        </button>
      </li>)}</ul>}
  </dialog>
}
