import './Library.css'
import './Logos.css'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { ExternalLink, NotebookPen, Upload } from 'lucide-react'
import { useAuth } from '../App'
import { supabase } from '../lib/supabase'
import { LIBRARY_TAXONOMY, shelfCategory, shelfSubcategory, sortShelfOrder } from '../lib/shelfLabels'
import { sortLibrary } from '../lib/libraryPresentation'
import { logosOpenUrl } from '../lib/logosLibrary'
import BookCover from '../components/BookCover'
import { loadListItems, loadLists } from '../lib/readingListsData'
import { booksOnList } from '../lib/readingLists'

const COLUMNS = 'id,cover_url,title,author,publisher,pub_date,reading_status,completed_at,shelf_category,shelf_subcategory,shelf_author,logos,logos_resource_id,created_at,updated_at,subjects'
const STATUSES = [['unread', 'To Read'], ['in-progress', 'Reading'], ['read', 'Finished'], ['reference', 'Reference'], ['paused', 'Paused']]
const PAGE = 60

async function loadLogosBooks(userId) {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('books').select(COLUMNS).eq('user_id', userId).eq('format', 'logos').order('id').range(from, from + 999)
    if (error) throw error
    rows.push(...data)
    if (data.length < 1000) return rows
  }
}

export default function LogosLibrary() {
  const user = useAuth()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const [books, setBooks] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [readingLists, setReadingLists] = useState([])
  const q = params.get('q') || ''
  const cat = params.get('cat') || ''
  const sub = params.get('sub') || ''
  const type = params.get('type') || ''
  const status = params.get('status') || ''
  const license = params.get('license') || ''
  const onList = params.get('list') || ''
  const sort = ['shelf', 'title', 'author', 'recent'].includes(params.get('sort')) ? params.get('sort') : 'shelf'
  const limit = Math.max(PAGE, Number(params.get('limit')) || PAGE)

  function update(values) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(values)) { if (value) next.set(key, value); else next.delete(key) }
    if (!Object.hasOwn(values, 'limit')) next.delete('limit')
    setParams(next, { replace: true })
  }

  const load = useCallback(() => loadLogosBooks(user.id)
    .then(rows => { setBooks(rows); setLoadError('') })
    .catch(() => setLoadError('Your Logos Library could not be loaded. Please try again.')), [user.id])
  useEffect(() => { void load() }, [load])
  // Curated reading lists (the Akin Library): their entries, matched against these resources below.
  useEffect(() => {
    let active = true
    loadLists().then(lists => Promise.all(lists.map(async list => ({ list, items: await loadListItems(list.id) }))))
      .then(rows => { if (active) setReadingLists(rows) }).catch(() => {})
    return () => { active = false }
  }, [])

  async function setStatus(book, value) {
    setSaveError('')
    const values = { reading_status: value, completed_at: value === 'read' ? (book.completed_at || new Date().toISOString().slice(0, 10)) : book.completed_at }
    const { error } = await supabase.from('books').update(values).eq('user_id', user.id).eq('id', book.id)
    if (error) { setSaveError(`Could not update “${book.title}”: ${error.message}`); return }
    setBooks(rows => rows.map(b => b.id === book.id ? { ...b, ...values } : b))
  }

  const all = useMemo(() => books || [], [books])
  const listMarks = useMemo(() => readingLists.map(({ list, items }) => ({ list, marks: booksOnList(items, all) })), [readingLists, all])
  const marksFor = id => listMarks.flatMap(({ list, marks }) => marks.has(id) ? [{ list, ...marks.get(id) }] : [])
  const [listSlug, listFirst] = onList.split(':')
  const listFilter = listMarks.find(({ list }) => list.slug === listSlug)?.marks
  const types = useMemo(() => [...new Set(all.map(b => b.logos?.type).filter(Boolean))].sort(), [all])
  const counts = useMemo(() => {
    const c = {}
    for (const b of all) { c[b.shelf_category] = (c[b.shelf_category] || 0) + 1; c[`${b.shelf_category}/${b.shelf_subcategory}`] = (c[`${b.shelf_category}/${b.shelf_subcategory}`] || 0) + 1 }
    return c
  }, [all])
  const filtered = useMemo(() => {
    const terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean)
    const rows = all.filter(b =>
      (!cat || b.shelf_category === cat) && (!sub || b.shelf_subcategory === sub) &&
      (!type || b.logos?.type === type) && (!license || b.logos?.license === license) &&
      (!status || b.reading_status === status) &&
      (!onList || (listFilter?.has(b.id) && (listFirst !== 'first' || listFilter.get(b.id).firstPick))) &&
      (!terms.length || terms.every(t => `${b.title} ${b.author || ''} ${b.logos?.series || ''} ${b.logos?.abbreviation || ''} ${b.shelf_author || ''} ${(b.subjects || []).join(' ')}`.toLowerCase().includes(t))))
    if (sort === 'shelf') return sortShelfOrder(rows)
    return sortLibrary(rows, sort, 'asc')
  }, [all, q, cat, sub, type, license, status, sort, onList, listFilter, listFirst])
  const hasFilters = q || cat || sub || type || status || license || onList
  const shown = filtered.slice(0, limit)
  const state = { libraryFrom: location.pathname + location.search }
  const category = shelfCategory(cat)

  // In shelf order, walk the shelves: a heading wherever the category or subcategory changes.
  let lastCat = null, lastSub = null
  const rows = []
  for (const b of shown) {
    if (sort === 'shelf') {
      if (b.shelf_category !== lastCat) { rows.push(<h2 key={`c-${b.shelf_category}`} className="logos-shelf-heading">{shelfCategory(b.shelf_category)?.code} · {shelfCategory(b.shelf_category)?.name || 'Not filed'}</h2>); lastCat = b.shelf_category; lastSub = null }
      if (b.shelf_subcategory !== lastSub) { rows.push(<h3 key={`s-${b.shelf_category}-${b.shelf_subcategory}`} className="logos-sub-heading">{shelfSubcategory(b.shelf_category, b.shelf_subcategory)?.name || 'Other'} <span>({counts[`${b.shelf_category}/${b.shelf_subcategory}`] || 0})</span></h3>); lastSub = b.shelf_subcategory }
    }
    rows.push(<article key={b.id} className="logos-row">
      <Link to={`/shelf/${b.id}`} state={state} className="logos-row-cover" tabIndex={-1} aria-hidden="true"><BookCover book={b} compact /></Link>
      <div className="logos-row-main">
        <h4><Link to={`/shelf/${b.id}`} state={state}>{b.title}</Link></h4>
        <p>{b.author || b.publisher || 'Unknown author'}</p>
        {marksFor(b.id).map(m => <Link key={m.list.id} to={`/shelf/lists/${m.list.slug}`} className="logos-list-badge" title={`On the ${m.list.name}${m.firstPick ? ' as a first pick' : ''}: ${m.sections.join(', ')}`}>{m.firstPick ? '★ ' : ''}{m.list.name}</Link>)}
        <p className="card-meta">{[b.logos?.type, b.logos?.series, b.pub_date, b.logos?.license === 'Temporary' && 'Temporary license'].filter(Boolean).join(' · ')}{sort !== 'shelf' && <> · {shelfCategory(b.shelf_category)?.code} / {shelfSubcategory(b.shelf_category, b.shelf_subcategory)?.code}</>}</p>
      </div>
      <div className="logos-row-actions">
        <label className="sr-only" htmlFor={`status-${b.id}`}>Reading status for {b.title}</label>
        <select id={`status-${b.id}`} className={`input logos-status status-${b.reading_status}`} value={b.reading_status || 'unread'} onChange={e => setStatus(b, e.target.value)}>{STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <Link className="btn btn-ghost" to={`/reading/${b.id}#reading-note`} aria-label={`Notes on ${b.title}`} title="Reading session and notes"><NotebookPen size={16} aria-hidden="true" /><span>Notes</span></Link>
        {logosOpenUrl(b) && <a className="btn btn-ghost" href={logosOpenUrl(b)} target="_blank" rel="noopener noreferrer" aria-label={`Open ${b.title} in Logos`} title="Open in Logos"><ExternalLink size={16} aria-hidden="true" /><span>Logos</span></a>}
      </div>
    </article>)
  }

  return <div className="page library-page heritage-library logos-library">
    <header className="library-banner logos-banner"><h1>Logos Library</h1><p>Your Logos Bible Software resources, filed in the same order as your shelves.</p></header>
    <div className="library-primary-actions"><Link to="/logos/import" className="btn btn-primary"><Upload size={16} aria-hidden="true" />Import Logos export</Link><Link to="/shelf" className="btn btn-secondary">Printed Library</Link><Link to="/reading-plans" className="btn btn-secondary">Reading plans</Link></div>
    {loadError && <p role="alert">{loadError} <button onClick={load}>Retry</button></p>}
    {saveError && <p role="alert">{saveError}</p>}
    {books === null ? (!loadError && <p role="status">Loading your Logos Library…</p>) : !all.length ? <section className="card"><h2>No Logos resources yet</h2><p>In Logos, open the Library, choose <strong>Export library</strong> (CSV), then import that file here.</p><Link to="/logos/import" className="btn btn-primary self-start">Import Logos export</Link></section> : <>
      <div className="library-viewbar"><nav aria-label="Logos Library sections">{[['All', ''], ['Reading', 'in-progress'], ['To Read', 'unread'], ['Finished', 'read']].map(([label, value]) => <button key={label} aria-pressed={status === value} onClick={() => update({ status: value })}>{label} ({value ? all.filter(b => b.reading_status === value).length : all.length})</button>)}</nav>
        <div className="library-view-options"><select aria-label="Sort resources" value={sort} onChange={e => update({ sort: e.target.value === 'shelf' ? '' : e.target.value })}><option value="shelf">Shelf order</option><option value="title">Title A–Z</option><option value="author">Author</option><option value="recent">Date added</option></select></div></div>
      <div className="logos-filters">
        <input className="input" type="search" aria-label="Search your Logos Library" placeholder="Search title, author, series, subject…" value={q} onChange={e => update({ q: e.target.value })} />
        <select className="input" aria-label="Category" value={cat} onChange={e => update({ cat: e.target.value, sub: '' })}><option value="">All categories</option>{LIBRARY_TAXONOMY.map(c => counts[c.key] ? <option key={c.key} value={c.key}>{c.code} · {c.name} ({counts[c.key]})</option> : null)}</select>
        {category && <select className="input" aria-label="Subcategory" value={sub} onChange={e => update({ sub: e.target.value })}><option value="">All subcategories</option>{category.subs.map(s => counts[`${cat}/${s.key}`] ? <option key={s.key} value={s.key}>{s.name} ({counts[`${cat}/${s.key}`]})</option> : null)}</select>}
        <select className="input" aria-label="Resource type" value={type} onChange={e => update({ type: e.target.value })}><option value="">All resource types</option>{types.map(t => <option key={t} value={t}>{t}</option>)}</select>
        {listMarks.map(({ list, marks }) => marks.size ? <select key={list.id} className="input" aria-label={list.name} value={listSlug === list.slug ? onList : ''} onChange={e => update({ list: e.target.value })}><option value="">{list.name}: any</option><option value={list.slug}>On the {list.name} ({marks.size})</option><option value={`${list.slug}:first`}>{list.name} first picks ({[...marks.values()].filter(m => m.firstPick).length})</option></select> : null)}
        <select className="input" aria-label="License" value={license} onChange={e => update({ license: e.target.value })}><option value="">Any license</option><option value="Permanent">Permanent</option><option value="Temporary">Temporary</option></select>
        {hasFilters && <button className="btn btn-ghost" onClick={() => update({ q: '', cat: '', sub: '', type: '', status: '', license: '', list: '' })}>Clear</button>}
      </div>
      {!cat && !q && <nav className="logos-shelves" aria-label="Browse by category">{LIBRARY_TAXONOMY.map(c => counts[c.key] ? <button key={c.key} type="button" onClick={() => update({ cat: c.key, sub: '' })}><strong>{c.code}</strong><span>{c.name}</span><small>{counts[c.key]}</small></button> : null)}</nav>}
      <p className="card-meta" role="status">{filtered.length} {filtered.length === 1 ? 'resource' : 'resources'}{hasFilters ? ' · Filters active' : ''}</p>
      {filtered.length ? <div className="logos-list">{rows}</div> : <section className="card"><h2>No matching resources</h2><button className="btn btn-secondary self-start" onClick={() => update({ q: '', cat: '', sub: '', type: '', status: '', license: '', list: '' })}>Clear filters</button></section>}
      {filtered.length > limit && <button className="btn btn-secondary mt-4" onClick={() => update({ limit: String(limit + PAGE) })}>Show more ({filtered.length - limit} remaining)</button>}
    </>}
  </div>
}
