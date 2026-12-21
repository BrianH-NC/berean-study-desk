import test from 'node:test'
import assert from 'node:assert/strict'
import { buildBookPlan, chapterRanges, readingDays } from './bookPlan.js'

const WEEKDAYS = [1, 2, 3, 4, 5]

test('reading days keep only the chosen weekdays', () => {
  // 2026-12-21 is a Monday
  assert.deepEqual(readingDays('2026-12-21', '2026-12-27', WEEKDAYS), ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'])
  assert.deepEqual(readingDays('2026-12-21', '2026-12-27', [0]), ['2026-12-27'])
  assert.throws(() => readingDays('2026-12-27', '2026-12-21', WEEKDAYS), /finish date/)
  assert.throws(() => readingDays('2026-12-21', '2026-12-27', []), /reading day/)
  assert.throws(() => readingDays('2026-12-26', '2026-12-27', WEEKDAYS), /No reading days/)
})

test('chapter ranges run to the next chapter and the last page', () => {
  const ranges = chapterRanges([{ title: 'One', start: 1 }, { title: 'Two', start: 11 }], 30)
  assert.deepEqual(ranges.map(r => [r.start, r.end, r.pages]), [[1, 10, 10], [11, 30, 20]])
  assert.throws(() => chapterRanges([{ title: 'One', start: 5 }, { title: 'Two', start: 5 }], 30), /Check the page numbers/)
  assert.throws(() => chapterRanges([{ title: 'One', start: null }], 30), /starting page/)
  assert.throws(() => chapterRanges([{ title: 'One', start: 40 }], 30), /last page/)
})

test('days end at chapter breaks and balance pages', () => {
  const chapters = [10, 12, 8, 11, 9, 10].reduce((rows, pages) => { const start = rows.length ? rows.at(-1).start + rows.at(-1).pages : 1; rows.push({ title: `Ch ${rows.length + 1}`, start, pages }); return rows }, [])
  const plan = buildBookPlan({ chapters, lastPage: 60, start: '2026-12-21', end: '2026-12-23', weekdays: [0, 1, 2, 3, 4, 5, 6] })
  assert.equal(plan.items.length, 3)
  assert.deepEqual(plan.items.map(i => i.date), ['2026-12-21', '2026-12-22', '2026-12-23'])
  // Every page read once, in order, with no gaps
  assert.equal(plan.items[0].start, 1); assert.equal(plan.items.at(-1).end, 60)
  for (let i = 1; i < plan.items.length; i++) assert.equal(plan.items[i].start, plan.items[i - 1].end + 1)
  // Breaks fall on chapter starts
  const starts = new Set(chapters.map(c => c.start))
  for (const item of plan.items) assert.ok(starts.has(item.start))
  for (const item of plan.items) assert.ok(item.end - item.start + 1 >= 15 && item.end - item.start + 1 <= 25, item.label)
})

test('a chapter too long for one day is split into parts', () => {
  const plan = buildBookPlan({ chapters: [{ title: 'Short', start: 1 }, { title: 'Long', start: 11 }], lastPage: 70, start: '2026-12-21', end: '2026-12-26', weekdays: [0, 1, 2, 3, 4, 5, 6] })
  assert.equal(plan.items.length, 6)
  assert.ok(plan.items.some(i => /Long \(part 1 of \d\)/.test(i.label)))
  assert.equal(plan.items.at(-1).end, 70)
  for (let i = 1; i < plan.items.length; i++) assert.equal(plan.items[i].start, plan.items[i - 1].end + 1)
})

test('fewer readings than days are spread across the timeframe', () => {
  const plan = buildBookPlan({ chapters: [{ title: 'A', start: 1 }, { title: 'B', start: 3 }], lastPage: 4, start: '2026-12-01', end: '2026-12-31', weekdays: [0, 1, 2, 3, 4, 5, 6] })
  assert.equal(plan.items[0].date, '2026-12-01'); assert.equal(plan.items.at(-1).date, '2026-12-31')
  assert.ok(plan.items.length <= 4)
  for (const item of plan.items) assert.ok(item.end >= item.start)
})

test('every reading day gets a reading when the book has enough pages', () => {
  const chapters = [['A', 1], ['B', 30], ['C', 44], ['D', 71], ['E', 95]].map(([title, start]) => ({ title, start }))
  for (const end of ['2027-01-10', '2027-01-20', '2027-01-31']) {
    const plan = buildBookPlan({ chapters, lastPage: 120, start: '2027-01-04', end, weekdays: [0, 1, 2, 3, 4, 5, 6] })
    assert.equal(plan.items.length, plan.days, end)
    for (let i = 1; i < plan.items.length; i++) assert.equal(plan.items[i].start, plan.items[i - 1].end + 1)
  }
})
