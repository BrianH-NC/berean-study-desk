import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Headphones, Search, Star, Download } from 'lucide-react'
import { useAuth } from '../App'
import { listPodcasts, listTwoJourneysSeries, importTwoJourneysEpisode } from '../lib/podcasts'
import { episodeLabel, filterPodcasts, groupPodcasts, seriesSlugFromInput } from '../lib/podcastModel'
import { loadTopicData } from '../lib/topics'
import { topicCatalog } from '../lib/topicCatalog'
import './Sermons.css'

const shortDate = day => day ? new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : ''

// Pull every not-yet-imported episode of a Two Journeys series, one at a time.
function SeriesImporter({ userId, onImported }) {
  const [value, setValue] = useState('')
  const [state, setState] = useState({ running: false, message: '', error: '' })
  async function run(e) {
    e.preventDefault()
    const slug = seriesSlugFromInput(value)
    if (!slug) { setState({ running: false, message: '', error: 'Paste a Two Journeys podcast series link, such as https://twojourneys.org/podcasts/series/matthew-podcast/' }); return }
    setState({ running: true, message: 'Looking up the series…', error: '' })
    try {
      const { series, episodes } = await listTwoJourneysSeries(slug)
      const pending = episodes.filter(ep => !ep.imported)
      if (!pending.length) { setState({ running: false, message: `All ${episodes.length} episodes of ${series.name} are already in your library.`, error: '' }); return }
      const data = await loadTopicData(userId).catch(() => null)
      const names = data ? topicCatalog(data.personal, data.notes, data.books, data.checks, data.sermons || [], data.podcasts || []).map(t => t.name) : []
      let done = 0; const failed = []
      for (const ep of pending) {
        setState({ running: true, message: `Importing ${series.name}: ${done + 1} of ${pending.length} — ${ep.title}`, error: '' })
        try { await importTwoJourneysEpisode(ep.id, names) } catch { failed.push(ep.title) }
        done++
        onImported()
      }
      setState({ running: false, message: `Imported ${done - failed.length} of ${pending.length} episodes from ${series.name}.`, error: failed.length ? `These did not import: ${failed.join('; ')}. Run the import again to retry them.` : '' })
      setValue('')
    } catch (err) { setState({ running: false, message: '', error: err.message }) }
  }
  return <details className="sermons-filters podcast-importer"><summary className="btn btn-secondary"><Download size={16} aria-hidden="true" />Import a series</summary>
    <form className="card" onSubmit={run}>
      <label>Two Journeys series link<input className="input" value={value} disabled={state.running} onChange={e => setValue(e.target.value)} placeholder="https://twojourneys.org/podcasts/series/matthew-podcast/" /></label>
      <p className="card-meta">Imports each episode with its transcript, then writes a description, outline, and topics with the AI service. Episodes already in your library are skipped. Keep this page open while it runs.</p>
      <button className="btn btn-primary" disabled={state.running || !value.trim()}>{state.running ? 'Importing…' : 'Import episodes'}</button>
      {state.message && <p role="status">{state.message}</p>}
      {state.error && <p role="alert">{state.error}</p>}
    </form>
  </details>
}

export default function PodcastIndex() {
  const user = useAuth()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [filter, setFilter] = useState({})
  useEffect(() => { let active = true; listPodcasts(user.id).then(data => { if (active) { setRows(data); setError(''); setLoading(false) } }).catch(e => { if (active) { setError(e.message); setLoading(false) } }); return () => { active = false } }, [user.id, retry])
  const groups = useMemo(() => groupPodcasts(filterPodcasts(rows, filter)), [rows, filter])
  const tags = useMemo(() => [...new Set(rows.flatMap(p => p.tags || []))].sort(), [rows])
  const set = (k, v) => setFilter(f => ({ ...f, [k]: v }))

  return <div className="page sermons-page sermons-index podcasts-page">
    <header className="sermons-head"><div><h1>Podcasts</h1><p className="card-meta">Andy Davis and Wes Treadway, Two Journeys Bible Study Podcast</p></div><div className="sermon-actions"><Link className="btn btn-ghost" to="/sermons">Sermons</Link><SeriesImporter userId={user.id} onImported={() => setRetry(n => n + 1)} /></div></header>
    <div className="sermons-tools">
      <label className="sermons-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Search podcasts</span><input type="search" placeholder="Search title, passage, topic or series" value={filter.query || ''} onChange={e => set('query', e.target.value)} /></label>
      <label className="podcast-filter">Topic<select className="input" value={filter.tag || ''} onChange={e => set('tag', e.target.value)}><option value="">All</option>{tags.map(t => <option key={t} value={t}>{t}</option>)}</select></label>
      <label className="sermons-fav"><input type="checkbox" checked={!!filter.favorite} onChange={e => set('favorite', e.target.checked)} />Favorites only</label>
    </div>
    {error && <p role="alert">{error} <button className="btn btn-ghost" onClick={() => setRetry(n => n + 1)}>Retry</button></p>}
    {loading ? <p role="status">Loading podcasts…</p> : rows.length === 0 ? <section className="sermons-empty"><Headphones size={28} aria-hidden="true" /><h2>No podcasts yet</h2><p>Import a series from Two Journeys to bring in each episode with its transcript.</p></section>
      : groups.length === 0 ? <p>No episodes match. <button className="btn btn-ghost" onClick={() => setFilter({})}>Clear search and filters</button></p>
      : groups.map(g => <section className="sermon-series" key={g.series} aria-labelledby={`podcast-series-${g.series}`}>
        <div className="sermon-series-head"><h2 id={`podcast-series-${g.series}`}>{g.series}</h2><span>{g.items.length} {g.items.length === 1 ? 'episode' : 'episodes'}</span></div>
        <ul>{g.items.map(p => <li key={p.id}><Link to={`/podcasts/${p.id}`}>
          <span className="sermon-row-main"><strong>{p.title}{p.favorite && <Star size={13} aria-label="Favorite" />}</strong><small>{[episodeLabel(p), p.primary_text].filter(Boolean).join(' · ')}</small></span>
          <span className="sermon-row-side">{!p.outline && <span className="sermon-guide-chip">No transcript</span>}<small>{shortDate(p.published_on)}</small></span>
        </Link></li>)}</ul>
      </section>)}
  </div>
}
