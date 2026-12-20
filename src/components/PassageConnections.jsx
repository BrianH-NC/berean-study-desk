import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../App'
import { ownedRows } from '../lib/dailyStudyData'
import { overlaps } from '../lib/dailyStudyModel'
import { primaryRefSegments } from '../lib/primaryText'
import { findReferences } from '../lib/scriptureTagger'
import { supabase } from '../lib/supabase'
import { CANONICAL_BOOKS } from '../lib/entries'
import { libraryForPassage, checksCitingPassage } from '../lib/passageLibrary'
import { buildLibraryIndex, recommendedForBook, statusMap } from '../lib/readingLists'
import { loadItemsForBook } from '../lib/readingListsData'
import { verdictClass } from '../lib/verdict'
import NoteWorkspaceEditor from './NoteWorkspaceEditor'
import '../screens/Notes.css'
import '../screens/DailyStudy.css'

const COLUMNS = {
  sermons: 'id,title,speaker,primary_ref,detected_refs',
  books: 'id,title,author,tags,subjects',
  prayer_requests: 'id,title,body,ref,answered_at',
  topic_links: 'id,topic_key,entity_type,entity_id,label',
  wishlist: 'id,title,author',
}
const TABLES = ['entries', 'sermons', 'study_sessions', 'books', 'prayer_requests', 'topic_links', 'theology_checks', 'wishlist']
const OWNERSHIP = { owned: 'In your library', wishlist: 'On your wishlist', maybe: 'Maybe in your library', none: 'Not in your library' }
const CHECK_COLUMNS = 'id,kind,title,name,verdict,summary,strengths,concerns,followups,denominational_note,alternative_suggestion,alt_summary'
const REASONS = { notes: 'Linked in your notes', title: 'Title', subject: 'Subject', tag: 'Tag' }
// theology_checks has no user_id column (visibility is handled by RLS), so it
// can't go through ownedRows.
async function loadChecks() {
  const { data, error } = await supabase.from('theology_checks').select(CHECK_COLUMNS)
  if (error) throw error
  return data || []
}
const loadTable = (t, userId) => (t === 'theology_checks' ? loadChecks() : ownedRows(t, userId, COLUMNS[t] || '*'))

const mentions = (texts, passage) => texts.some((text) => findReferences(text || '').some((r) => overlaps(r, passage)))
const excerpt = (text, max = 110) => (text.length > max ? `${text.slice(0, max).trim()}…` : text)
// Topic keys look like "system:grace" or a bare id; show something readable.
const topicName = (key) => {
  const name = String(key).replace(/^system:/, '').replace(/[-_]+/g, ' ')
  return name.charAt(0).toUpperCase() + name.slice(1)
}

export function usePassageConnections(userId, book, chapter, verseRange) {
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

  const parsedNotes = useMemo(() => (data.entries || []).map((note) => ({ note, refs: findReferences(note.ref || '') })), [data.entries])
  const start = verseRange?.start, end = verseRange?.end
  // Scanning every note/quotation body for citations is the costly part, so
  // it only reruns when the loaded data or the passage actually changes.
  const derived = useMemo(() => {
    const passage = { book, chapter, verseStart: start, verseEnd: end }
    const isQuotation = (n) => n.note_type === 'quotation'
    const notes = parsedNotes.filter((n) => !isQuotation(n.note) && n.refs.some((r) => overlaps(r, passage))).map((n) => n.note)
    const noteIds = new Set(notes.map((n) => n.id))
    // Notes whose Scripture field is something else but whose text cites the passage.
    const mentionedNotes = (data.entries || []).filter((n) => !isQuotation(n) && !noteIds.has(n.id) && mentions([n.body, n.title], passage))
    const sermons = (data.sermons || []).filter((s) => [...primaryRefSegments(s.primary_ref), ...(s.detected_refs || [])].some((r) => overlaps(r, passage)))
    const sessions = (data.study_sessions || []).filter((s) => overlaps({ ...s.state, verseStart: s.state?.verseRange?.start, verseEnd: s.state?.verseRange?.end }, passage))
    const linkedBooks = new Set(notes.map((n) => n.shelf_book_id).filter(Boolean))
    const library = libraryForPassage(data.books || [], book, CANONICAL_BOOKS, linkedBooks)
    const books = library.direct
    const checks = checksCitingPassage(data.theology_checks || [], passage)
    const prayers = (data.prayer_requests || []).filter((p) => mentions([p.ref, p.body, p.title], passage))
    const booksById = new Map((data.books || []).map((b) => [b.id, b]))
    // Quotation notes that cite the passage, in their Scripture field or their text.
    const quotations = parsedNotes.filter((n) => isQuotation(n.note) && (n.refs.some((r) => overlaps(r, passage)) || mentions([n.note.body, n.note.title], passage)))
      .map(({ note }) => ({ id: note.id, quote: note.title, page: note.page, bookTitle: booksById.get(note.shelf_book_id)?.title }))
    const topics = [...new Set((data.topic_links || []).filter((l) => l.entity_type === 'scripture' && mentions([l.entity_id], passage)).map((l) => l.topic_key))]
    const statuses = statusMap(reading, buildLibraryIndex(data.books || [], data.wishlist || []))
    const picks = recommendedForBook(reading, book, statuses)
    const withStatus = (rows) => rows.map((r) => ({ ...r, ownership: statuses.get(r.id)?.status || 'none' }))
    const recommended = { direct: withStatus(picks.direct), group: withStatus(picks.group) }
    return { notes, mentionedNotes, sermons, sessions, books, broaderBooks: library.broader, testament: library.testament, checks, prayers, quotations, topics, recommended }
  }, [data, parsedNotes, reading, book, chapter, start, end])
  const notesAtVerse = (verse) => parsedNotes.filter((n) => n.refs.some((r) => r.verseStart && overlaps(r, { book, chapter, verseStart: verse, verseEnd: verse }))).map((n) => n.note)
  return { ...derived, allBooks: data.books || [], notesAtVerse, loading, errors, reload: () => { setLoading(true); setRetry((n) => n + 1) } }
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
export default function PassageConnections({ connections, passageRef, onOpen, only }) {
  const { notes, mentionedNotes, sermons, sessions, books, broaderBooks = [], testament, checks = [], prayers, quotations, topics, recommended = { direct: [], group: [] }, loading, errors, reload } = connections
  const show = kind => !only || only === kind
  const counts = { notes: notes.length + mentionedNotes.length + prayers.length + topics.length + sessions.length, library: books.length + quotations.length + checks.length, sermons: sermons.length }
  const total = only ? counts[only] : counts.notes + counts.library + counts.sermons
  const bibleBook = passageRef.replace(/\s+\d.*$/, '')
  return (
    <section className="card passage-connections">
      <header>
        <h2>{only === 'library' ? `Books and quotations for ${passageRef}` : only === 'notes' ? `Your notes on ${passageRef}` : `Connected to ${passageRef}`}</h2>
        <button className="btn btn-ghost" onClick={reload}>Refresh connections</button>
      </header>
      {loading ? <p role="status">Finding your passage material…</p> : (
        <>
          {errors.length > 0 && <p role="alert">Some material could not load ({errors.join(', ')}). <button onClick={reload}>Retry</button></p>}
          <p className="bible-muted">{total ? `${total} item${total === 1 ? '' : 's'} across your study connect to this passage.` : only === 'library' ? 'Nothing in your library cites this passage yet.' : 'Nothing in your study connects to this passage yet.'}</p>
          <div className="passage-connection-grid">
            {show('notes') && <section>
              <h3>Notes ({notes.length + mentionedNotes.length})</h3>
              {notes.length > 0 && <ul>{notes.map((n) => <li key={n.id}><button onClick={() => onOpen(n)}>{n.title || 'Untitled note'}</button><small className="block">{n.ref}</small></li>)}</ul>}
              {mentionedNotes.length > 0 && (
                <>
                  <p className="bible-muted">Cited in the text of:</p>
                  <ul>{mentionedNotes.map((n) => <li key={n.id}><Link to={`/notebook/${n.id}`}>{n.title || 'Untitled note'}</Link></li>)}</ul>
                </>
              )}
              {!notes.length && !mentionedNotes.length && <p>No linked notes.</p>}
              <Link to="/notebook/new" state={{ ref: passageRef, note_type: 'scripture' }}>Add a passage note →</Link>
            </section>}
            {!only && <section>
              <h3>Sermons ({sermons.length})</h3>
              {sermons.length ? <ul>{sermons.map((s) => <li key={s.id}><Link to={`/sermons/${s.id}`}>{s.title || 'Untitled sermon'}</Link><small className="block">{s.speaker}</small></li>)}</ul> : <p>No sermons reference this passage.</p>}
            </section>}
            {show('notes') && <section>
              <h3>Prayers ({prayers.length})</h3>
              {prayers.length ? <ul>{prayers.map((p) => <li key={p.id}><Link to="/prayer">{p.title}</Link>{p.answered_at && <small className="block">Answered</small>}</li>)}</ul> : <p>No prayer requests cite this passage.</p>}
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
              {checks.length ? <ul>{checks.map((c) => <li key={c.id}><Link to={`/checks/${c.id}`}>{c.title || c.name || 'Untitled check'}</Link><small className="block"><span className={`tag ${verdictClass(c.verdict)}`}>{c.verdict || 'Unable to Assess'}</span></small></li>)}</ul> : <p>No Doctrine Check cites this passage.</p>}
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
