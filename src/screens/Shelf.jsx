import ResponsiveDetails from '../components/ResponsiveDetails'
import AccountLink from '../components/AccountLink'
import {preferencesFor} from '../lib/preferences'
import LibrarySummary from '../components/LibrarySummary'
import LibraryBookEditor from '../components/LibraryBookEditor'
import UnlabeledNotice from '../components/UnlabeledNotice'
import './Library.css'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../App'
import { supabase } from '../lib/supabase'
import { removeBookWithFiles } from '../lib/bookFiles'
import { loadLists } from '../lib/readingListsData'
import FindMissingCovers from '../components/FindMissingCovers'
import { primaryCategory, readingStatus, sortLibrary } from '../lib/libraryPresentation'
import LibraryCollection from '../components/LibraryCollection'
import { SHELF_TAXONOMY, hasShelfLabel, needsShelfLabel, shelfCategory, shelfLabelText } from '../lib/shelfLabels'
import { Printer, ShieldCheck, Tag } from 'lucide-react'
import BulkDoctrineCheck from '../components/BulkDoctrineCheck'
import { effectiveVerdict } from '../lib/verdictRules'
import { loadVerdictRules } from '../lib/verdictData'

const VIEWS = ['shelf', 'grid', 'list']
export default function Shelf() {
  const user = useAuth()
  const prefs = preferencesFor(user)
  const location = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [editing, setEditing] = useState(null)
  const [goal, setGoal] = useState(null)
  const [wishlistCount, setWishlistCount] = useState(null)
  const [readingLists, setReadingLists] = useState([])
  const [extrasError, setExtrasError] = useState('')
  const [books, setBooks] = useState(null)
  const [checksByIsbn, setChecksByIsbn] = useState({})
  const [loadError, setLoadError] = useState('')
  const [assessmentError, setAssessmentError] = useState(false)
  const query = params.get('q') || ''
  const author = params.get('author') || ''
  const publisher = params.get('publisher') || ''
  const tag = params.get('tag') || ''
  const subject = params.get('subject') || ''
  const [showAllSubjects, setShowAllSubjects] = useState(false)
  const collection = params.get('collection') || ''
  const added = params.get('added') || ''
  const progressFilter = params.get('progress') || ''
  const browse = params.get('browse') || ''
  const category = params.get('category') || ''
  const status = params.get('status') || ''
  const tradition = params.get('tradition') || ''
  const verdict = params.get('verdict') || ''
  const shelfCat = params.get('shelfcat') || ''
  const shelfSub = params.get('shelfsub') || ''
  const labelFilter = ['labeled','unlabeled'].includes(params.get('label')) ? params.get('label') : ''
  const [selecting, setSelecting] = useState(false)
  const [rules, setRules] = useState([])
  const [bulkCheck, setBulkCheck] = useState(false)
  const [selected, setSelected] = useState(() => new Set())
  const view = VIEWS.includes(params.get('view')) ? params.get('view') : prefs.libraryView
  const sort = ['title','author','category','shelf','recent'].includes(params.get('sort')) ? params.get('sort') : prefs.librarySort
  const direction = ['asc','desc'].includes(params.get('direction')) ? params.get('direction') : prefs.libraryDirection
  const limit = Math.max(24, Math.min(10000, Number(params.get('limit')) || 24))

  function update(values) {
    const next = new URLSearchParams(params)
    for (const [key,value] of Object.entries(values)) { if (value) next.set(key,value); else next.delete(key) }
    if (!Object.hasOwn(values, 'limit')) next.delete('limit')
    setParams(next, {replace:true})
  }
  function setView(value) {
    update({view:value})
  }
  const loadBooks = useCallback(async () => {
    setLoadError('')
    try {
      const [bookResult, checkResult] = await Promise.all([
        supabase.from('books').select('*,book_files(id)').eq('user_id',user.id).eq('format','print').order('title'),
        supabase.from('theology_checks').select('id, isbn, verdict, created_at, assessment_provisional:assessment_details->>provisional').eq('kind','book').not('isbn','is',null).order('created_at',{ascending:false}),
      ])
      if (bookResult.error) throw bookResult.error
      setBooks(bookResult.data || [])
      setAssessmentError(!!checkResult.error)
      const map = {}
      for (const check of checkResult.data || []) { if (check.isbn && !map[check.isbn]) map[check.isbn] = check }
      if (!checkResult.error) setChecksByIsbn(map)
    } catch { setLoadError('Your Library could not be loaded. Please try again.') }
  },[user.id])
  useEffect(() => { void loadBooks() },[loadBooks])
  useEffect(() => { let active = true; loadVerdictRules(user.id).then(r => { if (active) setRules(r) }).catch(() => {}); return () => { active = false } },[user.id])
  // One button per curated reading list (e.g. the Akin Library); none if they can't load.
  useEffect(() => { let active = true; loadLists().then((rows) => { if (active) setReadingLists(rows) }).catch(() => {}); return () => { active = false } }, [])
  useEffect(() => {
    Promise.all([supabase.from('wishlist').select('id',{count:'exact',head:true}).eq('user_id',user.id),supabase.from('library_goals').select('target').eq('user_id',user.id).eq('year',new Date().getFullYear()).maybeSingle()]).then(([wish,g])=>{if(wish.error||g.error) {setExtrasError('Some summary information could not be loaded.');return} setWishlistCount(wish.count);setGoal(g.data?.target||null)})
  },[user.id])
  async function saveBook(values) {
    const {error}=await supabase.from('books').update(values).eq('user_id',user.id).eq('id',editing.id)
    if(error) throw error
    setBooks(current=>current.map(b=>b.id===editing.id?{...b,...values}:b))
  }
  async function removeBook(book) {
    if(!window.confirm(`Remove “${book.title}” from your Library, including uploaded files and their bookmarks? The shared Doctrine Check will remain.`)) return
    try { await removeBookWithFiles(book.id,user.id) }
    catch(error) {window.alert('Could not remove book: '+error.message);return}
    setBooks(current=>current.filter(b=>b.id!==book.id))
  }
  async function saveGoal(target) {
    const {error}=await supabase.from('library_goals').upsert({user_id:user.id,year:new Date().getFullYear(),target})
    if(error) throw error
    setGoal(target)
  }


  async function saveCover(book, cover) {
    const { error } = await supabase.from('books').update({cover_url:cover}).eq('user_id',user.id).eq('id',book.id).or('cover_url.is.null,cover_url.eq.')
    if (error) throw error
  }

  function handleExport() {
    const blob = new Blob([JSON.stringify(books.map(({ book_files: _files, ...b }) => b), null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'berean-study-desk-shelf.json'
    a.click()
    URL.revokeObjectURL(url)
  }


  const categories = useMemo(() => [...new Set((books || []).map(primaryCategory))].sort(),[books])
  const traditions = useMemo(() => [...new Set((books || []).map(book => book.tradition).filter(Boolean))].sort(),[books])
  const subjectCounts = useMemo(() => { const counts = {}; for (const b of books || []) for (const s of b.subjects || []) counts[s] = (counts[s] || 0) + 1; return Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])) },[books])
  const verdicts = useMemo(() => [...new Set([...Object.values(checksByIsbn).map(check => check.verdict), ...rules.map(r => r.verdict)].filter(Boolean))].sort(),[checksByIsbn,rules])
  const filtered = useMemo(() => sortLibrary((books || []).filter(book =>
    (!query.trim() || `${book.title} ${book.author} ${book.isbn || ''} ${(book.tags || []).join(' ')} ${(book.subjects || []).join(' ')} ${(book.collections || []).join(' ')} ${shelfLabelText(book)}`.toLowerCase().includes(query.trim().toLowerCase())) &&
    (!category || category.split('|').includes(primaryCategory(book))) &&
    (!author || book.author===author) && (!publisher || book.publisher===publisher) &&
    (!tag || book.tags?.includes(tag)) && (!subject || book.subjects?.includes(subject)) && (!collection || book.collections?.includes(collection)) &&
    (!added || (Date.now()-Date.parse(book.created_at))<=Number(added)*86400000) &&
    (!progressFilter || (progressFilter==='recorded' ? book.current_page>0 : !book.current_page)) &&
    (!status || status.split('|').includes(readingStatus(book))) &&
    (!tradition || book.tradition === tradition) &&
    (!labelFilter || (labelFilter==='labeled' ? hasShelfLabel(book) : needsShelfLabel(book))) &&
    (!shelfCat || book.shelf_category === shelfCat) && (!shelfSub || book.shelf_subcategory === shelfSub) &&
    (!verdict || assessmentError || (verdict === 'not-assessed' ? !effectiveVerdict(book,rules,checksByIsbn[book.isbn]).verdict : effectiveVerdict(book,rules,checksByIsbn[book.isbn]).verdict === verdict))
  ),sort,direction),[books,rules,query,category,status,tradition,verdict,labelFilter,shelfCat,shelfSub,checksByIsbn,sort,direction,assessmentError,author,publisher,tag,subject,collection,added,progressFilter])
  const hasFilters = query || category || status || tradition || verdict || labelFilter || shelfCat || shelfSub || author || publisher || tag || subject || collection || added || progressFilter
  function clearFilters() { update({q:'',category:'',status:'',tradition:'',verdict:'',label:'',shelfcat:'',shelfsub:'',author:'',publisher:'',tag:'',subject:'',collection:'',added:'',progress:''}) }
  function printLabels(ids, scope) { navigate('/shelf/labels', { state: { ids, scope, from: location.pathname + location.search } }) }
  function toggleSort(key) { update({sort:key,direction:sort === key && direction === 'asc' ? 'desc' : 'asc'}) }

  const all=books || []
  const options=key=>[...new Set(all.flatMap(b=>Array.isArray(b[key])?b[key]:b[key]?[b[key]]:[]))].sort()
  function toggle(key,value) { const values=new Set((params.get(key)||'').split('|').filter(Boolean)); if(values.has(value))values.delete(value);else values.add(value);update({[key]:[...values].join('|')}) }
  const dropdown=(label,key,values,value)=><details><summary>{label}</summary><select className="input" aria-label={label} value={value} onChange={e=>update({[key]:e.target.value})}><option value="">All</option>{values.map(v=><option key={v} value={v}>{v}</option>)}</select></details>
  const selectedGroup=(key,value)=>update({[key]:value,browse:''})
  return <div className="page library-page heritage-library">
    <div className="library-search-top"><input className="input" type="search" aria-label="Search your library" placeholder="Search your library (title, author, topic, tag, or ISBN)…" value={query} onChange={e=>update({q:e.target.value})}/><AccountLink user={user}/></div>
    <div className="library-workspace"><div className="library-workspace-main">
    <header className="library-heading"><h1>Library</h1></header>
    <div className="library-primary-actions"><Link to="/shelf/add" className="btn btn-primary">+ Add books</Link><Link to="/logos" className="btn btn-secondary">Logos Library</Link>{readingLists.map((l) => <Link key={l.id} to={`/shelf/lists/${l.slug}`} className="btn btn-secondary">{l.name}</Link>)}<details className="collection-actions"><summary>Library actions</summary><div><Link to="/shelf/import" className="btn btn-secondary">Import CLZ</Link><Link to="/shelf/labels" className="btn btn-secondary">Print shelf labels</Link><Link to="/shelf/labels/review" className="btn btn-secondary">Label review</Link><Link to="/shelf/doctrine-rules" className="btn btn-secondary">Author rules</Link><FindMissingCovers books={books} saveCover={saveCover} onComplete={loadBooks}/><button className="btn btn-ghost" onClick={handleExport} disabled={!books?.length}>Export</button></div></details></div>
    {books&&<UnlabeledNotice count={all.filter(needsShelfLabel).length} showLink={labelFilter==='unlabeled'?null:'/shelf?label=unlabeled'}/>}
    <div className="library-viewbar"><nav aria-label="Library sections">{[['All','',all.length],['Reading','Reading',all.filter(b=>b.reading_status==='in-progress').length],['Finished','Completed',all.filter(b=>b.reading_status==='read').length]].map(([label,value,count])=><button key={label} aria-pressed={!browse&&status===value} onClick={()=>update({status:value,browse:''})}>{label} ({books ? count : "—"})</button>)}<Link to="/shelf/wishlist">Want to read {wishlistCount!==null?`(${wishlistCount})`:''}</Link>{['Tags','Subjects','Authors','Collections'].map(label=><button key={label} aria-pressed={browse===label} onClick={()=>update({browse:browse===label?'':label})}>{label}</button>)}</nav><div className="library-view-options"><select aria-label="Library view" value={view} onChange={e=>setView(e.target.value)}>{VIEWS.map(v=><option key={v} value={v}>{v[0].toUpperCase()+v.slice(1)}</option>)}</select><select aria-label="Sort books" value={sort} onChange={e=>update({sort:e.target.value})}><option value="title">Title A–Z</option><option value="author">Author</option><option value="category">Category</option><option value="shelf">Shelf order</option><option value="recent">Date added</option></select><button aria-label="Reverse sort order" onClick={()=>update({direction:direction==='asc'?'desc':'asc'})}>{direction==='asc'?'↑':'↓'}</button></div></div>
    <div className="library-content-layout"><aside className="library-facet-panel"><ResponsiveDetails query="(min-width: 100000px)"><summary>Filters{hasFilters?' · on':''}</summary><button className="btn btn-ghost" onClick={clearFilters} disabled={!hasFilters}>Clear all</button><h3>Category</h3>{categories.map(value=><label className="library-checkbox" key={value}><input type="checkbox" checked={category.split('|').includes(value)} onChange={()=>toggle('category',value)}/>{value==='Not Started'?'To Read':value} ({all.filter(b=>primaryCategory(b)===value).length})</label>)}<details open={Boolean(labelFilter||shelfCat)}><summary>Shelf label</summary><select className="input" aria-label="Shelf label status" value={labelFilter} onChange={e=>update({label:e.target.value})}><option value="">Any</option><option value="labeled">Labeled ({all.filter(hasShelfLabel).length})</option><option value="unlabeled">Unlabeled ({all.filter(needsShelfLabel).length})</option></select><select className="input mt-2" aria-label="Shelf category" value={shelfCat} onChange={e=>update({shelfcat:e.target.value,shelfsub:''})}><option value="">All categories</option>{SHELF_TAXONOMY.map(c=>{const n=all.filter(b=>b.shelf_category===c.key).length;return n?<option key={c.key} value={c.key}>{c.code} · {c.name} ({n})</option>:null})}</select>{shelfCat&&<select className="input mt-2" aria-label="Shelf subcategory" value={shelfSub} onChange={e=>update({shelfsub:e.target.value})}><option value="">All subcategories</option>{shelfCategory(shelfCat)?.subs.map(x=>{const n=all.filter(b=>b.shelf_category===shelfCat&&b.shelf_subcategory===x.key).length;return n?<option key={x.key} value={x.key}>{x.code} ({n})</option>:null})}</select>}</details>{dropdown('Author','author',options('author'),author)}{dropdown('Publisher','publisher',options('publisher'),publisher)}{dropdown('Tags','tag',options('tags'),tag)}{dropdown('Subject','subject',options('subjects'),subject)}{dropdown('Collection','collection',options('collections'),collection)}{dropdown('Tradition','tradition',traditions,tradition)}<details open={Boolean(verdict)}><summary>Doctrine verdict</summary><select className="input" aria-label="Doctrine verdict" value={verdict} onChange={e=>update({verdict:e.target.value})}><option value="">All</option><option value="not-assessed">Not assessed ({all.filter(b=>!effectiveVerdict(b,rules,checksByIsbn[b.isbn]).verdict).length})</option>{verdicts.map(v=><option key={v} value={v}>{v}</option>)}</select></details><details><summary>Reading Progress</summary><select className="input" aria-label="Reading progress filter" value={progressFilter} onChange={e=>update({progress:e.target.value})}><option value="">All</option><option value="recorded">Page progress recorded</option><option value="none">No page progress recorded</option></select></details><details><summary>Date Added</summary><select className="input" aria-label="Date added filter" value={added} onChange={e=>update({added:e.target.value})}><option value="">Any time</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last year</option></select></details></ResponsiveDetails></aside>
    <main className="library-results">
    {browse==='Subjects' && <section className="card library-groups"><h2>Subjects</h2><p>Select a subject to filter your books. Most common first.</p><div className="flex gap-2 flex-wrap">{(showAllSubjects?subjectCounts:subjectCounts.slice(0,60)).map(([value,count])=><button className="btn btn-secondary" key={value} onClick={()=>selectedGroup('subject',value)}>{value} ({count})</button>)}</div>{subjectCounts.length>60&&<button className="btn btn-ghost mt-2" onClick={()=>setShowAllSubjects(v=>!v)}>{showAllSubjects?'Show fewer':`Show all ${subjectCounts.length} subjects`}</button>}{!subjectCounts.length&&<p>No subjects yet — import a CLZ export or add subjects to a book.</p>}</section>}
    {browse && browse!=='Subjects' && <section className="card library-groups"><h2>{browse}</h2><p>Select a {browse==='Authors'?'name':browse==='Tags'?'tag':'collection'} to filter your books.</p><div className="flex gap-2 flex-wrap">{options(browse==='Authors'?'author':browse==='Tags'?'tags':'collections').map(value=><button className="btn btn-secondary" key={value} onClick={()=>selectedGroup(browse==='Authors'?'author':browse==='Tags'?'tag':'collection',value)}>{value}</button>)}</div>{browse==='Collections'&&<p>Use “Update reading / organize” on a book to create or assign collections.</p>}</section>}
    {loadError&&<p role="alert">{loadError} <button onClick={loadBooks}>Retry</button></p>}{assessmentError&&<p role="alert">Assessment information is unavailable. <button onClick={loadBooks}>Retry</button></p>}
    {books===null?<p role="status">Loading your Library…</p>:<><div className="library-label-bar"><p className="card-meta" role="status">{filtered.length} books{hasFilters?' · Filters active':''}</p><div className="flex gap-2 flex-wrap items-center">{selecting?<><span className="card-meta">{selected.size} selected</span><button type="button" className="btn btn-ghost" onClick={()=>setSelected(new Set(filtered.map(b=>b.id)))}>Select all {filtered.length}</button><button type="button" className="btn btn-ghost" disabled={!selected.size} onClick={()=>setSelected(new Set())}>Clear</button><button type="button" className="btn btn-primary" disabled={!selected.size} onClick={()=>printLabels([...selected],'selected')}><Printer size={16} aria-hidden="true"/>Print selected</button><button type="button" className="btn btn-secondary" disabled={!selected.size||assessmentError} onClick={()=>setBulkCheck(true)}><ShieldCheck size={16} aria-hidden="true"/>Doctrine Check selected</button><button type="button" className="btn btn-secondary" onClick={()=>{setSelecting(false);setSelected(new Set())}}>Done</button></>:<><button type="button" className="btn btn-ghost" onClick={()=>setSelecting(true)}><Tag size={16} aria-hidden="true"/>Select books</button><button type="button" className="btn btn-secondary" disabled={!filtered.length} onClick={()=>printLabels(filtered.map(b=>b.id),'filtered')}><Printer size={16} aria-hidden="true"/>Print labels for these {filtered.length}</button></>}</div></div>{!filtered.length?<section className="card"><h2>{all.length?'No matching books':'Your Library starts here'}</h2>{all.length?<button className="btn btn-secondary" onClick={clearFilters}>Clear filters</button>:<Link to="/shelf/add">Add your first book →</Link>}</section>:<LibraryCollection books={filtered.slice(0,limit)} rules={rules} assessments={checksByIsbn} assessmentsUnavailable={assessmentError} view={view} sort={sort} direction={direction} onSort={toggleSort} onEdit={(book,section)=>setEditing({...book,editorSection:section})} onRemove={removeBook} libraryFrom={location.pathname+location.search} selecting={selecting} selected={selected} onToggleSelect={id=>setSelected(cur=>{const next=new Set(cur);if(next.has(id))next.delete(id);else next.add(id);return next})}/>} {filtered.length>limit&&<button className="btn btn-secondary mt-4" onClick={()=>update({limit:String(limit+24)})}>Load more ({filtered.length-limit} remaining)</button>}</>}
    </main></div></div>{extrasError&&<p role="alert">{extrasError}</p>}<details className="library-summary-disclosure"><summary>Library summary and reading goal</summary><LibrarySummary loading={!books} books={all} wishlistCount={wishlistCount} goal={goal} onGoal={saveGoal} select={value=>update(value==='recent'?{sort:'recent',direction:'asc',status:'',browse:''}:{status:value,browse:''})}/></details></div>
    {bulkCheck&&<BulkDoctrineCheck books={(books||[]).filter(b=>selected.has(b.id))} rules={rules} checks={checksByIsbn} onDone={loadBooks} onClose={()=>setBulkCheck(false)}/>}
    {editing&&<LibraryBookEditor book={editing} onSave={saveBook} onClose={()=>setEditing(null)}/>}
  </div>
}
