import './Library.css'
import './Logos.css'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../App'
import { supabase } from '../lib/supabase'
import { LIBRARY_TAXONOMY } from '../lib/shelfLabels'
import { TOOL_CATEGORY, classifyLogosResource, logosBookRow, logosMetadata, parseLogosExport } from '../lib/logosLibrary'

const CHUNK = 200

async function existingResources(userId) {
  const map = new Map()
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('books').select('id,logos_resource_id').eq('user_id', userId).eq('format', 'logos').order('id').range(from, from + 999)
    if (error) throw error
    for (const row of data) map.set(row.logos_resource_id, row.id)
    if (data.length < 1000) return map
  }
}

export default function LogosImport() {
  const user = useAuth()
  const [fileName, setFileName] = useState('')
  const [parsed, setParsed] = useState(null)
  const [existing, setExisting] = useState(null)
  const [error, setError] = useState('')
  const [includeTools, setIncludeTools] = useState(false)
  const [includeTemporary, setIncludeTemporary] = useState(true)
  const [progress, setProgress] = useState(null)
  const [result, setResult] = useState(null)

  async function choose(file) {
    setError(''); setResult(null); setParsed(null); setExisting(null)
    if (!file) return
    if (file.size > 20 * 1024 * 1024) { setError('That file is larger than 20 MB. Choose the CSV that Logos exported.'); return }
    setFileName(file.name)
    const { resources, error: e } = parseLogosExport(await file.text())
    if (e) { setError(e); return }
    setParsed(resources.map(r => ({ r, place: classifyLogosResource(r) })))
    try { setExisting(await existingResources(user.id)) } catch (err) { setError(`Your current Logos Library could not be checked: ${err.message}`) }
  }

  const selected = useMemo(() => (parsed || []).filter(({ r, place }) => (includeTools || place.category !== TOOL_CATEGORY) && (includeTemporary || r.License !== 'Temporary')), [parsed, includeTools, includeTemporary])
  const toolCount = (parsed || []).filter(p => p.place.category === TOOL_CATEGORY).length
  const temporaryCount = (parsed || []).filter(p => p.r.License === 'Temporary').length
  const fresh = existing ? selected.filter(({ r }) => !existing.has(r['Resource ID'])) : []
  const known = existing ? selected.filter(({ r }) => existing.has(r['Resource ID'])) : []
  const missing = existing && parsed ? [...existing.keys()].filter(id => !parsed.some(p => p.r['Resource ID'] === id)).length : 0
  const breakdown = useMemo(() => LIBRARY_TAXONOMY.map(c => [c, selected.filter(p => p.place.category === c.key).length]).filter(([, n]) => n), [selected])

  async function run() {
    setError(''); setResult(null)
    const total = fresh.length + known.length
    let done = 0
    setProgress({ done, total })
    try {
      // New resources: full rows with their category and filing name.
      for (let i = 0; i < fresh.length; i += CHUNK) {
        const rows = fresh.slice(i, i + CHUNK).map(({ r }) => logosBookRow(r, user.id))
        const { error: e } = await supabase.from('books').upsert(rows, { onConflict: 'user_id,logos_resource_id', ignoreDuplicates: true })
        if (e) throw e
        done += rows.length; setProgress({ done, total })
      }
      // Resources already here: refresh catalog details only. Reading status,
      // notes and any category you changed stay as they are.
      for (let i = 0; i < known.length; i += CHUNK) {
        const rows = known.slice(i, i + CHUNK).map(({ r }) => ({ user_id: user.id, format: 'logos', logos_resource_id: r['Resource ID'], ...logosMetadata(r) }))
        const { error: e } = await supabase.from('books').upsert(rows, { onConflict: 'user_id,logos_resource_id' })
        if (e) throw e
        done += rows.length; setProgress({ done, total })
      }
      setResult({ added: fresh.length, refreshed: known.length })
      setExisting(await existingResources(user.id))
    } catch (e) {
      setError(`The import stopped after ${done} of ${total}: ${e.message}. Resources already saved are kept; run the import again to finish.`)
    } finally { setProgress(null) }
  }

  return <div className="page library-page heritage-library logos-library">
    <nav aria-label="Breadcrumb" className="font-ui text-sm mb-4"><Link to="/logos" className="underline">Logos Library</Link><span aria-hidden="true"> / </span><span>Import</span></nav>
    <header className="library-banner logos-banner"><h1>Import from Logos</h1><p>Each resource is filed into your shelf categories automatically. You can change any of them later.</p></header>
    <section className="card logos-import">
      <h2>1. Export your Logos library</h2>
      <p>In Logos, open <strong>Library</strong>, click the menu (⋮) and choose <strong>Export library</strong>. Save the CSV file.</p>
      <h2>2. Choose the file</h2>
      <label className="btn btn-secondary self-start">Choose CSV file<input type="file" accept=".csv,text/csv" className="sr-only" onChange={e => choose(e.target.files?.[0])} disabled={!!progress} /></label>
      {fileName && <p className="card-meta">{fileName}</p>}
      {error && <p role="alert">{error}</p>}
      {parsed && <>
        <h2>3. Review</h2>
        <p>{parsed.length.toLocaleString()} resources in the file.{existing && <> {fresh.length.toLocaleString()} new, {known.length.toLocaleString()} already in your Logos Library{missing ? <>, {missing.toLocaleString()} in your Logos Library but not in this file (they stay)</> : null}.</>}</p>
        <label className="library-checkbox"><input type="checkbox" checked={includeTools} onChange={e => setIncludeTools(e.target.checked)} />Include Logos courses, media and tools ({toolCount}) — interactives, datasets, manuals and video collections</label>
        <label className="library-checkbox"><input type="checkbox" checked={includeTemporary} onChange={e => setIncludeTemporary(e.target.checked)} />Include temporary-license resources ({temporaryCount}) — from a subscription you may not keep</label>
        <details><summary>Where they will be filed ({selected.length.toLocaleString()})</summary><ul className="logos-breakdown">{breakdown.map(([c, n]) => <li key={c.key}><strong>{c.code}</strong> {c.name}<span>{n}</span></li>)}</ul></details>
        <button className="btn btn-primary self-start" disabled={!existing || !!progress || !selected.length} onClick={run}>{progress ? `Importing… ${progress.done} of ${progress.total}` : `Import ${selected.length.toLocaleString()} resources`}</button>
        {progress && <progress value={progress.done} max={progress.total} aria-label="Import progress" />}
      </>}
      {result && <p role="status">Done: {result.added.toLocaleString()} added, {result.refreshed.toLocaleString()} refreshed. <Link to="/logos">Open your Logos Library →</Link></p>}
    </section>
  </div>
}
