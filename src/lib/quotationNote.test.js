import test from 'node:test'
import assert from 'node:assert/strict'
import { quotationNoteFields, quotationTitle } from './quotationNote.js'

test('needs a quote and a book', () => {
  assert.equal(quotationNoteFields({ quote: '  ', bookId: 'b' }), null)
  assert.equal(quotationNoteFields({ quote: 'Grace', bookId: '' }), null)
})

test('builds a quotation note with the quote first and the reflection after', () => {
  const f = quotationNoteFields({ quote: 'Line one\ncontinues.\n\nSecond paragraph.', reflection: 'My thought.', page: ' 42 ', bookId: 'b1', tags: ['grace', ' grace ', ''] })
  assert.equal(f.note_type, 'quotation')
  assert.equal(f.shelf_book_id, 'b1')
  assert.equal(f.page, '42')
  assert.equal(f.title, 'Line one continues. Second paragraph.')
  assert.equal(f.body, '> Line one continues.\n>\n> Second paragraph.\n\nMy thought.')
  assert.deepEqual(f.rich_doc.content.map(n => n.type), ['blockquote', 'paragraph'])
  assert.equal(f.rich_doc.content[0].content.length, 2)
  assert.deepEqual(f.tags, ['grace'])
})

test('long titles stop at a word', () => {
  assert.match(quotationTitle('word '.repeat(40)), /^word( word)*…$/)
})
