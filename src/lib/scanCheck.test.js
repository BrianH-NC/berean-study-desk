import test from 'node:test'
import assert from 'node:assert/strict'
import { isbnVariants, newestCheckFor, ownedBook, sameIsbn, shortSummary } from './scanCheck.js'

test('ISBN-13 and ISBN-10 forms of one book match', () => {
  assert.deepEqual(isbnVariants('978-0-310-29170-1'), ['9780310291701', '0310291704'])
  assert.deepEqual(isbnVariants('0310291704'), ['0310291704', '9780310291701'])
  assert.ok(sameIsbn('9780310291701', '0-310-29170-4'))
  assert.ok(sameIsbn('080106800X', '9780801068003'))
  assert.equal(sameIsbn('9780310291701', '9780801068003'), false)
})

test('979 ISBNs have no ISBN-10 twin and non-ISBNs match nothing', () => {
  assert.deepEqual(isbnVariants('9791032305690'), ['9791032305690'])
  assert.deepEqual(isbnVariants(''), [])
  assert.equal(sameIsbn(null, null), false)
})

test('finds the owned book and the newest check for a scanned ISBN', () => {
  const library = [{ id: 1, isbn: '1111111111' }, { id: 2, isbn: '0-310-29170-4' }]
  assert.equal(ownedBook('9780310291701', library).id, 2)
  assert.equal(ownedBook('9780801068003', library), null)
  const rows = [
    { id: 'a', isbn: '0310291704', created_at: '2026-01-01T00:00:00Z' },
    { id: 'b', isbn: '9780310291701', created_at: '2026-06-01T00:00:00Z' },
    { id: 'c', isbn: '9780801068003', created_at: '2026-12-01T00:00:00Z' },
  ]
  assert.equal(newestCheckFor('9780310291701', rows).id, 'b')
  assert.equal(newestCheckFor('9791032305690', rows), null)
})

test('short summaries end at a sentence', () => {
  assert.equal(shortSummary('Short and sound.'), 'Short and sound.')
  const long = 'First sentence is here and runs on. ' + 'Second sentence keeps going with more words. '.repeat(10)
  assert.equal(shortSummary(long, 90), 'First sentence is here and runs on. Second sentence keeps going with more words.')
  assert.match(shortSummary('word '.repeat(100), 50), /…$/)
})
