import { supabase } from './supabase'
import { HIGHLIGHT_KEYS } from './highlightPalette'

function checked({ data, error }) { if (error) throw error; return data }

// The owner's highlights in one chapter, as { verse: color }.
export async function loadChapterHighlights(book, chapter) {
  const rows = checked(await supabase.from('verse_highlights').select('verse,color').eq('book', book).eq('chapter', chapter)) || []
  return Object.fromEntries(rows.map(r => [r.verse, r.color]))
}

// Colors the given verses, replacing any color they had.
export async function highlightVerses(userId, book, chapter, verses, color) {
  if (!HIGHLIGHT_KEYS.includes(color)) throw new Error('Unknown highlight color')
  const now = new Date().toISOString()
  checked(await supabase.from('verse_highlights').upsert(verses.map(verse => ({ user_id: userId, book, chapter, verse, color, updated_at: now })), { onConflict: 'user_id,book,chapter,verse' }))
}

export async function clearVerseHighlights(book, chapter, verses) {
  checked(await supabase.from('verse_highlights').delete().eq('book', book).eq('chapter', chapter).in('verse', verses))
}

// Every highlight, newest first, paged past the API's row cap.
export async function listVerseHighlights() {
  const rows = []
  for (let offset = 0; ; offset += 1000) {
    const page = checked(await supabase.from('verse_highlights').select('book,chapter,verse,color,updated_at').order('updated_at', { ascending: false }).order('id').range(offset, offset + 999)) || []
    rows.push(...page)
    if (page.length < 1000) return rows
  }
}
