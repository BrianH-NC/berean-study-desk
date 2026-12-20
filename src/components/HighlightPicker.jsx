import { useEffect, useRef, useState } from 'react'
import { Check, Eraser, Pencil, X } from 'lucide-react'
import { HIGHLIGHT_PALETTE, LABEL_MAX, normalizeHighlightLabels } from '../lib/highlightPalette'
import './Highlights.css'

// The six highlight colors with their labels, a Remove choice, and a way to rename the labels.
export default function HighlightPicker({ labels, current = null, canRemove = false, onPick, onRemove, onSaveLabels, onClose, onShowAll }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(labels)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const first = useRef(null)
  useEffect(() => { first.current?.focus() }, [editing])

  async function save(e) {
    e.preventDefault()
    setSaving(true); setError('')
    try { await onSaveLabels(normalizeHighlightLabels(draft)); setEditing(false) }
    catch (err) { setError(err.message || 'Could not save the labels.') }
    finally { setSaving(false) }
  }

  return <div className="hl-picker" role="dialog" aria-label={editing ? 'Rename highlight labels' : 'Highlight color'} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }}>
    <div className="hl-picker-head"><strong>{editing ? 'Rename labels' : 'Highlight'}</strong><button type="button" className="btn btn-icon btn-ghost" aria-label="Close" onClick={onClose}><X size={18} aria-hidden="true" /></button></div>
    {editing ? <form onSubmit={save} className="hl-label-form">
      {HIGHLIGHT_PALETTE.map((c, i) => <label key={c.key}><span className="hl-swatch" style={{ background: c.tint, borderColor: c.ink }} aria-hidden="true" /><span className="sr-only">{c.name}</span>
        <input ref={i === 0 ? first : undefined} className="input" value={draft[c.key]} maxLength={LABEL_MAX} aria-label={`${c.name} label`} onChange={e => setDraft(d => ({ ...d, [c.key]: e.target.value }))} /></label>)}
      {error && <p role="alert" className="hl-error">{error}</p>}
      <div className="hl-picker-actions"><button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save labels'}</button><button type="button" className="btn btn-ghost" onClick={() => { setDraft(labels); setEditing(false) }}>Cancel</button></div>
    </form> : <>
      <div className="hl-choices">{HIGHLIGHT_PALETTE.map((c, i) => <button ref={i === 0 ? first : undefined} type="button" key={c.key} className="hl-choice" aria-pressed={current === c.key} onClick={() => onPick(c.key)}>
        <span className="hl-swatch" style={{ background: c.tint, borderColor: c.ink }} aria-hidden="true">{current === c.key && <Check size={14} color={c.ink} />}</span>
        <span>{labels[c.key]}<small>{c.name}</small></span>
      </button>)}</div>
      <div className="hl-picker-actions">
        {canRemove && <button type="button" className="btn btn-ghost" onClick={onRemove}><Eraser size={16} aria-hidden="true" />Remove highlight</button>}
        <button type="button" className="btn btn-ghost" onClick={() => { setDraft(labels); setEditing(true) }}><Pencil size={16} aria-hidden="true" />Rename labels</button>
        {onShowAll && <button type="button" className="btn btn-ghost" onClick={onShowAll}>All highlights</button>}
      </div>
    </>}
  </div>
}
