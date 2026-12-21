// The note editor's insert menu, opened by typing "/" or with + Insert.
export const INSERT_ITEMS = [
  { id: 'verses', label: 'Bible verses', hint: 'Insert a passage’s text', words: 'scripture bible passage verse quote' },
  { id: 'scan', label: 'Scan text', hint: 'Photograph a page and add its words', words: 'scan photo camera ocr book page' },
  { id: 'image', label: 'Image', hint: 'Upload a picture', words: 'image picture photo upload' },
  { id: 'heading', label: 'Heading', hint: 'Large section title', words: 'heading title h2' },
  { id: 'subheading', label: 'Subheading', hint: 'Smaller section title', words: 'subheading h3' },
  { id: 'bullets', label: 'Bulleted list', hint: 'A simple list', words: 'bullet list unordered' },
  { id: 'numbers', label: 'Numbered list', hint: 'A list with numbers', words: 'numbered ordered list' },
  { id: 'quote', label: 'Quote', hint: 'Set text apart as a quotation', words: 'quote blockquote' },
  { id: 'callout', label: 'Scripture callout', hint: 'Label a quotation with its reference', words: 'scripture callout reference cite' },
]

// Items whose label or keywords start with each typed word, label matches first.
export function filterInsertItems(query = '') {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return INSERT_ITEMS
  const hits = INSERT_ITEMS.flatMap(item => {
    const label = item.label.toLowerCase().split(/\s+/), all = [...label, ...item.words.split(' ')]
    if (!words.every(w => all.some(t => t.startsWith(w)))) return []
    return [{ item, rank: words.every(w => label.some(t => t.startsWith(w))) ? 0 : 1 }]
  })
  return hits.sort((a, b) => a.rank - b.rank).map(h => h.item)
}

// The "/command" being typed just before the cursor, or null. "/" counts only at
// the start of a line or after a space, so URLs and "and/or" never open the menu.
export function slashQuery(textBefore) {
  const match = /(?:^|\s)\/([a-z]*(?: [a-z]*)?)$/i.exec(textBefore || '')
  return match ? match[1] : null
}
