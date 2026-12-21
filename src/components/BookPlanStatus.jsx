import { useEffect, useState } from 'react'
import './PlanDueRow.css'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { localDay, planDue } from '../lib/dailyStudyModel'
import PlanDueRow from './PlanDueRow'

// A book's reading plans on its page: the next reading with Mark done, or a
// line saying the plan is finished. Renders nothing for a book with no plan.
export default function BookPlanStatus({ bookId, refreshKey = 0 }) {
  const [plans, setPlans] = useState([])
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    supabase.from('reading_plans').select('*').eq('book_id', bookId).order('created_at').then(({ data, error: e }) => {
      if (!active) return
      if (e) setError('Your reading plan could not be loaded.'); else { setPlans(data || []); setError('') }
    })
    return () => { active = false }
  }, [bookId, refreshKey])
  if (error) return <section className="card mb-4" role="alert"><p>{error}</p></section>
  if (!plans.length) return null
  const today = localDay()
  return <section className="card mb-4 book-plan-status" aria-labelledby="book-plan-status-heading">
    <div className="flex items-center justify-between gap-3"><h2 id="book-plan-status-heading" className="text-lg font-semibold">Reading plan</h2><Link to="/reading-plans" className="text-sm">All plans</Link></div>
    {plans.map(plan => {
      const due = planDue(plan, today)
      if (!due) return <p key={plan.id} className="plan-due-done">{plan.title}: finished, all {plan.items?.length || 0} readings done.</p>
      if (plan.paused) return <p key={plan.id} className="plan-due-done">{plan.title} is paused. Resume it on <Link to="/reading-plans">Reading plans</Link>.</p>
      return <PlanDueRow key={plan.id} due={due} showTitle={plans.length > 1} onChange={row => setPlans(rows => rows.map(p => p.id === row.id ? row : p))} />
    })}
  </section>
}
