// Thin fetch wrappers around the theology-checker Edge Functions, matching
// theology-checker/index.html's exact calling convention (same headers, same
// action names, same payload shapes) rather than the Supabase client — these
// functions preserve the existing authenticated calling convention and keep
// provider keys server-side. New assessments use a versioned evidence contract.

import { authHeaders } from './functionAuth'
import { FRAMEWORK, ASSESSMENT_VERSION } from '../../supabase/functions/_shared/doctrineFramework.js'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const FUNCTIONS_BASE = SUPABASE_URL + '/functions/v1'

async function callFunction(name, body) {
  const res = await fetch(`${FUNCTIONS_BASE}/${name}`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(body),
  })
  const data = await res.json()
  if (!res.ok || data.error) {
    throw new Error(data.error || `${name} request failed (${res.status})`)
  }
  return data
}

// subject: { kind: 'book', title, authors, description, isbn } | { kind: 'person', name }
async function evidenceAssessment(body) {
  const result = await callFunction('theology-check', { ...body, framework: FRAMEWORK, assessmentVersion: ASSESSMENT_VERSION, mode: body.mode || 'quick' })
  if (result.details?.framework !== FRAMEWORK || result.details.assessmentVersion !== ASSESSMENT_VERSION || result.details.requestedMode !== (body.mode || 'quick') || !Array.isArray(result.details.findings)) {
    throw new Error('The evidence-based Doctrine Check function is not available yet. No assessment was saved.')
  }
  return result
}
export function assessSubject(subject) {
  return evidenceAssessment({ ...subject, action: 'assess' })
}

export function compareConfession(subject, confessionName, wideScope, evidence, mode = 'quick') {
  return evidenceAssessment({ ...subject, action: 'compareConfession', confessionName, wideScope, evidence, mode })
}

export async function askFollowup(checkContext, question) {
  const result = await callFunction('theology-check', { action: 'followup', checkContext, question })
  if (result.evidenceMode !== 'recorded-context-only') throw new Error('The evidence-aware follow-up function is not available yet.')
  return result
}

export function checksList(hiddenOnly = false, offset) {
  return callFunction('checks-api', { action: 'list', hiddenOnly, offset })
}

export function checksSetHidden(id, hidden) {
  return callFunction('checks-api', { action: 'setHidden', id, hidden })
}

export function checksInsert(row) {
  return callFunction('checks-api', { action: 'insert', row })
}

export function checksUpdate(id, values) {
  return callFunction('checks-api', { action: 'update', id, values })
}

export function listHolyShelfUnchecked() {
  return callFunction('checks-api', { action: 'listHolyShelfUnchecked' })
}

// Optional confessional comparisons. BFM2000 is no longer the primary framework.
export const CONFESSIONS = [
  { slug: 'bfm2000', name: 'Baptist Faith & Message 2000', wideScope: true },
  { slug: '1689', name: '1689 London Baptist Confession', wideScope: true },
  { slug: 'abstract1858', name: 'Abstract of Principles (1858)', wideScope: true },
  { slug: 'dort1619', name: 'Canons of Dort (1619)', wideScope: false },
  { slug: 'nh1833', name: 'New Hampshire Confession (1833)', wideScope: true },
  { slug: 'chicago1978', name: 'Chicago Statement on Biblical Inerrancy (1978)', wideScope: false },
  { slug: 'nicene', name: 'Nicene Creed', wideScope: false },
  { slug: 'danvers1987', name: 'Danvers Statement (1987)', wideScope: false },
]

// Maps the edge function's camelCase assessment response onto the DB's
// snake_case columns (see theology-checker/supabase/functions/theology-check).
export function mapAssessmentToRow(assessment) {
  return {
    assessment_details: assessment.details,
    verdict: assessment.verdict ?? null,
    summary: assessment.summary ?? null,
    strengths: assessment.strengths ?? [],
    concerns: assessment.concerns ?? [],
    denominational_note: assessment.denominationalNote ?? null,
    confidence: assessment.confidence ?? null,
    confidence_note: assessment.confidenceNote ?? null,
    creation_view: assessment.creationView ?? null,
    alternative_suggestion: assessment.alternativeSuggestion ?? null,
  }
}

// Runs a Doctrine Check for one Library book and saves it. Returns the new
// check's id and verdict. Used by the book page and by bulk checks.
export async function runBookCheck(book) {
  const assessment = await assessSubject({ kind: 'book', title: book.title, authors: book.author, isbn: book.isbn })
  const id = crypto.randomUUID()
  const row = {
    id, kind: 'book', isbn: book.isbn, title: book.title, authors: book.author, cover_url: book.cover_url,
    tags: [], is_wishlist: false, followups: [], confession_comparisons: {}, created_at: new Date().toISOString(),
    ...mapAssessmentToRow(assessment),
  }
  await checksInsert(row)
  return { id, isbn: book.isbn, verdict: row.verdict, assessment_details: row.assessment_details, created_at: row.created_at }
}
