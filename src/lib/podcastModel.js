// Pure helpers for the Podcasts library (Two Journeys Bible Study Podcast).

export function episodeLabel(p) {
  if (p.episode_number === 0) return 'Introduction'
  if (p.episode_number == null) return ''
  return `Episode ${p.episode_number}${p.episode_part ? `, Part ${p.episode_part}` : ''}`
}

// Study order within a series: introduction, then episode number, then part.
export function compareEpisodes(a, b) {
  return (a.episode_number ?? 9999) - (b.episode_number ?? 9999) || (a.episode_part ?? 0) - (b.episode_part ?? 0) || (a.published_on || '').localeCompare(b.published_on || '')
}

// Series ordered by their most recent episode, newest first.
export function groupPodcasts(rows) {
  const groups = new Map()
  for (const p of rows) { const key = p.series?.trim() || 'Other'; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(p) }
  return [...groups.entries()].map(([series, items]) => ({ series, items: [...items].sort(compareEpisodes), latest: items.reduce((m, p) => (p.published_on || '') > m ? p.published_on : m, '') }))
    .sort((a, b) => b.latest.localeCompare(a.latest))
}

export function filterPodcasts(rows, { query = '', tag = '', favorite = false } = {}) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  return rows.filter(p => (!tag || p.tags?.includes(tag)) && (!favorite || p.favorite) && words.every(w => [p.title, p.series, p.primary_text, p.description, p.site_description, p.notes, episodeLabel(p), ...(p.hosts || []), ...(p.tags || []), ...(p.site_topics || [])].join(' ').toLowerCase().includes(w)))
}

// Accepts a Two Journeys series URL or a bare slug, e.g. https://twojourneys.org/podcasts/series/romans-podcast/
export function seriesSlugFromInput(value) {
  const text = (value || '').trim()
  const fromUrl = text.match(/twojourneys\.org\/podcasts\/series\/([a-z0-9-]+)/i)
  const slug = (fromUrl ? fromUrl[1] : text).toLowerCase()
  return /^[a-z0-9-]+$/.test(slug) ? slug : ''
}

// Bible Study link for a parsed reference; podcasts open the passage on its own.
export function podcastBibleUrl(ref) {
  const p = new URLSearchParams({ book: ref.book, chapter: String(ref.chapter) })
  if (ref.verseStart) p.set('verse', ref.verseStart)
  if (ref.verseEnd && !(ref.chapterEnd > ref.chapter)) p.set('verseEnd', ref.verseEnd)
  return '/bible?' + p
}
