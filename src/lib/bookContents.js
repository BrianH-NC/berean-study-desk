// Fetch wrapper for the book-contents Edge Function: photos of a book's table
// of contents in, chapters with starting pages out.

import { authHeaders } from './functionAuth'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const FUNCTIONS_BASE = SUPABASE_URL + '/functions/v1'
const MAX_SIDE = 2000

// Phone photos are often larger than the API accepts; shrink each to a JPEG
// whose longest side is at most 2,000 px.
export async function photoForUpload(file) {
  if (!file.type.startsWith('image/')) throw new Error(`${file.name} is not a photo.`)
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close?.()
  return { image_base64: canvas.toDataURL('image/jpeg', 0.85).split(',')[1], media_type: 'image/jpeg' }
}

// Returns { readable, entries: [{ title, start_page, kind }], last_page, note }.
export async function readBookContents(files) {
  const images = await Promise.all(files.map(photoForUpload))
  const res = await fetch(`${FUNCTIONS_BASE}/book-contents`, { method: 'POST', headers: await authHeaders(), body: JSON.stringify({ images }) })
  let data = {}
  try { data = await res.json() } catch { /* handled below */ }
  if (!res.ok || data.error) throw new Error(data.error || `Reading the contents failed (${res.status}).`)
  return data
}
