import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronRight } from 'lucide-react'
import { useAuth } from '../App'
import { saveOwned } from '../lib/dailyStudyData'
import { localDay } from '../lib/dailyStudyModel'
import { scriptureUrl } from '../lib/noteScripture'
import './PlanDueRow.css'

export function planReadingUrl(plan, item) {
  if (plan.kind === 'book') return plan.book_id ? `/reading/${plan.book_id}` : '/reading-plans'
  return item.readings ? '/reading-plans' : scriptureUrl(item)
}

function when(date, today) {
  if (date === today) return 'Today'
  const label = new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
  return date < today ? `Waiting since ${label}` : `Next: ${label}`
}

// One plan's next reading with a check to mark it done. `due` comes from
// planDue(); onChange receives the saved plan row.
export default function PlanDueRow({ due, onChange, showTitle = true }) {
  const user = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { plan, next, waiting, done, total } = due
  const today = localDay()
  async function markDone() {
    setBusy(true); setError('')
    try { onChange(await saveOwned('reading_plans', user.id, plan, { completed: { ...plan.completed, [next.index]: new Date().toISOString() } })) }
    catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  return <div className="plan-due">
    <button type="button" className="today-check" disabled={busy} aria-pressed="false" aria-label={`Mark read: ${next.item.label}`} onClick={markDone}>{busy && <Check size={14} strokeWidth={3} aria-hidden="true" />}</button>
    <Link to={planReadingUrl(plan, next.item)} className="plan-due-link">
      <span>
        {showTitle && <span className="plan-due-title">{plan.title}</span>}
        <strong>{next.item.label}</strong>
        <small>{when(next.date, today)}{waiting > 1 ? ` · ${waiting} readings waiting` : ''} · {done} of {total} done</small>
      </span>
      <ChevronRight size={18} aria-hidden="true" />
    </Link>
    {error && <p role="alert" className="plan-due-error">{error}</p>}
  </div>
}
