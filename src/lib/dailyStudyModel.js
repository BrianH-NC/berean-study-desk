export function overlaps(a, b) {
  if (!a || !b || a.book !== b.book || Number(a.chapter) !== Number(b.chapter)) return false
  const start = p => Number(p.verseStart || p.start) || 1
  const end = p => Number(p.verseEnd || p.end || p.verseStart || p.start) || Infinity
  return start(a) <= end(b) && start(b) <= end(a)
}
export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
}
export function addDays(day, count) {
  const date = new Date(`${day}T12:00:00`)
  date.setDate(date.getDate()+count)
  return localDay(date)
}
// A reading's date: its own (book plans built from a contents photo), else
// the plan's start plus its interval.
export function planItemDate(plan, item, index) { return item?.date || addDays(plan.start_date, index * plan.interval_days) }

export function planQueue(plans, today = localDay()) {
  return plans.filter(p=>!p.paused&&p.items?.[0]?.mcheyne!=='mcheyne-modified').flatMap(p=>(p.items||[]).map((item,index)=>({plan:p,item,index,date:planItemDate(p,item,index)})))
    .filter(row=>!row.plan.completed?.[row.index] && row.date<=today).sort((a,b)=>a.date.localeCompare(b.date))
}
export function pageAssignments(first, last, perDay) {
  if (![first,last,perDay].every(Number.isInteger) || first<1 || last<first || perDay<1 || last>100000) throw new Error('Enter valid page numbers and pages per reading.')
  const items=[]
  for(let start=first;start<=last;start+=perDay)items.push({label:`Pages ${start}–${Math.min(last,start+perDay-1)}`,start,end:Math.min(last,start+perDay-1)})
  if(items.length>1500)throw new Error('Use at most 1,500 readings per plan.')
  return items
}

// Where a plan stands today: its next unfinished reading (due or upcoming),
// how many readings are due and not done, and overall progress. Null once
// every reading is done.
export function planDue(plan, today = localDay()) {
  const items = plan.items || [], completed = plan.completed || {}
  let next = null, waiting = 0
  items.forEach((item, index) => {
    if (completed[index]) return
    const date = planItemDate(plan, item, index)
    if (date <= today) waiting++
    if (!next) next = { index, item, date }
  })
  if (!next) return null
  return { plan, next, waiting, done: Object.keys(completed).length, total: items.length }
}
