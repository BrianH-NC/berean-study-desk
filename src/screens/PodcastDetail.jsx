import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../App'
import { getPodcast, updatePodcast, deletePodcast, importTwoJourneysEpisode } from '../lib/podcasts'
import { episodeLabel, podcastBibleUrl } from '../lib/podcastModel'
import { parseReference } from '../lib/bsb'
import { parsePrimaryText } from '../lib/primaryText'
import { findReferences } from '../lib/scriptureTagger'
import { uniqueSermonRefs } from '../lib/sermonModel'
import { safeNoteUrl } from '../lib/noteModel'
import { loadTopicData } from '../lib/topics'
import { topicCatalog } from '../lib/topicCatalog'
import ScriptureText from '../components/ScriptureText'
import { SermonOutlineView, SermonOutlineEditor } from '../components/SermonOutline'
import { cleanOutline } from '../lib/sermonOutline'
import './Sermons.css'

const TABS = ['Overview', 'Outline', 'Transcript', 'Scripture']
const longDate = day => day ? new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : '—'

function Transcript({ turns }) {
  const [query, setQuery] = useState('')
  const q = query.toLowerCase()
  const shown = (turns || []).filter(t => !q || t.text.toLowerCase().includes(q))
  if (!turns?.length) return <p>Two Journeys has not posted a transcript for this episode. The description and audio are still here.</p>
  return <><p className="sermon-link-help">Underlined Scripture references are clickable. Select one to preview the passage and open it in Bible Study.</p>
    <input className="input" type="search" aria-label="Search transcript" placeholder="Search transcript…" value={query} onChange={e => setQuery(e.target.value)} />
    <div className="sermon-transcript podcast-transcript">{shown.map((t, i) => <section key={i}>{t.speaker && <strong className="podcast-speaker">{t.speaker}</strong>}{t.text.split('\n\n').map((para, j) => <ScriptureText key={j} text={para} />)}</section>)}{!shown.length && <p>No matching transcript sections.</p>}</div></>
}

export default function PodcastDetail() {
  const { id } = useParams(), user = useAuth(), navigate = useNavigate()
  const [row, setRow] = useState(null), [error, setError] = useState(''), [busy, setBusy] = useState(false), [retry, setRetry] = useState(0)
  const [tab, setTab] = useState('Overview'), [editing, setEditing] = useState(null)
  useEffect(() => { let active = true; getPodcast(user.id, id).then(data => { if (active) { setRow(data); setError('') } }).catch(e => { if (active) setError(e.message) }); return () => { active = false } }, [id, user.id, retry])
  const primaryRef = useMemo(() => row?.primary_ref || (row?.primary_text ? parsePrimaryText(row.primary_text, parseReference) : null), [row])
  const refs = useMemo(() => row ? uniqueSermonRefs(findReferences(row.transcript_text || '')) : [], [row])
  async function action(fn) { if (busy) return; setBusy(true); setError(''); try { await fn() } catch (e) { setError(e.message) } finally { setBusy(false) } }
  const patch = async values => setRow(await updatePodcast(user.id, id, values))

  if (!row || row.id !== id) return <div className="page">{error ? <p role="alert">{error} <button onClick={() => setRetry(r => r + 1)}>Retry</button></p> : <p>Loading episode…</p>}<Link to="/podcasts">All Podcasts</Link></div>

  async function refill() {
    const data = await loadTopicData(user.id).catch(() => null)
    const names = data ? topicCatalog(data.personal, data.notes, data.books, data.checks, data.sermons || [], data.podcasts || []).map(t => t.name) : []
    await importTwoJourneysEpisode(row.source_id, names, { force: true })
    setRow(await getPodcast(user.id, id))
  }
  function saveEdits(e) {
    e.preventDefault()
    action(async () => {
      const primary = editing.primary_text.trim()
      const ref = primary ? parsePrimaryText(primary, parseReference) : null
      if (primary && !ref) throw new Error('Enter the passage as a Bible reference, for example Romans 8:28-30.')
      await patch({ description: editing.description.trim(), notes: editing.notes, primary_text: primary, primary_ref: ref, tags: [...new Set(editing.tags.split(',').map(t => t.trim()).filter(Boolean))], outline: cleanOutline(editing.outline) })
      setEditing(null)
    })
  }

  const details = [['Passage', row.primary_text || '—'], ['Series', row.series || '—'], ['Episode', episodeLabel(row) || '—'], ['Hosts', (row.hosts || []).join(' and ') || '—'], ['Published', longDate(row.published_on)]]
  return <div className="page sermons-page podcasts-page"><header><div><Link to="/podcasts">← All Podcasts</Link><h1>{row.title}</h1><p>{[row.series, episodeLabel(row), (row.hosts || []).join(' and ')].filter(Boolean).join(' · ')}</p></div>
    <div className="sermon-actions"><button className="btn btn-secondary" disabled={busy} onClick={() => action(() => patch({ favorite: !row.favorite }))}>{row.favorite ? '★ Favorite' : '☆ Favorite'}</button><button className="btn btn-secondary" disabled={busy} onClick={() => setEditing({ description: row.description || '', notes: row.notes || '', primary_text: row.primary_text || '', tags: (row.tags || []).join(', '), outline: row.outline })}>Edit</button><button className="btn" disabled={busy} onClick={() => { if (confirm('Remove this episode from your Podcasts library? You can import it again later.')) action(async () => { await deletePodcast(user.id, id); navigate('/podcasts') }) }}>Remove</button></div></header>
    {error && <p role="alert">{error}</p>}
    <div className="sermon-detail-layout"><aside className="card sermon-metadata"><div className="sermon-feature"><strong>{row.title}</strong><span>{row.series}</span></div>
      <dl>{details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {primaryRef && <Link className="btn btn-primary" to={podcastBibleUrl(primaryRef)}>Read the passage in Bible Study →</Link>}
      {safeNoteUrl(row.source_url) && <a className="btn btn-secondary" href={row.source_url} target="_blank" rel="noreferrer">Open on Two Journeys ↗</a>}
      {safeNoteUrl(row.study_questions_url) && <a className="btn" href={row.study_questions_url} target="_blank" rel="noreferrer">Study questions ↗</a>}
      <Link className="btn" to="/notebook/new" state={{ title: `Notes: ${row.title}`, tags: row.tags, note_type: 'resource', resource_title: `${row.title} (${row.series} ${episodeLabel(row)})`, resource_url: row.source_url, ref: row.primary_text }}>Create linked note</Link>
    </aside>
    <section className="card sermon-detail-main">
      {safeNoteUrl(row.audio_url) && <audio className="podcast-audio" controls preload="none" src={row.audio_url}><a href={row.audio_url}>Listen to the episode</a></audio>}
      {editing ? <form onSubmit={saveEdits}><h2>Edit episode</h2>
        <label>Passage<input className="input" value={editing.primary_text} onChange={e => setEditing(v => ({ ...v, primary_text: e.target.value }))} placeholder="e.g. Romans 8:28-30" /></label>
        <label>Description<textarea className="input" rows={4} value={editing.description} onChange={e => setEditing(v => ({ ...v, description: e.target.value }))} /></label>
        <label>Tags / Topics<input className="input" value={editing.tags} onChange={e => setEditing(v => ({ ...v, tags: e.target.value }))} placeholder="Separate tags with commas" /></label>
        <SermonOutlineEditor value={editing.outline} onChange={outline => setEditing(v => ({ ...v, outline }))} />
        <label>Personal notes<textarea className="input" rows={4} value={editing.notes} onChange={e => setEditing(v => ({ ...v, notes: e.target.value }))} /></label>
        <div className="sermon-actions"><button className="btn btn-primary" disabled={busy}>Save</button><button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button></div>
      </form> : <>
      <nav className="sermon-tabs">{TABS.map(t => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}{t === 'Scripture' ? ` (${refs.length})` : ''}</button>)}</nav>
      {tab === 'Overview' && <><h2>About This Episode</h2><p>{row.description || row.site_description || 'No description yet.'}</p>
        {row.description && row.site_description && <><h3>From Two Journeys</h3><p>{row.site_description}</p></>}
        <h3>Topics</h3><div className="sermon-chips">{(row.tags || []).map(t => <Link key={t} to={`/topics?tag=${encodeURIComponent(t)}`}>{t}</Link>)}{!row.tags?.length && <span className="card-meta">No topics yet.</span>}</div>
        {row.site_topics?.length > 0 && <p className="card-meta">Two Journeys files this under {row.site_topics.join(', ')}.</p>}
        <h3>Personal Notes</h3><p className="sermon-text">{row.notes || 'No personal notes yet.'}</p>
        {row.transcript_text && <div className="sermon-autofill"><button className="btn btn-secondary" disabled={busy} onClick={() => { if (confirm('Rewrite the description, outline, and topics from the transcript? This replaces the current description and outline and uses the AI service.')) action(refill) }}>{busy ? 'Working…' : 'Refill details from transcript'}</button><small>Uses the AI service.</small></div>}
      </>}
      {tab === 'Outline' && <><h2>Episode Outline</h2><p className="card-meta">How the discussion moves through the passage, drawn from the transcript. Edit to correct or add.</p><SermonOutlineView outline={row.outline} empty={row.transcript_text ? 'No outline yet. Use Refill details on the Overview tab, or add one from Edit.' : 'No transcript, so there is no outline yet. Add one from Edit.'} /></>}
      {tab === 'Transcript' && <Transcript turns={row.transcript_turns} />}
      {tab === 'Scripture' && <><h2>Scripture References</h2><p>References mentioned in the conversation.</p><div className="sermon-refs">{refs.length ? refs.map(r => <div key={r.raw}><ScriptureText text={r.raw} /><Link to={podcastBibleUrl(r)}>Open in Bible Study →</Link></div>) : <p>No references detected.</p>}</div></>}
      </>}
    </section></div></div>
}
