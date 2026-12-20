// Helpers for the compact result shown after scanning a barcode on Doctrine Check.
// A scanned EAN-13 and a stored ISBN-10 name the same book, so matching compares both forms.

const digitsOf = value => String(value || '').replace(/[^0-9xX]/g, '').toUpperCase()

function isbn10to13(isbn10) {
  const core = `978${isbn10.slice(0, 9)}`
  let sum = 0
  for (let i = 0; i < 12; i++) sum += Number(core[i]) * (i % 2 ? 3 : 1)
  return core + String((10 - (sum % 10)) % 10)
}

function isbn13to10(isbn13) {
  if (!isbn13.startsWith('978')) return null
  const core = isbn13.slice(3, 12)
  let sum = 0
  for (let i = 0; i < 9; i++) sum += (10 - i) * Number(core[i])
  const check = (11 - (sum % 11)) % 11
  return core + (check === 10 ? 'X' : String(check))
}

// Every plain-digit form of an ISBN: itself plus its ISBN-10 or ISBN-13 twin. [] when it isn't an ISBN.
export function isbnVariants(value) {
  const isbn = digitsOf(value)
  if (/^\d{13}$/.test(isbn)) return [isbn, isbn13to10(isbn)].filter(Boolean)
  if (/^\d{9}[\dX]$/.test(isbn)) return [isbn, isbn10to13(isbn)]
  return []
}

export function sameIsbn(a, b) {
  const left = isbnVariants(a)
  return left.length > 0 && isbnVariants(b).some(v => left.includes(v))
}

// The owner's Library book with this ISBN, if any.
export function ownedBook(isbn, library) {
  return (library || []).find(book => sameIsbn(book.isbn, isbn)) || null
}

// The newest check among rows that share this ISBN (rows may be stored with or without hyphens).
export function newestCheckFor(isbn, rows) {
  return (rows || []).filter(row => sameIsbn(row.isbn, isbn))
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0] || null
}

// The first sentence or two of a summary, cut at a sentence end near `limit` characters.
export function shortSummary(summary, limit = 240) {
  const text = String(summary || '').replace(/\s+/g, ' ').trim()
  if (text.length <= limit) return text
  const cut = text.slice(0, limit)
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '))
  return end > limit / 3 ? cut.slice(0, end + 1) : `${cut.replace(/\s+\S*$/, '')}…`
}
