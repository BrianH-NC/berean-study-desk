import { addDays, localDay } from './dailyStudyModel.js'

export const reviewIntervals = [1,3,7,14,30,60,120]
export function reviewResult(card, rating, now = new Date()) {
  if (!['again','hard','good'].includes(rating)) throw new Error('Choose a review rating.')
  const stage = rating === 'again' ? 0 : rating === 'hard' ? Math.max(0, card.stage - 1) : Math.min(6, card.stage + 1)
  return { stage, due_date:addDays(localDay(now), reviewIntervals[stage]), reviews:card.reviews+1, last_reviewed_at:now.toISOString() }
}
export function escapeHtml(value) { return String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])) }
export function packetText(title, items) {
  return `# ${title}\n\nBerean Study Desk\n\n`+items.map(item=>`## ${item.title}\n\n${item.citation || ''}\n\n${item.body}`).join('\n\n---\n\n')
}
export function packetHtml(title, items) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(title)} — Berean Study Desk</title><style>body{font:18px/1.65 Georgia,serif;color:#2e2a26;background:#fffdf7;max-width:850px;margin:40px auto;padding:24px}h1,h2{color:#0f3d2e}article{border-top:1px solid #d4cbb9;margin-top:28px;padding-top:16px}p{white-space:pre-wrap;overflow-wrap:anywhere}small{color:#555}@media print{body{margin:0;background:white}h2{break-after:avoid}p{orphans:3;widows:3}}</style><header><small>Berean Study Desk · Study packet</small><h1>${escapeHtml(title)}</h1></header>${items.map(item=>`<article><h2>${escapeHtml(item.title)}</h2><small>${escapeHtml(item.citation||'')}</small><p>${escapeHtml(item.body)}</p></article>`).join('')}</html>`
}
export function downloadStudyFile(name, text, type) {
  const url=URL.createObjectURL(new Blob([text],{type})), a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
