import { frameworkLabel, assessmentVerdictLabel } from '../../supabase/functions/_shared/doctrineFramework.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../App'
import { ownedRows } from '../lib/dailyStudyData'
import { passageScope, passageMaterials, indexPassageMaterials, referencesOverlap, citesPassage } from '../lib/passageMatch'
import { checksList } from '../lib/theologyCheck'
import { linkPassageToNote } from '../lib/noteExcerpts'
import { CANONICAL_BOOKS } from '../lib/entries'
import { libraryForPassage, checksCitingPassage } from '../lib/passageLibrary'
import { buildLibraryIndex, recommendedForBook, statusMap } from '../lib/readingLists'
import { loadItemsForBook } from '../lib/readingListsData'
import { verdictClass } from '../lib/verdict'
import NoteWorkspaceEditor from './NoteWorkspaceEditor'
import '../screens/Notes.css'
import '../screens/DailyStudy.css'

const COLUMNS = {
  sermons: 'id,title,speaker,primary_ref,primary_text,detected_refs',
  books: 'id,title,author,tags,subjects',
  prayer_requests: 'id,title,body,ref,answered_at',
  topic_links: 'id,topic_key,entity_type,entity_id,label',
  wishlist: 'id,title,author',
  book_files: 'id,book_id,filename',
  book_annotations: 'id,file_id,entry_id,quote,location,color',
  book_quotations: 'id,book_id,quote,reflection,page',
}
const TABLES = ['entries', 'sermons', 'study_sessions', 'books', 'prayer_requests', 'topic_links', 'theology_checks', 'wishlist', 'book_files', 'book_annotations', 'book_quotations']
const OWNERSHIP = { owned: 'In your library', wishlist: 'On your wishlist', maybe: 'Maybe in your library', none: 'Not in your library' }
const REASONS = { notes: 'Linked in your notes', title: 'Title', subject: 'Subject', tag: 'Tag' }
// Use the same paginated, per-account visible view as the Doctrine Check index.
async function loadChecks() {
  const rows = []
  for (let offset = 0; ; offset += 200) {
    const { data } = await checksList(false, offset)
    rows.push(...(data || []))
    if (!data || data.length < 200) return rows
  }
}
const loadTable = (t, userId) => (t === 'theology_checks' ? loadChecks() : ownedRows(t, userId, COLUMNS[t] || '*'))
const excerpt = (text = '', max = 110) => (String(text || '').length > max ? `${text.slice(0, max).trim()}…` : text || 'Untitled')
// Topic keys look like "system:grace" or a bare id; show something readable.
const topicName = (key) => {
  const name = String(key).replace(/^system:/, '').replace(/[-_]+/g, ' ')
  return name.charAt(0).toUpperCase() + name.slice(1)
}

export function usePassageConnections(userId, book, chapter, verseRange, selectedVerses = []) {
  const [data, setData] = useState({}), [errors, setErrors] = useState([]), [loading, setLoading] = useState(true), [retry, setRetry] = useState(0)
  useEffect(() => {
    let active = true
    Promise.allSettled(TABLES.map((t) => loadTable(t, userId))).then((results) => {
      if (!active) return
      setData(Object.fromEntries(results.map((r, i) => [TABLES[i], r.status === 'fulfilled' ? r.value : []])))
      setErrors(results.flatMap((r, i) => (r.status === 'rejected' ? [TABLES[i]] : [])))
      setLoading(false)
    })
    return () => { active = false }
  }, [userId, retry])

  // Reading-list entries about this Bible book (the Akin Library and any other list).
  const [reading, setReading] = useState([])
  useEffect(() => {
    let active = true
    loadItemsForBook(book).then((rows) => { if (active) setReading(rows) }).catch(() => { if (active) setReading([]) })
    return () => { active = false }
  }, [book])

  const materialIndex = useMemo(() => indexPassageMaterials(data), [data])
  const selectionKey = [...selectedVerses].sort((a,b) => a-b).join(',')
  const start = verseRange?.start, end = verseRange?.end
  const derived = useMemo(() => {
    const scope = passageScope(book, chapter, { start, end }, selectionKey ? selectionKey.split(',').map(Number) : [])
    const material = passageMaterials(data, scope, materialIndex)
    const isQuotation = n => n.note_type === 'quotation'
    const notes = material.filed.filter(n => !isQuotation(n))
    const mentionedNotes = material.mentioned.filter(n => !isQuotation(n))
    const sessions = (data.study_sessions || []).filter(s => referencesOverlap([{ ...s.state, verseStart: s.state?.verseRange?.start, verseEnd: s.state?.verseRange?.end }], scope))
    const linkedBooks = new Set([...material.matchedNotes.map(n => n.shelf_book_id), ...material.highlights.map(a => a.file.book_id), ...material.quotations.map(q => q.book_id)].filter(Boolean))
    const library = libraryForPassage(data.books || [], book, CANONICAL_BOOKS, linkedBooks)
    const checks = checksCitingPassage(data.theology_checks || [], scope, material.checkIds)
    const prayers = (data.prayer_requests || []).filter(p => citesPassage(p.ref, scope, true) || [p.body, p.title].some(t => citesPassage(t, scope)))
    const booksById = new Map((data.books || []).map(b => [b.id, b]))
    const quotations = material.matchedNotes.filter(isQuotation).map(note => ({ id: note.id, quote: note.title || note.body, page: note.page, bookTitle: booksById.get(note.shelf_book_id)?.title }))
    const topics = [...new Set((data.topic_links || []).filter(l => l.entity_type === 'scripture' && citesPassage(l.entity_id, scope, true)).map(l => l.topic_key))]
    const statuses = statusMap(reading, buildLibraryIndex(data.books || [], data.wishlist || []))
    const picks = recommendedForBook(reading, book, statuses)
    const withStatus = rows => rows.map(r => ({ ...r, ownership: statuses.get(r.id)?.status || 'none' }))
    return { notes, mentionedNotes, sermons: material.sermons, highlights: material.highlights, bookQuotations: material.quotations, sessions, books: library.direct, broaderBooks: library.broader, testament: library.testament, checks, prayers, quotations, topics, recommended: { direct: withStatus(picks.direct), group: withStatus(picks.group) } }
  }, [data, materialIndex, reading, book, chapter, start, end, selectionKey])
  const notesAtVerse = verse => materialIndex.notes.filter(n => referencesOverlap(n.filed.filter(r=>r.verseStart != null), [{ book, chapter, verseStart: verse, verseEnd: verse }])).map(n => n.note)
  return { ...derived, allBooks: data.books || [], allNotes: data.entries || [], allChecks: data.theology_checks || [], notesAtVerse, loading, errors, reload: () => { setLoading(true); setRetry((n) => n + 1) } }
}

function RecommendedList({ rows }) {
  return (
    <ul>
      {rows.map((r) => (
        <li key={r.id}>
          {r.is_first_pick && <><span aria-hidden="true">★ </span><span className="sr-only">First selection: </span></>}{r.title}
          <small className="block">{[r.author, r.series, OWNERSHIP[r.ownership]].filter(Boolean).join(' · ')}</small>
        </li>
      ))}
    </ul>
  )
}

// only: 'notes' (your notes, prayers, topics, layouts) or 'library' (books,
// quotations, Doctrine Checks, reading lists) for the Bible study panel tabs;
// left out, everything shows, as under a layout or sermon.
export default function PassageConnections({ connections, passageRef, onOpen, only, sessionNoteId, book, onBrowseSermons }) {
  const user = useAuth()
  const [pick, setPick] = useState(''), [busy, setBusy] = useState(false), [status, setStatus] = useState('')
  async function linkNote() {
    const note = connections.allNotes.find(n => n.id === pick)
    if (!note) return
    setBusy(true); setStatus('')
    try { await linkPassageToNote(user.id, note, passageRef.split(';').map(r => r.trim())); setStatus('Passage linked to note.'); setPick(''); connections.reload() } catch(e) { setStatus(e.message) } finally { setBusy(false) }
  }
  const { notes, mentionedNotes, sermons, highlights = [], bookQuotations = [], sessions, books, broaderBooks = [], testament, checks = [], prayers, quotations, topics, recommended = { direct: [], group: [] }, loading, errors, reload } = connections
  const show = kind => !only || only === kind
  const counts = { notes: notes.length + mentionedNotes.length + prayers.length + topics.length + sessions.length, library: books.length + quotations.length + checks.length + highlights.length + bookQuotations.length, sermons: sermons.length }
  const total = only ? counts[only] : counts.notes + counts.library + counts.sermons
  const bibleBook = book || passageRef.replace(/\s+\d.*$/, '')
  return (
    <section className="card passage-connections">
      <header>
        <h2>{only === 'library' ? `Books and quotations for ${passageRef}` : only === 'notes' ? `Your notes on ${passageRef}` : only === 'sermons' ? `Saved sermons on ${passageRef}` : `Connected to ${passageRef}`}</h2>
        <button className="btn btn-ghost" onClick={reload}>Refresh connections</button>
      </header>
      {loading ? <p role="status">Finding your passage material…</p> : (
        <>
          {errors.length > 0 && <p role="alert">Some material could not load ({errors.join(', ')}). <button onClick={reload}>Retry</button></p>}
          <p className="bible-muted">{total ? `${total} item${total === 1 ? '' : 's'} across your study connect to this passage or Bible book.` : only === 'library' ? 'No connected library material yet.' : 'Nothing in your study connects to this passage yet.'}</p>
          <div className="passage-connection-grid">
            {show('notes') && <section>
              <h3>Notes ({notes.length + mentionedNotes.length})</h3>
              {notes.length > 0 && <ul>{notes.map((n) => <li key={n.id}><button onClick={() => onOpen(n)}>{n.title || 'Untitled note'}</button><small className="block">{[n.ref,connections.allBooks.find(b=>b.id===n.shelf_book_id)?.title,n.page?'p. '+n.page:null].filter(Boolean).join(' · ')}</small></li>)}</ul>}
              {mentionedNotes.length > 0 && (
                <>
                  <p className="bible-muted">Cited in the text of:</p>
                  <ul>{mentionedNotes.map((n) => <li key={n.id}><Link to={`/notebook/${n.id}`}>{n.title || 'Untitled note'}</Link></li>)}</ul>
                </>
              )}
              {!notes.length && !mentionedNotes.length && <p>No linked notes.</p>}
              <Link to="/notebook/new" state={{ ref: passageRef, note_type: 'scripture' }}>Add a passage note →</Link>
              <div className="field mt-3"><label htmlFor="passage-note-picker">Link this passage to an existing note</label><select id="passage-note-picker" className="input" value={pick} onChange={e=>{setPick(e.target.value);setStatus('')}}><option value="">Choose a note…</option>{connections.allNotes.filter(n=>n.id!==sessionNoteId).map(n=><option key={n.id} value={n.id}>{n.title||'Untitled note'}{n.ref?' · '+n.ref:''}</option>)}</select><button type="button" className="btn btn-secondary" disabled={!pick||busy} onClick={linkNote}>{busy?'Linking…':'Link passage'}</button>{status&&<p role="status">{status}</p>}</div>
            </section>}
            {show('sermons') && <section>
              <h3>Sermons ({sermons.length})</h3>
              {sermons.length ? <ul>{sermons.map((s) => <li key={s.id}><Link to={`/sermons/${s.id}`}>{s.title || 'Untitled sermon'}</Link><small className="block">{s.speaker}</small><Link className="card-meta" to="/notebook/new" state={{ref:passageRef,sermon_id:s.id,title:'Notes on '+(s.title||'sermon')}}>Add linked note</Link></li>)}</ul> : <p>No saved sermons reference this passage.</p>}{onBrowseSermons&&<button className="btn btn-ghost" onClick={onBrowseSermons}>Browse indexed sermons →</button>}
            </section>}
            {show('notes') && <section>
              <h3>Prayers ({prayers.length})</h3>
              {prayers.length ? <ul>{prayers.map((p) => <li key={p.id}><Link to="/prayer">{p.title}</Link>{p.answered_at && <small className="block">Answered</small>}</li>)}</ul> : <p>No prayer requests cite this passage.</p>}
            </section>}
            {show('library') && <section>
              <h3>Book highlights and passage notes ({highlights.length + bookQuotations.length})</h3>
              {highlights.length || bookQuotations.length ? <ul>
                {highlights.map(h => <li key={h.id}><Link to={`/reading/${h.file.book_id}?file=${h.file.id}&annotation=${h.id}`}>{excerpt(h.quote)}</Link><small className="block">{h.book?.title || h.file.filename}{h.location?.page ? `, p. ${h.location.page}` : ''}</small>{h.entry_id && connections.allNotes.some(n=>n.id===h.entry_id) ? <Link to={`/notebook/${h.entry_id}`}>Open passage note</Link> : <Link to="/notebook/new" state={{ref:passageRef,shelf_book_id:h.file.book_id,title:`Notes on ${h.book?.title || h.file.filename}`,body:h.quote,page:h.location?.page ? String(h.location.page) : null}}>Create linked note</Link>}</li>)}
                {bookQuotations.map(q => <li key={q.id}><Link to={`/shelf/${q.book_id}?tab=notes`}>{excerpt(q.quote)}</Link><small className="block">{q.book?.title}{q.page ? `, p. ${q.page}` : ''}</small><Link to="/notebook/new" state={{ref:passageRef,shelf_book_id:q.book_id,note_type:'quotation',title:excerpt(q.quote),body:[q.quote,q.reflection].filter(Boolean).join('\n\n'),page:q.page}}>Create linked note</Link></li>)}
              </ul> : <p>No saved highlights or book passage notes cite this passage.</p>}
            </section>}
            {show('library') && <section>
              <h3>Quotations ({quotations.length})</h3>
              {quotations.length ? <ul>{quotations.map((q) => <li key={q.id}><Link to={`/notebook/${q.id}`}>{excerpt(q.quote)}</Link>{q.bookTitle && <small className="block">{q.bookTitle}{q.page ? `, p. ${q.page}` : ''}</small>}</li>)}</ul> : <p>No quotation notes cite this passage.</p>}
            </section>}
            {show('notes') && <section>
              <h3>Topics ({topics.length})</h3>
              {topics.length ? <ul>{topics.map((key) => <li key={key}><Link to={`/topics/${encodeURIComponent(key)}`}>{topicName(key)}</Link></li>)}</ul> : <p>No topics link this passage.</p>}
            </section>}
            {show('notes') && <section>
              <h3>Saved layouts ({sessions.length})</h3>
              {sessions.length ? <ul>{sessions.map((s) => <li key={s.id}><Link to={`/bible?session=${s.id}`}>{s.title}</Link></li>)}</ul> : <p>No saved layouts for this passage.</p>}
            </section>}
            {show('library') && <section>
              <h3>Your library on {bibleBook} ({books.length})</h3>
              <p className="bible-muted">Books whose title, subject, or tags name {bibleBook}, or that your notes on this passage link to.</p>
              {books.length ? <ul>{books.map((b) => <li key={b.id}><Link to={`/shelf/${b.id}`}>{b.title}</Link><small className="block">{[b.author, REASONS[b.reason]].filter(Boolean).join(' · ')}</small></li>)}</ul> : <p>No books on {bibleBook} in your library yet.</p>}
              {broaderBooks.length > 0 && (
                <details className="passage-broader">
                  <summary>Broader resources ({broaderBooks.length})</summary>
                  <p className="bible-muted">{testament} surveys and general commentaries.</p>
                  <ul>{broaderBooks.map((b) => <li key={b.id}><Link to={`/shelf/${b.id}`}>{b.title}</Link>{b.author && <small className="block">{b.author}</small>}</li>)}</ul>
                </details>
              )}
            </section>}
            {show('library') && <section>
              <h3>Recommended on {bibleBook} ({recommended.direct.length})</h3>
              <p className="bible-muted">From your reading lists: first selections first, then the ones you don’t have yet.</p>
              {recommended.direct.length ? <RecommendedList rows={recommended.direct.slice(0, 6)} /> : <p>No reading list recommends a book on {bibleBook} yet.</p>}
              {(recommended.direct.length > 6 || recommended.group.length > 0) && (
                <details className="passage-broader">
                  <summary>More recommendations ({Math.max(recommended.direct.length - 6, 0) + recommended.group.length})</summary>
                  {recommended.direct.length > 6 && <RecommendedList rows={recommended.direct.slice(6)} />}
                  {recommended.group.length > 0 && <><p className="bible-muted">Surveys covering several books, including {bibleBook}.</p><RecommendedList rows={recommended.group} /></>}
                </details>
              )}
              {(recommended.direct.length > 0 || recommended.group.length > 0) && <Link to={`/shelf/lists?book=${encodeURIComponent(bibleBook)}`}>See all in Reading lists →</Link>}
            </section>}
            {show('library') && <section>
              <h3>Doctrine Checks ({checks.length})</h3>
              {checks.length ? <ul>{checks.map((c) => <li key={c.id}><Link to={`/checks/${c.id}`}>{c.title || c.name || 'Untitled check'}</Link><small className="block"><span className={`tag ${verdictClass(c.verdict)}`}>{assessmentVerdictLabel(c)}</span> · {frameworkLabel(c)}</small><Link className="card-meta" to="/notebook/new" state={{ref:passageRef,doctrine_check_id:c.id,note_type:'doctrine_check',title:'Notes on '+(c.title||c.name)}}>Add linked note</Link></li>)}</ul> : <p>No visible Doctrine Check cites this passage or is linked through a matching note.</p>}
            </section>}
          </div>
        </>
      )}
    </section>
  )
}

export function PassageNoteDialog({ note, onClose, onSaved, books }) {
  const user = useAuth(), dialog = useRef(null), saveRef = useRef(null), [busy, setBusy] = useState(false), [error, setError] = useState('')
  useEffect(() => { dialog.current.showModal() }, [])
  async function close() { setBusy(true); try { await saveRef.current?.flush(); dialog.current.close(); onClose() } catch (e) { setError(e.message) } finally { setBusy(false) } }
  return <dialog ref={dialog} className="passage-note-dialog" aria-label="Edit verse note" onCancel={(e) => { e.preventDefault(); void close() }}><header><h2>Verse note</h2><button className="btn btn-secondary" disabled={busy} onClick={close}>Save &amp; return to passage</button></header>{error && <p role="alert">{error}</p>}<NoteWorkspaceEditor note={note} userId={user.id} notes={[note]} books={books} checks={[]} onSaved={onSaved} onOpen={() => {}} saveRef={saveRef} sessionMode /></dialog>
}
