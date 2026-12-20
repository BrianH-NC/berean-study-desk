import test from 'node:test'
import assert from 'node:assert/strict'
import { HIGHLIGHT_KEYS, autoColorVariables, highlightRanges, normalizeAutoColors, normalizeHighlightLabels } from './highlightPalette.js'

test('palette keeps the four existing book colors and adds two', () => {
  for (const key of ['yellow', 'green', 'blue', 'pink']) assert.ok(HIGHLIGHT_KEYS.includes(key))
  assert.equal(HIGHLIGHT_KEYS.length, 6)
})

test('labels fall back to the starting names and are trimmed', () => {
  const labels = normalizeHighlightLabels({ green: '  Promises  kept ', pink: '', blue: 42, orange: 'x'.repeat(60) })
  assert.equal(labels.green, 'Promises kept')
  assert.equal(labels.pink, 'Sin')
  assert.equal(labels.blue, 'God’s character')
  assert.equal(labels.orange.length, 40)
  assert.deepEqual(Object.keys(normalizeHighlightLabels(null)), HIGHLIGHT_KEYS)
})

test('automatic highlight colors accept palette keys only', () => {
  assert.deepEqual(normalizeAutoColors({ deity: 'blue', spirit: 'red' }), { deity: 'blue', spirit: 'orange', repeat: 'yellow' })
  const vars = autoColorVariables({ deity: 'green' })
  assert.equal(vars['--hl-deity-ink'], '#2f8a52')
  assert.ok(vars['--hl-repeat-tint'])
})

test('highlights join into ranges in Bible order', () => {
  const rows = [
    { book: 'Romans', chapter: 8, verse: 29, color: 'green' },
    { book: 'Genesis', chapter: 1, verse: 1, color: 'yellow' },
    { book: 'Romans', chapter: 8, verse: 28, color: 'green' },
    { book: 'Romans', chapter: 8, verse: 30, color: 'blue' },
    { book: 'Romans', chapter: 8, verse: 32, color: 'blue' },
  ]
  assert.deepEqual(highlightRanges(rows, ['Genesis', 'Romans']).map(r => `${r.label} ${r.color}`),
    ['Genesis 1:1 yellow', 'Romans 8:28–29 green', 'Romans 8:30 blue', 'Romans 8:32 blue'])
})
