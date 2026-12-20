import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { HIGHLIGHT_PALETTE, highlightRanges, paletteColor } from '../lib/highlightPalette'
import { listVerseHighlights } from '../lib/verseHighlights'
import './Highlights.css'

// Every highlighted verse, filterable by label; choosing one opens it in the reader.
export default function HighlightList({ labels, bookOrder, initialColor = '', onOpen, onClose }) {
  const dialog = useRef(null)
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [color, setColor] = useState(initialColor)
  useEffect(() => { dialog.current?.showModal() }, [])
  useEffect(() => { let active = true; listVerseHighlights().then(r => { if (active) setRows(r) }).catch(err => { if (active) { setRows([]); setError(err.message) } }); return () => { active = false } }, [])
  const ranges = useMemo(() => highlightRanges(rows, bookOrder), [rows, bookOrder])
  const counts = useMemo(() => Object.fromEntries(HIGHLIGHT_PALETTE.map(c => [c.key, ranges.filter(r => r.color === c.key).length])), [ranges])
  const shown = color ? ranges.filter(r => r.color === color) : ranges

  return <dialog ref={dialog} className="hl-list-dialog" aria-labelledby="hl-list-title" onClose={onClose} onCancel={onClose}>
    <div className="hl-list-head"><h2 id="hl-list-title">My highlights</h2><button type="button" className="btn btn-icon btn-ghost" aria-label="Close" onClick={() => dialog.current?.close()}><X size={18} aria-hidden="true" /></button></div>
    <div className="hl-filter" role="group" aria-label="Show highlights labelled">
      <button type="button" className="hl-filter-chip" aria-pressed={!color} onClick={() => setColor('')}>All <small>{ranges.length}</small></button>
      {HIGHLIGHT_PALETTE.map(c => <button type="button" key={c.key} className="hl-filter-chip" aria-pressed={color === c.key} onClick={() => setColor(k => k === c.key ? '' : c.key)}>
        <span className="hl-swatch is-small" style={{ background: c.tint, borderColor: c.ink }} aria-hidden="true" />{labels[c.key]} <small>{counts[c.key]}</small></button>)}
    </div>
    {rows === null ? <p role="status">Loading highlights…</p>
      : error ? <p role="alert">Could not load highlights. {error}</p>
      : !shown.length ? <p className="hl-empty">{color ? `No verses labelled ${labels[color]} yet.` : 'No highlights yet. Select verses in the Bible and choose Highlight.'}</p>
      : <ul className="hl-list">{shown.map(r => { const c = paletteColor(r.color); return <li key={`${r.label}-${r.color}`}>
        <button type="button" onClick={() => { onOpen(r); dialog.current?.close() }}><span className="hl-swatch is-small" style={{ background: c.tint, borderColor: c.ink }} aria-hidden="true" /><strong>{r.label}</strong><span>{labels[r.color]}</span></button>
      </li> })}</ul>}
  </dialog>
}
