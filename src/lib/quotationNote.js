// A quotation note: the quote as a block quotation, then the reader's reflection, filed under its book.
const clean = value => String(value || '').replace(/\r\n?/g, '\n').trim()

export function quotationTitle(quote, limit = 80) {
  const line = clean(quote).replace(/\s+/g, ' ')
  if (line.length <= limit) return line
  return `${line.slice(0, limit).replace(/\s+\S*$/, '')}…`
}

const paragraphs = text => clean(text).split(/\n{2,}/).map(p => p.replace(/\n/g, ' ').trim()).filter(Boolean)
const para = text => ({ type: 'paragraph', content: [{ type: 'text', text }] })

// Fields for createEntry. Returns null until there is a quote and a book.
export function quotationNoteFields({ quote, reflection, page, bookId, tags = [] }) {
  if (!clean(quote) || !bookId) return null
  const quoted = paragraphs(quote), thoughts = paragraphs(reflection)
  return {
    note_type: 'quotation',
    shelf_book_id: bookId,
    page: clean(page) || null,
    title: quotationTitle(quote),
    body: [quoted.map(p => `> ${p}`).join('\n>\n'), ...thoughts].join('\n\n'),
    rich_doc: { type: 'doc', content: [{ type: 'blockquote', content: quoted.map(para) }, ...thoughts.map(para)] },
    tags: [...new Set(tags.map(t => String(t).trim()).filter(Boolean))],
  }
}
