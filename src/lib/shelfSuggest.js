// Asks the shelf-suggest edge function for label suggestions. Physical books
// use SHELF_TAXONOMY; the function only returns pairs from the taxonomy sent.
import { supabase } from './supabase'
import { SHELF_TAXONOMY, shelfLabelValues } from './shelfLabels.js'

const TAXONOMY = SHELF_TAXONOMY.map(c => ({ key: c.key, code: c.code, name: c.name, subs: c.subs.map(s => ({ key: s.key, code: s.code, name: s.name })) }))

// Returns { [bookId]: { category, subcategory, author, note } }.
export async function suggestShelfLabels(bookIds) {
  const found = {}
  for (let i = 0; i < bookIds.length; i += 25) {
    const { data, error } = await supabase.functions.invoke('shelf-suggest', { body: { bookIds: bookIds.slice(i, i + 25), taxonomy: TAXONOMY } })
    if (error || data?.error) throw new Error(data?.error || (await error?.context?.json?.().catch(() => null))?.error || 'Suggestions could not be loaded. Try again.')
    for (const s of data.suggestions || []) found[s.id] = { category: s.category, subcategory: s.subcategory, author: s.author, note: s.note || '' }
  }
  return found
}

// Writes a label only if the book still has none. Returns true when written.
export async function saveNewShelfLabel(userId, bookId, label) {
  const values = shelfLabelValues(label)
  if (!values.shelf_category) throw new Error('Choose a category, subcategory and filing name.')
  const { data, error } = await supabase.from('books').update(values).eq('user_id', userId).eq('id', bookId).is('shelf_category', null).select('id')
  if (error) throw error
  return Boolean(data?.length)
}
