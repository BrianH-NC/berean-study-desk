import { supabase } from './supabase'
import { authHeaders } from './functionAuth'

const COLUMNS_LIST = 'id,series,series_slug,episode_number,episode_part,title,hosts,published_on,primary_text,description,site_description,site_topics,tags,favorite,notes,outline,autofilled_at'

export async function listPodcasts(userId) {
  const rows = []
  for (let offset = 0; ; offset += 200) {
    const { data, error } = await supabase.from('podcasts').select(COLUMNS_LIST).eq('user_id', userId).order('id').range(offset, offset + 199)
    if (error) throw error
    rows.push(...data)
    if (data.length < 200) return rows
  }
}
export async function getPodcast(userId, id) { const { data, error } = await supabase.from('podcasts').select('*').eq('user_id', userId).eq('id', id).single(); if (error) throw error; return data }
export async function updatePodcast(userId, id, values) { const { data, error } = await supabase.from('podcasts').update({ ...values, updated_at: new Date().toISOString() }).eq('user_id', userId).eq('id', id).select().single(); if (error) throw error; window.dispatchEvent(new Event('podcasts-changed')); return data }
export async function deletePodcast(userId, id) { const { error } = await supabase.from('podcasts').delete().eq('user_id', userId).eq('id', id); if (error) throw error; window.dispatchEvent(new Event('podcasts-changed')) }

async function callImporter(body, timeout = 150000) {
  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/podcast-import`, { method: 'POST', headers: await authHeaders(), body: JSON.stringify(body), signal: AbortSignal.timeout(timeout) })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'The podcast import failed.')
  return result
}
export const listTwoJourneysSeries = slug => callImporter({ action: 'list', series: slug }, 40000)
export const importTwoJourneysEpisode = (postId, existingTopics = [], { force = false } = {}) => callImporter({ action: 'import', postId, existingTopics, force })
