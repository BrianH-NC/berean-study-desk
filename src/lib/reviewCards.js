// Cards for the Review & memorize deck (study_review_cards).

// The quoted words of a quotation note: its block quotation, or the whole body
// for a note written by hand without one.
export function quotationText(note) {
  const lines = String(note?.body || '').replace(/\r\n?/g, '\n').split('\n')
  const quoted = lines.filter(l => /^>\s?/.test(l)).map(l => l.replace(/^>\s?/, '').trim())
  const text = (quoted.length ? quoted : lines).join('\n').replace(/\n{3,}/g, '\n\n').trim()
  return text
}

// Card fields for a quotation note, filed under its book when it has one.
export function quotationCard(note, book, today) {
  const body = quotationText(note)
  if (!body) return null
  const source = book?.title || 'Book quotation'
  return {
    source_key: `note:${note.id}`,
    kind: 'quotation',
    title: source,
    body,
    citation: [source, book?.author, note.page && `p. ${String(note.page).replace(/^p\.?\s*/i, '')}`].filter(Boolean).join(' · '),
    due_date: today,
  }
}

export function passageCard(passage, today) {
  return { source_key: passage.id, kind: 'verse', title: passage.title, body: passage.body, citation: passage.citation, due_date: today }
}

export const alreadyInDeck = error => error?.code === '23505'
