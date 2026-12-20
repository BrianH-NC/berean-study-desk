import test from 'node:test'
import assert from 'node:assert/strict'
import { quotationText, quotationCard, passageCard, alreadyInDeck } from './reviewCards.js'
import { quotationNoteFields } from './quotationNote.js'

test('quotationText keeps the block quotation and drops the reflection', () => {
  const fields = quotationNoteFields({ quote: 'First line.\n\nSecond paragraph.', reflection: 'My thought.', bookId: 'b1' })
  assert.equal(quotationText(fields), 'First line.\n\nSecond paragraph.')
})

test('quotationText falls back to the whole body', () => {
  assert.equal(quotationText({ body: 'Typed by hand.\nNo quote marks.' }), 'Typed by hand.\nNo quote marks.')
  assert.equal(quotationText({ body: '' }), '')
})

test('quotationCard files the card under its book and page', () => {
  const card = quotationCard({ id: 'n1', body: '> Grace alone.', page: '17' }, { title: 'Institutes', author: 'John Calvin' }, '2026-12-20')
  assert.deepEqual(card, { source_key: 'note:n1', kind: 'quotation', title: 'Institutes', body: 'Grace alone.', citation: 'Institutes · John Calvin · p. 17', due_date: '2026-12-20' })
  assert.equal(quotationCard({ id: 'n2', body: '' }, null, '2026-12-20'), null)
  assert.equal(quotationCard({ id: 'n3', body: '> x', page: 'p. 4' }, null, 'd').citation, 'Book quotation · p. 4')
})

test('passageCard and duplicate detection', () => {
  assert.equal(passageCard({ id: 'verse:John 3:16', title: 'John 3:16', body: '16 For God…', citation: 'c' }, 'd').source_key, 'verse:John 3:16')
  assert.equal(alreadyInDeck({ code: '23505' }), true)
  assert.equal(alreadyInDeck(new Error('x')), false)
})
