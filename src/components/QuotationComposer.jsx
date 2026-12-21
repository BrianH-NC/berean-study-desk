import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import QuotationBookPicker from './QuotationBookPicker'
import QuotationScan from './QuotationScan'
import { quotationNoteFields } from '../lib/quotationNote'

// New quotation note: book, page, the quote (typed or read from a photo), and a reflection.
export default function QuotationComposer({ books, initialBookId = '', onSave, onClose }) {
  const dialog = useRef(null)
  const [bookId, setBookId] = useState(initialBookId)
  const [page, setPage] = useState('')
  const [quote, setQuote] = useState('')
  const [reflection, setReflection] = useState('')
  const [tags, setTags] = useState('')
  const [scanning, setScanning] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { dialog.current?.showModal() }, [])
  const fields = quotationNoteFields({ quote, reflection, page, bookId, tags: tags.split(',') })

  async function save(e) {
    e.preventDefault()
    if (!fields) { setError(bookId ? 'Type or scan the quotation.' : 'Choose the book it comes from.'); return }
    setSaving(true); setError('')
    try { await onSave(fields) } catch (err) { setError(err.message || 'The quotation could not be saved.'); setSaving(false) }
  }

  return <dialog ref={dialog} className="notes-confirm-dialog quotation-composer" aria-labelledby="quotation-composer-title" onCancel={e => { if (saving) e.preventDefault() }} onClose={onClose}>
    <form onSubmit={save}>
      <header><h2 id="quotation-composer-title">New quotation</h2><button type="button" className="quotation-close" aria-label="Close" disabled={saving} onClick={() => dialog.current?.close()}><X size={18} aria-hidden="true" /></button></header>
      {books.length ? <QuotationBookPicker books={books} value={bookId} onChange={setBookId} required disabled={saving} />
        : <p>Add the book to your Library first, then save quotations from it.</p>}
      <label>Page<input className="input" value={page} maxLength={40} disabled={saving} onChange={e => setPage(e.target.value)} /></label>
      <label>Quotation<textarea className="input" rows={5} value={quote} maxLength={20000} disabled={saving || scanning} onChange={e => setQuote(e.target.value)} /></label>
      <QuotationScan disabled={saving} onBusy={setScanning} onText={text => setQuote(q => q.trim() ? `${q.trim()}\n\n${text}` : text)} />
      <label>Your reflection <small>(optional)</small><textarea className="input" rows={3} value={reflection} disabled={saving} onChange={e => setReflection(e.target.value)} /></label>
      <label>Tags <small>(comma separated)</small><input className="input" value={tags} disabled={saving} onChange={e => setTags(e.target.value)} /></label>
      {error && <p role="alert" className="quotation-error">{error}</p>}
      <div><button type="button" disabled={saving} onClick={() => dialog.current?.close()}>Cancel</button><button className="btn btn-primary" disabled={saving || scanning || !books.length}>{saving ? 'Saving…' : 'Save quotation'}</button></div>
    </form>
  </dialog>
}
