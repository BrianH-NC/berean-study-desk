// One highlight palette for Bible verses, book highlights and the automatic study highlights.
// `ink` marks swatches and underlines, `tint` sits behind verse text (charcoal text keeps 4.5:1 on it),
// and `fill` is drawn at 35% over book pages. Keys are stored in the database: never rename one.
export const HIGHLIGHT_PALETTE = [
  { key: 'green', name: 'Green', label: 'Promise', ink: '#2f8a52', tint: '#d9f0e1', fill: '#83c89a' },
  { key: 'orange', name: 'Orange', label: 'Command', ink: '#c4691b', tint: '#fbe4cf', fill: '#f0a860' },
  { key: 'blue', name: 'Blue', label: 'God’s character', ink: '#2f72b3', tint: '#d8e8f7', fill: '#81bdeb' },
  { key: 'pink', name: 'Pink', label: 'Sin', ink: '#c2416d', tint: '#f8dbe6', fill: '#eda0bf' },
  { key: 'purple', name: 'Purple', label: 'Prayer', ink: '#7457bd', tint: '#e7dff8', fill: '#b9a2e6' },
  { key: 'yellow', name: 'Yellow', label: 'Key verse', ink: '#a67c00', tint: '#fbefb8', fill: '#f5cf54' },
]
export const HIGHLIGHT_KEYS = HIGHLIGHT_PALETTE.map(c => c.key)
export const paletteColor = key => HIGHLIGHT_PALETTE.find(c => c.key === key) || null
export const LABEL_MAX = 40

// The owner's names for each color, falling back to the starting labels.
export function normalizeHighlightLabels(value) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  return Object.fromEntries(HIGHLIGHT_PALETTE.map(c => {
    const label = typeof source[c.key] === 'string' ? source[c.key].replace(/\s+/g, ' ').trim().slice(0, LABEL_MAX) : ''
    return [c.key, label || c.label]
  }))
}

// Automatic study highlights: which palette color marks each kind.
export const AUTO_HIGHLIGHT_DEFAULTS = { deity: 'purple', spirit: 'orange', repeat: 'yellow' }
export function normalizeAutoColors(value) {
  const source = value && typeof value === 'object' ? value : {}
  return Object.fromEntries(Object.entries(AUTO_HIGHLIGHT_DEFAULTS).map(([kind, fallback]) => [kind, HIGHLIGHT_KEYS.includes(source[kind]) ? source[kind] : fallback]))
}
// CSS custom properties for the reader, so every place that draws .study-hl-* follows the choice.
export function autoColorVariables(colors) {
  const vars = {}
  for (const [kind, key] of Object.entries(normalizeAutoColors(colors))) {
    const c = paletteColor(key)
    vars[`--hl-${kind}-ink`] = c.ink
    vars[`--hl-${kind}-tint`] = c.tint
  }
  return vars
}

// Highlighted verses as references, in Bible order, with runs of the same color joined: Romans 8:28–30.
export function highlightRanges(rows, bookOrder = []) {
  const rank = book => { const i = bookOrder.indexOf(book); return i < 0 ? Number.MAX_SAFE_INTEGER : i }
  const sorted = [...(rows || [])].sort((a, b) => rank(a.book) - rank(b.book) || a.book.localeCompare(b.book) || a.chapter - b.chapter || a.verse - b.verse)
  const ranges = []
  for (const row of sorted) {
    const last = ranges.at(-1)
    if (last && last.book === row.book && last.chapter === row.chapter && last.color === row.color && last.end + 1 === row.verse) last.end = row.verse
    else ranges.push({ book: row.book, chapter: row.chapter, start: row.verse, end: row.verse, color: row.color })
  }
  return ranges.map(r => ({ ...r, label: `${r.book} ${r.chapter}:${r.start}${r.end > r.start ? `–${r.end}` : ''}` }))
}
