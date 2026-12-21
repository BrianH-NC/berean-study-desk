// Turns a book's contents (chapters and their starting pages) and a timeframe
// into dated daily readings. Days end at chapter breaks and are balanced by
// page count; a chapter is split only when it is too long for one day.

export const WEEKDAYS = [['Sun', 0], ['Mon', 1], ['Tue', 2], ['Wed', 3], ['Thu', 4], ['Fri', 5], ['Sat', 6]]
const MAX_DAYS = 1500

function parseDay(day) { const [y, m, d] = day.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)) }
function formatDay(date) { return date.toISOString().slice(0, 10) }

// Every date from start to end (inclusive) that falls on one of the weekdays.
export function readingDays(start, end, weekdays) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start || '') || !/^\d{4}-\d{2}-\d{2}$/.test(end || '')) throw new Error('Choose a start date and a finish date.')
  if (end < start) throw new Error('The finish date must be on or after the start date.')
  const allowed = new Set(weekdays)
  if (!allowed.size) throw new Error('Choose at least one reading day.')
  const days = []
  for (let date = parseDay(start); formatDay(date) <= end; date.setUTCDate(date.getUTCDate() + 1)) {
    if (allowed.has(date.getUTCDay())) days.push(formatDay(date))
    if (days.length > MAX_DAYS) throw new Error('Choose a timeframe of at most 1,500 reading days.')
  }
  if (!days.length) throw new Error('No reading days fall between those dates.')
  return days
}

// Chapters in page order, each with the page range it covers. The last
// chapter runs to lastPage.
export function chapterRanges(chapters, lastPage) {
  const rows = chapters.map(c => ({ title: String(c.title || '').trim(), start: Number(c.start) }))
  if (!rows.length) throw new Error('Include at least one chapter.')
  for (const row of rows) {
    if (!row.title) throw new Error('Give every chapter a title.')
    if (!Number.isInteger(row.start) || row.start < 1) throw new Error(`Add the starting page for “${row.title}”.`)
  }
  const end = Number(lastPage)
  if (!Number.isInteger(end) || end < 1) throw new Error('Add the last page you will read.')
  for (let i = 1; i < rows.length; i++) if (rows[i].start <= rows[i - 1].start) throw new Error(`“${rows[i].title}” starts before or on the same page as the chapter above it. Check the page numbers.`)
  if (end < rows[rows.length - 1].start) throw new Error('The last page comes before the start of the last chapter.')
  return rows.map((row, i) => ({ ...row, end: i + 1 < rows.length ? rows[i + 1].start - 1 : end, pages: (i + 1 < rows.length ? rows[i + 1].start : end + 1) - row.start }))
}

// Split chapters longer than one and a half days' reading into near-equal
// parts. If that still leaves fewer readings than days, keep splitting the
// chapter with the longest parts so every reading day has a reading.
function readingUnits(ranges, perDay, days) {
  const parts = ranges.map(c => c.pages > perDay * 1.5 ? Math.min(c.pages, Math.round(c.pages / perDay)) : 1)
  let count = parts.reduce((a, b) => a + b, 0)
  while (count < days) {
    let best = -1
    ranges.forEach((c, i) => { if (parts[i] < c.pages && (best < 0 || c.pages / parts[i] > ranges[best].pages / parts[best])) best = i })
    if (best < 0) break
    parts[best]++; count++
  }
  const units = []
  ranges.forEach((chapter, i) => {
    const n = parts[i], size = chapter.pages / n
    for (let p = 0; p < n; p++) {
      const start = chapter.start + Math.round(p * size), end = p + 1 === n ? chapter.end : chapter.start + Math.round((p + 1) * size) - 1
      units.push({ title: chapter.title, part: n > 1 ? p + 1 : 0, parts: n, start, end, pages: end - start + 1 })
    }
  })
  return units
}

// Group consecutive units into `count` days, breaking each day at the unit
// boundary nearest its share of the total.
function groupUnits(units, count) {
  const total = units.reduce((sum, u) => sum + u.pages, 0)
  const groups = []
  let index = 0, done = 0
  for (let day = 0; day < count && index < units.length; day++) {
    const left = count - day, remaining = units.length - index
    if (left >= remaining) { groups.push([units[index]]); done += units[index++].pages; continue }
    const target = total * (day + 1) / count
    const group = [units[index]]; done += units[index++].pages
    // Keep adding while it brings the running total closer to the target and
    // leaves at least one unit for each remaining day.
    while (units.length - index > left - 1 && Math.abs(done + units[index].pages - target) <= Math.abs(done - target)) {
      group.push(units[index]); done += units[index++].pages
    }
    groups.push(group)
  }
  return groups
}

function unitLabel(unit) { return unit.parts > 1 ? `${unit.title} (part ${unit.part} of ${unit.parts})` : unit.title }

function dayLabel(group) {
  const first = group[0], last = group[group.length - 1]
  if (group.length === 1) return unitLabel(first)
  if (first.title === last.title) return `${first.title} (parts ${first.part}–${last.part} of ${first.parts})`
  return `${unitLabel(first)} – ${unitLabel(last)}`
}

// chapters: [{ title, start }] in reading order; lastPage: the final page read.
// Returns { items, days, pages, perDay } where items are saved on the plan.
export function buildBookPlan({ chapters, lastPage, start, end, weekdays }) {
  const days = readingDays(start, end, weekdays)
  const ranges = chapterRanges(chapters, lastPage)
  const pages = ranges.reduce((sum, r) => sum + r.pages, 0)
  const perDay = pages / days.length
  const groups = groupUnits(readingUnits(ranges, perDay, days.length), days.length)
  // With fewer readings than days, spread them evenly across the timeframe.
  const dates = groups.length === days.length ? days : groups.map((_, i) => days[Math.round(i * (days.length - 1) / Math.max(1, groups.length - 1))])
  const items = groups.map((group, i) => {
    const first = group[0].start, last = group[group.length - 1].end
    return { label: `${dayLabel(group)} · pp. ${first}–${last}`, start: first, end: last, date: dates[i] }
  })
  return { items, days: days.length, pages, perDay: Math.round(perDay) }
}
