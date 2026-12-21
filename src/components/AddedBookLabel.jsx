import { useEffect, useState } from 'react'
import { Tag } from 'lucide-react'
import { ShelfLabelFields, previewLines } from './ShelfLabelCard'
import { suggestShelfLabels, saveNewShelfLabel } from '../lib/shelfSuggest'
import { normalizeFilingName, suggestFilingName } from '../lib/shelfLabels'
import '../screens/Library.css'
import './AddedBookLabel.css'

// Shown right after a print book is added: a suggested shelf label to accept
// in one tap, edit, or skip. onDone('saved' | 'skipped') when finished.
export default function AddedBookLabel({ book, userId, onDone }) {
  const [label, setLabel] = useState(null)
  const [note, setNote] = useState('')
  const [status, setStatus] = useState('loading') // loading | ready | editing | saving
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    suggestShelfLabels([book.id]).then(found => {
      if (!live) return
      const s = found[book.id]
      if (s) { setLabel(s); setNote(s.note); setStatus('ready') } else { setLabel(blank(book)); setError('No suggestion came back. Choose a label below.'); setStatus('editing') }
    }).catch(e => { if (live) { setLabel(blank(book)); setError(`${e.message} Choose a label below, or skip for now.`); setStatus('editing') } })
    return () => { live = false }
  }, [book])

  async function save() {
    setStatus(s => (s === 'ready' ? 'saving-ready' : 'saving')); setError('')
    try {
      const wrote = await saveNewShelfLabel(userId, book.id, label)
      onDone(wrote ? 'saved' : 'skipped')
    } catch (e) { setError(e.message || 'The label could not be saved.'); setStatus(s => (s === 'saving-ready' ? 'ready' : 'editing')) }
  }

  const lines = label ? previewLines(label) : null
  const surname = label ? normalizeFilingName(label.author) : ''
  const saving = status.startsWith('saving')
  return <section className="card added-label" aria-labelledby="added-label-title" aria-busy={status === 'loading'}>
    <h2 id="added-label-title"><Tag size={18} aria-hidden="true" />Shelf label for “{book.title}”</h2>
    {status === 'loading' && <p role="status" className="mb-0">Suggesting a label…</p>}
    {status !== 'loading' && <>
      {lines && <p className="added-label-preview"><span className="library-shelf-chip">{lines.join(' / ')}</span></p>}
      {surname && book.author && <p className="card-meta added-label-author">Filed under <strong>{surname}</strong> · author: {book.author}</p>}
      {note && (status === 'ready' || status === 'saving-ready') && <p className="added-label-note">{note}</p>}
      {(status === 'editing' || status === 'saving') && <ShelfLabelFields value={label} idPrefix="added" onChange={setLabel} />}
      {error && <p role="alert">{error}</p>}
    </>}
    <div className="added-label-actions">
      {status !== 'loading' && <button type="button" className="btn btn-primary" disabled={saving} onClick={save}>{saving ? 'Saving…' : status === 'ready' || status === 'saving-ready' ? 'Use this label' : 'Save label'}</button>}
      {(status === 'ready') && <button type="button" className="btn btn-secondary" onClick={() => setStatus('editing')}>Edit</button>}
      <button type="button" className="btn btn-ghost" disabled={saving} onClick={() => onDone('skipped')}>Skip for now</button>
    </div>
  </section>
}

const blank = book => ({ category: '', subcategory: '', author: suggestFilingName(book.author) })
