// Data access for the Studies section: series, studies, written answers, the two PDF editions in
// private storage, importing a study from its PDFs, and the study-generate Edge Function.
import { supabase } from './supabase'
import { authHeaders } from './functionAuth'
import { parseStudyPages } from './studyImport'
import { editionFilename } from './studyModel'

const FUNCTIONS_BASE = import.meta.env.VITE_SUPABASE_URL + '/functions/v1'
const bucket = () => supabase.storage.from('study-files')
function checked({ data, error }) { if (error) throw error; return data }

const SERIES_FIELDS = ['family', 'title', 'category', 'template', 'description', 'standards', 'position']
const STUDY_FIELDS = ['series_id', 'number', 'title', 'subtitle', 'category', 'themes', 'passages', 'topic', 'source', 'status', 'content']
const pick = (values, fields) => Object.fromEntries(Object.entries(values).filter(([k]) => fields.includes(k)))

export async function listSeries(userId) {
  return checked(await supabase.from('study_series').select('*').eq('user_id', userId).order('position'))
}

// The index needs everything but each study's full text.
export async function listStudies(userId) {
  return checked(await supabase.from('studies').select('id,series_id,number,title,subtitle,category,themes,passages,source,status,created_at,updated_at,cover:content->cover,study_files(id,edition,filename,bytes,origin)').eq('user_id', userId))
}

export async function getStudy(userId, id) {
  return checked(await supabase.from('studies').select('*, study_files(*)').eq('id', id).eq('user_id', userId).maybeSingle())
}

export async function saveSeries(userId, row, values) {
  const fields = { ...pick(values, SERIES_FIELDS), updated_at: new Date().toISOString() }
  return checked(await (row ? supabase.from('study_series').update(fields).eq('id', row.id).eq('user_id', userId) : supabase.from('study_series').insert({ ...fields, user_id: userId })).select().single())
}

export async function deleteSeries(userId, row) {
  checked(await supabase.from('study_series').delete().eq('id', row.id).eq('user_id', userId))
}

// Edits keep their place: a stale updated_at means another device saved first.
export async function saveStudy(userId, row, values) {
  const fields = { ...pick(values, STUDY_FIELDS), updated_at: new Date().toISOString() }
  if (!row) return checked(await supabase.from('studies').insert({ ...fields, user_id: userId }).select().single())
  const data = checked(await supabase.from('studies').update(fields).eq('id', row.id).eq('user_id', userId).eq('updated_at', row.updated_at).select().maybeSingle())
  if (!data) throw new Error('This study changed on another device. Reload before saving again.')
  return data
}

export async function deleteStudy(userId, study) {
  const files = checked(await supabase.from('study_files').select('*').eq('study_id', study.id).eq('user_id', userId))
  for (const f of files) await removeStudyFile(f)
  checked(await supabase.from('studies').delete().eq('id', study.id).eq('user_id', userId))
}

export async function saveResponse(studyId, key, value) {
  checked(await supabase.rpc('study_set_response', { p_study: studyId, p_key: key, p_value: value || '' }))
}

async function assertPdf(file) {
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer())
  if (String.fromCharCode(...head) !== '%PDF-') throw new Error(`${file.name || 'This file'} is not a PDF.`)
  if (file.size > 52428800) throw new Error(`${file.name || 'This PDF'} is over 50 MB.`)
}

// Replaces the study's file for that edition (the old one is removed after the new one is saved).
export async function uploadStudyFile(userId, studyId, edition, file, { origin = 'uploaded', filename } = {}) {
  await assertPdf(file)
  const id = crypto.randomUUID(), path = `${userId}/${id}.pdf`
  checked(await bucket().upload(path, file, { contentType: 'application/pdf', upsert: false }))
  let row
  try {
    row = checked(await supabase.from('study_files').insert({ id, study_id: studyId, user_id: userId, edition, path, filename: (filename || file.name || 'study.pdf').slice(0, 500), bytes: file.size, origin }).select().single())
  } catch (error) { await bucket().remove([path]); throw error }
  const old = checked(await supabase.from('study_files').select('*').eq('study_id', studyId).eq('edition', edition).neq('id', id))
  for (const f of old) await removeStudyFile(f).catch(() => {})
  return row
}

export async function removeStudyFile(file) {
  checked(await bucket().remove([file.path]))
  checked(await supabase.from('study_files').delete().eq('id', file.id))
}

export async function downloadStudyFile(file) {
  return checked(await bucket().download(file.path))
}

export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob), a = document.createElement('a')
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

export async function openStudyFile(file) {
  const blob = await downloadStudyFile(file)
  const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }))
  const win = window.open(url, '_blank', 'noopener')
  if (!win) saveBlob(blob, file.filename)
  setTimeout(() => URL.revokeObjectURL(url), 120000)
}

// Finds or makes the series a parsed study names.
export async function seriesFor(userId, seriesList, meta) {
  if (!meta.series) return null
  const found = seriesList.find(s => s.title.toLowerCase() === meta.series.toLowerCase())
  if (found) return found
  const row = await saveSeries(userId, null, { family: meta.family || meta.series, title: meta.series, category: meta.category, template: meta.template, position: seriesList.length })
  seriesList.push(row)
  return row
}

// Imports one study from its Reading Edition (read into the app) and, if given, its Booklet Edition.
// An existing study with the same title in the same series is updated in place, not duplicated.
export async function importStudyFromPdfs(userId, { reading, booklet }, { seriesList, existing = [], onProgress = () => {}, signal } = {}) {
  if (!reading) throw new Error('Choose the Reading Edition PDF; the booklet edition is imposed and can’t be read in order.')
  await assertPdf(reading); if (booklet) await assertPdf(booklet)
  const { readStudyPdfPages } = await import('./studyPdfText')
  const pages = await readStudyPdfPages(reading, { onProgress, signal })
  if (pages[0] && pages[0].width > pages[0].height) throw new Error(`${reading.name} looks like the booklet edition. Choose the Reading Edition for the text.`)
  onProgress('Laying out the study…')
  const { content, meta } = parseStudyPages(pages, { filename: reading.name })
  const series = await seriesFor(userId, seriesList, meta)
  const values = { series_id: series?.id || null, number: Number.isFinite(meta.number) ? meta.number : null, title: meta.title.slice(0, 300), subtitle: meta.subtitle.slice(0, 500), category: series?.category || meta.category, themes: meta.themes.slice(0, 20), passages: meta.passages.slice(0, 1000), source: 'imported', status: 'ready', content }
  const match = existing.find(s => s.title.toLowerCase() === values.title.toLowerCase() && (s.series_id || null) === values.series_id)
  const study = match ? await saveStudy(userId, { id: match.id, updated_at: match.updated_at }, { ...values, number: match.number ?? values.number, themes: match.themes?.length ? match.themes : values.themes }) : await saveStudy(userId, null, values)
  onProgress('Saving the PDF editions…')
  await uploadStudyFile(userId, study.id, 'reading', reading)
  if (booklet) await uploadStudyFile(userId, study.id, 'booklet', booklet)
  return study
}

// Builds both editions from the study's content and saves them in place of any built ones.
export async function buildStudyPdfs(userId, study, { onProgress = () => {}, keepUploaded = true } = {}) {
  const { buildReadingEdition, imposeBooklet } = await import('./studyPdf')
  onProgress('Typesetting the reading edition…')
  const reading = await buildReadingEdition(study)
  onProgress('Imposing the booklet edition…')
  const booklet = await imposeBooklet(reading)
  const files = study.study_files || []
  const saved = []
  for (const [edition, bytes] of [['reading', reading], ['booklet', booklet]]) {
    const current = files.find(f => f.edition === edition)
    if (keepUploaded && current?.origin === 'uploaded') continue
    const blob = new Blob([bytes], { type: 'application/pdf' })
    saved.push(await uploadStudyFile(userId, study.id, edition, blob, { origin: 'built', filename: editionFilename(study, edition) }))
  }
  return { reading, booklet, saved }
}

async function callGenerator(body) {
  const res = await fetch(`${FUNCTIONS_BASE}/study-generate`, { method: 'POST', headers: await authHeaders(), body: JSON.stringify(body) })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || data.error) throw Object.assign(new Error(data.error || `The generator stopped (${res.status}).`), { status: res.status })
  return data
}

export const planStudy = studyId => callGenerator({ studyId, step: 'plan' })
export const writeSection = (studyId, section) => callGenerator({ studyId, step: 'section', section })

// Writes every section still pending, two at a time. Safe to call again to resume.
export async function writePendingSections(studyId, getStudyRow, { onProgress = () => {}, signal, parallel = 2 } = {}) {
  let study = await getStudyRow()
  const pending = (study.content?.sections || []).map((s, i) => ({ s, i })).filter(({ s }) => s.status !== 'done')
  let done = (study.content?.sections || []).length - pending.length, failures = 0
  const total = (study.content?.sections || []).length
  const queue = [...pending]
  async function worker() {
    while (queue.length) {
      if (signal?.aborted) return
      const { s, i } = queue.shift()
      onProgress({ done, total, current: s.title })
      try { await writeSection(studyId, i); done++ } catch (e) {
        if (e.status === 409) continue
        failures++; if (failures > 3) throw e
        queue.push({ s, i })
      }
      onProgress({ done, total, current: '' })
    }
  }
  await Promise.all(Array.from({ length: parallel }, worker))
  study = await getStudyRow()
  return study
}
