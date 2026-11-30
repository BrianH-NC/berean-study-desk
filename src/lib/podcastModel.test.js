import test from 'node:test'
import assert from 'node:assert/strict'
import { episodeLabel, compareEpisodes, groupPodcasts, filterPodcasts, seriesSlugFromInput, podcastBibleUrl } from './podcastModel.js'

test('episode labels cover introductions and parts', () => {
  assert.equal(episodeLabel({ episode_number: 0 }), 'Introduction')
  assert.equal(episodeLabel({ episode_number: 11, episode_part: 2 }), 'Episode 11, Part 2')
  assert.equal(episodeLabel({ episode_number: 45, episode_part: null }), 'Episode 45')
  assert.equal(episodeLabel({ episode_number: null }), '')
})

test('episodes sort in study order and series by latest episode', () => {
  const rows = [
    { series: 'Romans', episode_number: 2, episode_part: 2, published_on: '2025-06-11' },
    { series: 'Romans', episode_number: 0, published_on: '2025-05-14' },
    { series: 'Romans', episode_number: 2, episode_part: 1, published_on: '2025-06-04' },
    { series: '1 & 2 Peter', episode_number: 1, published_on: '2021-01-27' },
  ]
  const groups = groupPodcasts(rows)
  assert.deepEqual(groups.map(g => g.series), ['Romans', '1 & 2 Peter'])
  assert.deepEqual(groups[0].items.map(episodeLabel), ['Introduction', 'Episode 2, Part 1', 'Episode 2, Part 2'])
  assert.ok(compareEpisodes({ episode_number: 3 }, { episode_number: 10 }) < 0)
})

test('filter searches titles, hosts, topics, and passages', () => {
  const rows = [{ title: 'The Remnant Chosen by Grace', primary_text: 'Romans 11:1-10', hosts: ['Andy Davis'], tags: ['Election'], favorite: true }, { title: 'Wives and Husbands', primary_text: '1 Peter 3:1-7', tags: [] }]
  assert.equal(filterPodcasts(rows, { query: 'romans 11' }).length, 1)
  assert.equal(filterPodcasts(rows, { tag: 'Election' }).length, 1)
  assert.equal(filterPodcasts(rows, { favorite: true }).length, 1)
  assert.equal(filterPodcasts(rows, { query: 'andy grace' }).length, 1)
})

test('series slug comes from a URL or a slug', () => {
  assert.equal(seriesSlugFromInput('https://twojourneys.org/podcasts/series/romans-podcast/'), 'romans-podcast')
  assert.equal(seriesSlugFromInput('https://twojourneys.org/podcasts/series/1-2-peter-podcast/peter-episode-7-christ-died/'), '1-2-peter-podcast')
  assert.equal(seriesSlugFromInput('matthew-podcast'), 'matthew-podcast')
  assert.equal(seriesSlugFromInput('not a slug!'), '')
})

test('bible links carry the passage without a sermon panel', () => {
  assert.equal(podcastBibleUrl({ book: 'Romans', chapter: 8, verseStart: 28, verseEnd: 30 }), '/bible?book=Romans&chapter=8&verse=28&verseEnd=30')
  assert.equal(podcastBibleUrl({ book: '1 Peter', chapter: 1, verseStart: 22, chapterEnd: 2, verseEnd: 3 }), '/bible?book=1+Peter&chapter=1&verse=22')
})
