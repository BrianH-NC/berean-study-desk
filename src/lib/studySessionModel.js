// JSONB returns keys in a different order from JavaScript object literals.
function canonical(value){
  if(Array.isArray(value))return value.map(canonical)
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]))
  return value
}
export function sameSessionState(a,b){return JSON.stringify(canonical(a))===JSON.stringify(canonical(b))}

// Management metadata lives inside the existing private session state. Older rows
// need no migration. Reader saves merge rather than discard unfamiliar state keys.
const validDate = value => typeof value === 'string' && Number.isFinite(Date.parse(value))
const object = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {}
export const management = row => object(row?.state?.sessionMeta)
export const isArchivedSession = row => Boolean(management(row).archivedAt)
export const sessionActivity = row => {
  const opened = management(row).lastOpenedAt
  return validDate(opened) ? opened : validDate(row?.updated_at) ? row.updated_at : row?.created_at || ''
}

export function sessionStateWithMeta(row, patch) {
  return {
    ...object(row?.state),
    sessionMeta: { ...management(row), lastOpenedAt: sessionActivity(row) || null, ...patch },
  }
}

export function sessionStateForSave(row, workspace, now = new Date().toISOString()) {
  return { ...sessionStateWithMeta(row, { lastOpenedAt: now }), ...workspace,
    sessionMeta: { ...management(row), lastOpenedAt: now } }
}

// Compare just the workspace fields that this reader edits, not management
// metadata or future reader fields. Old records can still be opened unchanged.
export function sessionWorkspaceChanged(workspace, saved) {
  return !sameSessionState(workspace, Object.fromEntries(Object.keys(workspace).map(key => [key, saved?.[key]])))
}

export function sessionPassage(row) {
  const state = object(row?.state)
  if(state.inductive?.version===1&&typeof state.inductive.anchor==='string')return state.inductive.anchor
  if (!state.book || !state.chapter) return 'Passage not set'
  const { start, end } = object(state.verseRange)
  return `${state.book} ${state.chapter}${start ? `:${start}${end && end !== start ? `–${end}` : ''}` : ''}`
}

export function sessionTranslations(row) {
  const s = object(row?.state)
  if(s.inductive?.version===1)return [...new Set([s.inductive.translation,s.inductive.comparison].filter(Boolean))]
  return [...new Set([s.translation, ...(s.parallel && Array.isArray(s.compare) ? s.compare : [])].filter(Boolean))]
}

export const sessionUrl = row => row.state?.inductive?.version===1?`/study-sessions/inductive?session=${encodeURIComponent(row.id)}`:`/bible?session=${encodeURIComponent(row.id)}`
export const NEW_SESSION_URL = '/bible?study=new'

export function visibleStudySessions(rows, { archived = false, query = '', sort = 'recent' } = {}) {
  const q = query.trim().toLowerCase()
  return (rows || []).filter(row => isArchivedSession(row) === archived)
    .filter(row => !q || [row.title, sessionPassage(row), ...sessionTranslations(row)].join(' ').toLowerCase().includes(q))
    .sort((a, b) => (sort === 'title' ? (a.title || '').localeCompare(b.title || '') : 0)
      || (Date.parse(sessionActivity(b)) || 0) - (Date.parse(sessionActivity(a)) || 0)
      || String(a.id).localeCompare(String(b.id)))
}
