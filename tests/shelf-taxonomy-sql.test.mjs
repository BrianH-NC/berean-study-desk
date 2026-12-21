import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { LIBRARY_TAXONOMY } from '../src/lib/shelfLabels.js'

// Every pair the app offers must exist in public.shelf_taxonomy, or saving
// that label fails the books_shelf_label_known foreign key.
test('shelf_taxonomy migrations hold every LIBRARY_TAXONOMY pair', () => {
  const dir = new URL('../supabase/migrations/', import.meta.url)
  const sql = readdirSync(dir).filter(f => f.endsWith('.sql')).map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n')
  const seeded = new Set()
  for (const block of sql.matchAll(/insert into public\.shelf_taxonomy[^;]*;/gi))
    for (const [, c, s] of block[0].matchAll(/\('([a-z0-9_]+)',\s*'([a-z0-9_]+)'\)/g)) seeded.add(`${c}/${s}`)
  const offered = LIBRARY_TAXONOMY.flatMap(c => c.subs.map(s => `${c.key}/${s.key}`))
  assert.deepEqual(offered.filter(p => !seeded.has(p)), [])
  assert.equal(seeded.size, offered.length)
})
