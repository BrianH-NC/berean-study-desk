import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Camera, Plus, Trash2, X } from 'lucide-react'
import { useAuth } from '../App'
import { saveOwned } from '../lib/dailyStudyData'
import { addDays, localDay } from '../lib/dailyStudyModel'
import { readBookContents } from '../lib/bookContents'
import { buildBookPlan, WEEKDAYS } from '../lib/bookPlan'
import './BookPlanDialog.css'

const MAX_PHOTOS = 4
const KIND_LABELS = { front: 'Front matter', part: 'Part heading', chapter: 'Chapter', back: 'Back matter' }
const blankRow = () => ({ key: crypto.randomUUID(), include: true, title: '', start: '', kind: 'chapter' })

// Build a book reading plan from photos of its table of contents: read the
// chapters, let the reader check them, then fit them into a timeframe.
// Opened from a book's page (book given) or from Reading Plans (pick a book).
export default function BookPlanDialog({ book: givenBook = null, books = [], onClose, onCreated }) {
  const dialog = useRef(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  const user = useAuth()
  const [bookId, setBookId] = useState(givenBook?.id || '')
  const book = givenBook || books.find(b => b.id === bookId) || null
  const [step, setStep] = useState('photos')
  const [photos, setPhotos] = useState([])
  const [rows, setRows] = useState([])
  const [lastPage, setLastPage] = useState(givenBook?.pages ? String(givenBook.pages) : '')
  const [note, setNote] = useState('')
  const [start, setStart] = useState(localDay())
  const [end, setEnd] = useState(addDays(localDay(), 27))
  const [weekdays, setWeekdays] = useState([0, 1, 2, 3, 4, 5, 6])
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState(null)

  const previews = useMemo(() => photos.map(file => URL.createObjectURL(file)), [photos])
  useEffect(() => () => previews.forEach(url => URL.revokeObjectURL(url)), [previews])

  const chapters = rows.filter(r => r.include).map(r => ({ title: r.title, start: r.start === '' ? NaN : Number(r.start) }))
  const plan = useMemo(() => {
    if (step !== 'schedule') return null
    try { return { ...buildBookPlan({ chapters, lastPage, start, end, weekdays }), error: '' } } catch (e) { return { error: e.message } }
  }, [step, rows, lastPage, start, end, weekdays]) // eslint-disable-line react-hooks/exhaustive-deps

  function close() { dialog.current?.close(); onClose() }
  function addPhotos(files) {
    const images = [...files].filter(f => f.type.startsWith('image/'))
    setPhotos(list => [...list, ...images].slice(0, MAX_PHOTOS))
    if (photos.length + images.length > MAX_PHOTOS) setError(`Use at most ${MAX_PHOTOS} photos. The first ${MAX_PHOTOS} were kept.`)
    else setError('')
  }
  async function read() {
    if (!book) { setError('Choose the book first.'); return }
    setBusy(true); setError('')
    try {
      const data = await readBookContents(photos)
      if (!data.readable || !data.entries?.length) throw new Error(data.note || 'No contents list could be read from these photos. Try a sharper, straight-on photo.')
      setRows(data.entries.map(e => ({ key: crypto.randomUUID(), include: e.kind === 'chapter', title: e.title, start: e.start_page ?? '', kind: e.kind })))
      // The contents shows where the main text ends (before notes and index);
      // the book's page count includes those, so it is only the fallback.
      if (data.last_page) setLastPage(String(data.last_page))
      else if (!lastPage && book.pages) setLastPage(String(book.pages))
      setNote(data.note || '')
      setStep('chapters')
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  function byHand() {
    if (!book) { setError('Choose the book first.'); return }
    setRows([blankRow()]); if (!lastPage && book.pages) setLastPage(String(book.pages)); setError(''); setStep('chapters')
  }
  function updateRow(key, fields) { setRows(list => list.map(r => r.key === key ? { ...r, ...fields } : r)) }
  function toSchedule() {
    if (!chapters.length) { setError('Tick at least one chapter to read.'); return }
    if (!title) setTitle(`Read ${book.title}`)
    setError(''); setStep('schedule')
  }
  function toggleDay(day) { setWeekdays(list => list.includes(day) ? list.filter(d => d !== day) : [...list, day].sort()) }
  async function create(event) {
    event.preventDefault()
    if (!plan || plan.error) return
    setBusy(true); setError('')
    try {
      const row = await saveOwned('reading_plans', user.id, null, { title: title.trim() || `Read ${book.title}`, kind: 'book', book_id: book.id, start_date: plan.items[0].date, interval_days: 1, items: plan.items })
      setCreated(row); onCreated?.(row)
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  return <dialog ref={dialog} className="book-plan-dialog" aria-labelledby="book-plan-title" onCancel={e => { e.preventDefault(); close() }}>
    <header><h2 id="book-plan-title">{created ? 'Reading plan created' : 'Make a reading plan'}</h2><button type="button" className="btn btn-ghost" aria-label="Close" onClick={close}><X size={18} aria-hidden="true" /></button></header>
    {!created && <ol className="book-plan-steps" aria-label="Steps">{[['photos', 'Contents'], ['chapters', 'Chapters'], ['schedule', 'Schedule']].map(([id, label], i) => <li key={id} aria-current={step === id ? 'step' : undefined}>{i + 1}. {label}</li>)}</ol>}
    {error && <p role="alert" className="book-plan-error">{error}</p>}

    {created ? <div className="book-plan-done">
      <p><strong>{created.title}</strong>: {created.items.length} readings from {created.items[0].date} to {created.items.at(-1).date}. Each day’s reading shows in Today’s study queue on Reading Plans.</p>
      <div className="book-plan-actions"><Link className="btn btn-primary" to="/reading-plans" onClick={close}>Open Reading Plans</Link><button type="button" className="btn btn-secondary" onClick={close}>Done</button></div>
    </div>

    : step === 'photos' ? <div className="book-plan-body">
      {givenBook ? <p className="book-plan-book">{givenBook.title}{givenBook.author ? ` · ${givenBook.author}` : ''}</p>
        : <label>Book<select className="input" value={bookId} onChange={e => setBookId(e.target.value)}><option value="">Choose a book from your library</option>{books.map(b => <option key={b.id} value={b.id}>{b.title}</option>)}</select></label>}
      <p>Take a photo of the book’s table of contents. If it runs over more than one page, add a photo of each page, in order.</p>
      <label className="btn btn-secondary book-plan-camera"><Camera size={16} aria-hidden="true" /> {photos.length ? 'Add another page' : 'Take or choose a photo'}<input type="file" accept="image/*" capture="environment" multiple hidden disabled={busy || photos.length >= MAX_PHOTOS} onChange={e => { addPhotos(e.target.files); e.target.value = '' }} /></label>
      {!!photos.length && <ul className="book-plan-photos">{photos.map((file, i) => <li key={previews[i]}><img src={previews[i]} alt={`Contents page ${i + 1}`} /><button type="button" className="btn btn-ghost" aria-label={`Remove page ${i + 1}`} onClick={() => setPhotos(list => list.filter((_, n) => n !== i))}><Trash2 size={14} aria-hidden="true" /></button></li>)}</ul>}
      <div className="book-plan-actions"><button type="button" className="btn btn-primary" disabled={busy || !photos.length} onClick={read}>{busy ? 'Reading the contents…' : 'Read the contents'}</button><button type="button" className="btn btn-ghost" disabled={busy} onClick={byHand}>Enter chapters by hand</button></div>
    </div>

    : step === 'chapters' ? <div className="book-plan-body">
      <p>Check the chapters and starting pages. Untick anything you won’t read, such as the index or notes.</p>
      {note && <p className="book-plan-note">{note}</p>}
      <div className="book-plan-table" role="table" aria-label="Chapters">
        <div role="row" className="book-plan-row is-head"><span role="columnheader">Read</span><span role="columnheader">Title</span><span role="columnheader">Starts on page</span><span role="columnheader"><span className="sr-only">Remove</span></span></div>
        {rows.map(row => <div role="row" key={row.key} className={`book-plan-row${row.include ? '' : ' is-skipped'}`}>
          <span role="cell"><input type="checkbox" checked={row.include} aria-label={`Read ${row.title || 'this chapter'}`} onChange={e => updateRow(row.key, { include: e.target.checked })} /></span>
          <span role="cell"><input className="input" value={row.title} aria-label="Chapter title" maxLength={200} onChange={e => updateRow(row.key, { title: e.target.value })} />{row.kind !== 'chapter' && <small>{KIND_LABELS[row.kind]}</small>}</span>
          <span role="cell"><input className="input" type="number" inputMode="numeric" min="1" value={row.start} aria-label={`Starting page for ${row.title || 'this chapter'}`} onChange={e => updateRow(row.key, { start: e.target.value })} /></span>
          <span role="cell"><button type="button" className="btn btn-ghost" aria-label={`Remove ${row.title || 'this row'}`} onClick={() => setRows(list => list.filter(r => r.key !== row.key))}><Trash2 size={14} aria-hidden="true" /></button></span>
        </div>)}
      </div>
      <button type="button" className="btn btn-ghost book-plan-add" onClick={() => setRows(list => [...list, blankRow()])}><Plus size={14} aria-hidden="true" /> Add a chapter</button>
      <label className="book-plan-last">Last page you’ll read<input className="input" type="number" inputMode="numeric" min="1" value={lastPage} onChange={e => setLastPage(e.target.value)} /><small>The last chapter runs to this page.</small></label>
      <div className="book-plan-actions"><button type="button" className="btn btn-primary" onClick={toSchedule}>Next: choose dates</button><button type="button" className="btn btn-ghost" onClick={() => setStep('photos')}>Back</button></div>
    </div>

    : <form className="book-plan-body" onSubmit={create}>
      <label>Plan name<input className="input" required maxLength={200} value={title} onChange={e => setTitle(e.target.value)} /></label>
      <div className="book-plan-dates"><label>Start<input className="input" type="date" required value={start} onChange={e => setStart(e.target.value)} /></label><label>Finish by<input className="input" type="date" required min={start} value={end} onChange={e => setEnd(e.target.value)} /></label></div>
      <fieldset className="book-plan-weekdays"><legend>Reading days</legend>{WEEKDAYS.map(([label, day]) => <label key={day}><input type="checkbox" checked={weekdays.includes(day)} onChange={() => toggleDay(day)} /><span>{label}</span></label>)}</fieldset>
      {plan?.error ? <p role="alert" className="book-plan-error">{plan.error}</p> : plan && <section className="book-plan-preview" aria-label="Plan preview">
        <p><strong>{plan.items.length} readings</strong>, about {plan.perDay} pages each{plan.items.length < plan.days ? ` (spread over ${plan.days} reading days)` : ''}.</p>
        <ol>{plan.items.map(item => <li key={item.date + item.start}><time dateTime={item.date}>{new Date(`${item.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</time><span>{item.label}</span></li>)}</ol>
      </section>}
      <div className="book-plan-actions"><button className="btn btn-primary" disabled={busy || !plan || !!plan.error}>{busy ? 'Creating…' : 'Create plan'}</button><button type="button" className="btn btn-ghost" onClick={() => setStep('chapters')}>Back</button></div>
    </form>}
  </dialog>
}
