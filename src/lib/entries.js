import { supabase } from './supabase'

// Entry-numbering algorithm ported verbatim from digging-deep-notebook
// (index.html:1786-1831): a new entry takes the lowest whole number not
// currently in use, rather than always counting up. Notes in Trash reserve
// their numbers so restoring a note cannot cause a collision. Manual collisions get a lettered suffix
// (125, 125a, 125b, ...) stored as a small decimal (125 + 0.001*n) so normal
// numeric sort/compare still works everywhere; only display formatting knows
// about the letters.
export function nextGapNumber(existingNumbers) {
  const taken = new Set(existingNumbers.map((n) => Math.floor(n)))
  let n = 1
  while (taken.has(n)) n++
  return n
}

export function nextSuffixedNumber(base, existingNumbers) {
  const taken = new Set(existingNumbers)
  for (let i = 1; i <= 26; i++) {
    const candidate = Math.round((base + i * 0.001) * 1000) / 1000
    if (!taken.has(candidate)) return candidate
  }
  return base + Math.random()
}

export function formatEntryNum(id) {
  if (typeof id !== 'number' || Number.isNaN(id)) return String(id)
  if (Number.isInteger(id)) return String(id)
  const base = Math.floor(id)
  const thousandths = Math.round((id - base) * 1000)
  if (thousandths >= 1 && thousandths <= 26 && Math.abs((id - base) * 1000 - thousandths) < 1e-6) {
    return base + String.fromCharCode(96 + thousandths)
  }
  return String(id)
}

export { CANONICAL_BOOKS, bookNameForRef, resolveBookName, bookNamePatterns, canonicalIndex } from './bibleBookNames.js'

export async function listEntries(userId, includeTrash = false) {
  let query = supabase.from('entries').select('*').eq('user_id', userId).order('number')
  if (!includeTrash) query = query.is('deleted_at', null)
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data || []
}

export async function getEntry(id) {
  const { data, error } = await supabase.from('entries').select('*').eq('id', id).is('deleted_at', null).single()
  if (error) return null
  return data
}

// Notes taken during a focused reading session on a specific shelf book
// (entries.shelf_book_id), newest first.
export async function listEntriesForBook(userId, bookId) {
  const { data, error } = await supabase
    .from('entries')
    .select('*')
    .eq('user_id', userId)
    .eq('shelf_book_id', bookId).is('deleted_at', null)
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return data || []
}

// "See also" (this entry -> others) and "Referenced by" (others -> this
// entry) — one row per link, direction stored once, both directions queried
// at display time. Mirrors the asymmetric-storage/symmetric-display pattern
// from digging-deep-notebook (index.html:2891-2904) as a proper join table.
export async function getLinksFor(entryId) {
  const [{ data: seeAlso }, { data: referencedBy }] = await Promise.all([
    supabase.from('entry_links').select('related_entry_id, entries:related_entry_id(id, number, title, deleted_at)').eq('entry_id', entryId),
    supabase.from('entry_links').select('entry_id, entries:entry_id(id, number, title, deleted_at)').eq('related_entry_id', entryId),
  ])
  return {
    seeAlso: (seeAlso || []).map((r) => r.entries).filter(note => note && !note.deleted_at),
    referencedBy: (referencedBy || []).map((r) => r.entries).filter(note => note && !note.deleted_at),
  }
}

export async function createEntry(userId, fields) {
  const { data: existing, error: numberError } = await supabase.from('entries').select('number').eq('user_id', userId)
  if (numberError) throw new Error(numberError.message)
  const number = nextGapNumber((existing || []).map((e) => e.number))
  const { data, error } = await supabase
    .from('entries')
    .insert({ user_id: userId, number, note_type: fields.shelf_book_id ? 'book' : fields.ref ? 'scripture' : 'standalone', ...fields })
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function updateEntry(id, values) {
  const { error } = await supabase.from('entries').update({...values, updated_at: new Date().toISOString()}).eq('id', id).is('deleted_at', null).select('id').single()
  if (error) throw new Error(error.message)
}

export async function deleteEntry(id) {
  const { error } = await supabase.from('entries').update({deleted_at: new Date().toISOString(), updated_at: new Date().toISOString()}).eq('id', id).is('deleted_at', null).select('id').single()
  if (error) throw new Error(error.message)
}

export async function setRelated(entryId, relatedIds) {
  await supabase.from('entry_links').delete().eq('entry_id', entryId)
  if (relatedIds.length === 0) return
  const { data: entry } = await supabase.from('entries').select('user_id').eq('id', entryId).single()
  const rows = relatedIds.map((relatedId) => ({ user_id: entry.user_id, entry_id: entryId, related_entry_id: relatedId }))
  const { error } = await supabase.from('entry_links').insert(rows)
  if (error) throw new Error(error.message)
}
