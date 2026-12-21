import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { deleteStudySession, listStudySessions } from '../lib/studySessions'
import './Highlights.css'

// Saved Bible layouts: a passage with its translations, commentary, sermon and
// study note. They are stored as study sessions, so older sessions open unchanged.
export default function LayoutList({ userId, onOpen, onClose }) {
  const dialog = useRef(null)
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [retry, setRetry] = useState(0)
  useEffect(() => { dialog.current?.showModal() }, [])
  useEffect(() => {
    let active = true
    listStudySessions(userId).then(r => { if (active) { setRows(r); setError('') } }).catch(err => { if (active) { setRows([]); setError(err.message) } })
    return () => { active = false }
  }, [userId, retry])
  async function remove(row) {
    if (!confirm(`Delete the layout “${row.title}”? Its note and sermon are kept.`)) return
    setBusy(true)
    try { await deleteStudySession(userId, row.id); setRows(old => old.filter(r => r.id !== row.id)) } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  const shown = (rows || []).filter(row => `${row.title} ${row.state.book} ${row.state.chapter}`.toLowerCase().includes(query.toLowerCase()))
  const where = row => `${row.state.book} ${row.state.chapter}${row.state.verseRange ? `:${row.state.verseRange.start}–${row.state.verseRange.end}` : ''} · ${row.state.translation}`

  return <dialog ref={dialog} className="hl-list-dialog layout-list-dialog" aria-labelledby="layout-list-title" onClose={onClose} onCancel={onClose}>
    <div className="hl-list-head"><h2 id="layout-list-title">Saved layouts</h2><button type="button" className="btn btn-icon btn-ghost" aria-label="Close" onClick={() => dialog.current?.close()}><X size={18} aria-hidden="true" /></button></div>
    {rows?.length > 4 && <input className="input" type="search" aria-label="Find a layout" placeholder="Find a layout…" value={query} onChange={e => setQuery(e.target.value)} />}
    {rows === null ? <p role="status">Loading layouts…</p>
      : error ? <p role="alert">Could not load layouts. {error} <button type="button" className="btn btn-ghost" onClick={() => setRetry(n => n + 1)}>Retry</button></p>
      : !rows.length ? <p className="hl-empty">No saved layouts yet. Choose “Save this layout” in the View menu to come back to the same passage, translations, sermon and note.</p>
      : !shown.length ? <p className="hl-empty">No matching layouts.</p>
      : <ul className="hl-list layout-list">{shown.map(row => <li key={row.id}>
        <button type="button" className="hl-list-item" onClick={() => { onOpen(row); dialog.current?.close() }}>
          <strong>{row.title}</strong><small>{where(row)} · saved {new Date(row.updated_at).toLocaleDateString()}</small>
        </button>
        <button type="button" className="btn btn-ghost layout-delete" disabled={busy} aria-label={`Delete ${row.title}`} onClick={() => remove(row)}>Delete</button>
      </li>)}</ul>}
  </dialog>
}
