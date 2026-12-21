import test from 'node:test'
import assert from 'node:assert/strict'
import { INSERT_ITEMS, filterInsertItems, slashQuery } from './noteInsertMenu.js'

test('slashQuery opens only for a slash at a line start or after a space', () => {
  assert.equal(slashQuery('/'), '')
  assert.equal(slashQuery('Some words /ver'), 'ver')
  assert.equal(slashQuery('/bible ve'), 'bible ve')
  assert.equal(slashQuery('and/or'), null)
  assert.equal(slashQuery('see https://example.com/pa'), null)
  assert.equal(slashQuery('/verses now and more'), null)
  assert.equal(slashQuery('1/2'), null)
  assert.equal(slashQuery(''), null)
})

test('filterInsertItems matches labels first, then keywords', () => {
  assert.equal(filterInsertItems('').length, INSERT_ITEMS.length)
  assert.equal(filterInsertItems('ver')[0].id, 'verses')
  assert.equal(filterInsertItems('scan')[0].id, 'scan')
  assert.deepEqual(filterInsertItems('list').map(i => i.id), ['bullets', 'numbers'])
  assert.equal(filterInsertItems('scripture')[0].id, 'callout')
  assert.ok(filterInsertItems('scripture').some(i => i.id === 'verses'))
  assert.deepEqual(filterInsertItems('zzz'), [])
})
