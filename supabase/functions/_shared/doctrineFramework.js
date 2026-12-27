// Shared, versioned contract. This module has no database or model dependencies.
export const FRAMEWORK = 'evangelical-baptist-v1'
export const LEGACY_FRAMEWORK = 'bfm2000-legacy'
export const FRAMEWORK_LABEL = 'Evangelical core · general Baptist perspective'
export const LEGACY_LABEL = 'Baptist Faith & Message 2000 (historical)'
export const CORE_TOPICS = ['scripture', 'trinity', 'christ', 'salvation', 'resurrection', 'christian-life', 'return-of-christ']
export const DISTINCTIVE_TOPICS = ['baptism', 'polity', 'other-secondary']
export const TOPIC_LABELS = {
  scripture: 'Scripture and its authority', trinity: 'God and the Trinity',
  christ: 'Person and work of Christ', salvation: 'Sin, grace and salvation',
  resurrection: 'Bodily resurrection', 'christian-life': 'Christian life and holiness',
  'return-of-christ': 'Return of Christ and judgment', baptism: 'Baptism',
  polity: 'Church polity', 'other-secondary': 'Other evangelical distinctives',
  origins: 'Creation and origins', comparison: 'Confessional comparison',
}
export const FRAMEWORK_EXPLANATION = 'The core assessment considers broadly shared historic evangelical beliefs: Scripture’s authority, the Trinity, Christ’s deity and humanity, his saving death and bodily resurrection, salvation by grace through faith, the call to holiness, and Christ’s return. It does not require agreement on every disputed evangelical doctrine.'
export const BAPTIST_EXPLANATION = 'The separate Baptist perspective generally favors baptism of professing believers (ordinarily by immersion) and autonomous local churches with congregational responsibility; Baptist churches vary in how elders and congregations share leadership. Congregational polity places final local responsibility with the congregation; elder-led churches emphasize elder oversight, which can coexist with congregational autonomy. Presbyterian polity links churches through assemblies of elders; episcopal polity emphasizes oversight by bishops. Infant baptism and these governance differences are distinctives, not automatic failures of evangelical orthodoxy.'
export const EVIDENCE_EXPLANATION = 'This check has no live access to books, sermons, or external research. Only quotations matched verbatim to supplied material are direct evidence. External excerpts and citations are supplied by the reader, not independently verified. AI interpretation and gaps are not proof of doctrinal error.'

const text = (v, max = 1500) => typeof v === 'string' ? v.trim().slice(0, max) : ''
export function evidenceInput(input = {}) {
  return {
    excerpt: text(input.excerpt, 12000),
    location: text(input.location, 300),
    externalExcerpt: text(input.externalExcerpt, 6000),
    externalCitation: text(input.externalCitation, 500),
  }
}
function exactExtract(value, source, limit = 1800) {
  const quote = text(value, limit)
  return quote && !quote.includes('[[excerpt boundary]]') && source.includes(quote) ? quote : ''
}
const statusSet = new Set(['alignment', 'concern', 'caution', 'distinctive', 'insufficient'])
const topLevelTopics = new Set([...CORE_TOPICS, ...DISTINCTIVE_TOPICS, 'origins'])

export function frameworkLabel(row) {
  if (row?.assessment_details?.framework === FRAMEWORK) return FRAMEWORK_LABEL
  if (row?.assessment_details?.framework) return 'Recorded framework: ' + row.assessment_details.framework
  return LEGACY_LABEL
}
export function isNewAssessment(row) {
  return row?.assessment_details?.framework === FRAMEWORK && Array.isArray(row.assessment_details.findings)
}

// Model-generated quotes/citations are not trusted. Accept only a literal
// substring of the input, echo user-supplied location/citation, never invent a
// new external source. Findings without support remain inference/gaps.
export function normalizeAssessment(raw, supplied, { comparisonName = '' } = {}) {
  const material = evidenceInput(supplied)
  const findings = []
  for (const item of (Array.isArray(raw?.findings) ? raw.findings.slice(0, 18) : [])) {
    if (!item || typeof item !== 'object') continue
    const topic = comparisonName ? 'comparison' : item.topic
    if (!comparisonName && !topLevelTopics.has(topic)) continue
    const claim = text(item.claim)
    if (!claim) continue
    const quote = exactExtract(item.quote, material.excerpt)
    const externalQuote = material.externalCitation ? exactExtract(item.externalQuote, material.externalExcerpt) : ''
    const interpretation = text(item.interpretation)
    const explanation = text(item.evidenceExplanation)
    let status = statusSet.has(item.status) ? item.status : 'insufficient'
    const distinctive = DISTINCTIVE_TOPICS.includes(topic)
    // External corroboration can illuminate theology but is not evidence that
    // the subject actually teaches it. Unsupported/model-only findings cannot
    // establish alignment or error; absence is not a negative verdict.
    if (!quote || !explanation) status = 'insufficient'
    else if (distinctive && status !== 'insufficient') status = 'distinctive'
    else if (!distinctive && status === 'distinctive') status = 'insufficient'
    if (topic === 'origins' && status !== 'insufficient') status = 'distinctive'
    const evidenceGap = [
      text(item.evidenceGap),
      item.quote && !quote ? 'The proposed quotation did not match the supplied material and was omitted.' : '',
      item.externalQuote && !externalQuote ? 'The proposed external quotation or its citation could not be matched and was omitted.' : '',
      !quote ? 'No direct quotation from the assessed material was available for this finding.' : '',
      quote && !explanation ? 'The response did not explain how the quotation supports the finding.' : '',
    ].filter(Boolean).join(' ')
    findings.push({ topic, status, claim, quotes: quote ? [{ text: quote, location: material.location || null }] : [],
      sources: externalQuote ? [{ citation: material.externalCitation, excerpt: externalQuote }] : [],
      interpretation, evidenceExplanation: quote && explanation ? explanation : '', evidenceGap })
  }
  // Make both Baptist distinctives visible even when material is silent.
  if (!comparisonName) for (const topic of ['baptism', 'polity']) {
    if (!findings.some(f => f.topic === topic)) findings.push({ topic, status: 'insufficient', claim: 'Position not established by the supplied material.', quotes: [], sources: [], interpretation: '', evidenceExplanation: '', evidenceGap: 'No direct evidence for this distinctive was recorded.' })
  }
  const core = findings.filter(f => comparisonName || CORE_TOPICS.includes(f.topic))
  const verdict = core.some(f => f.status === 'concern') ? 'Concern' : core.some(f => f.status === 'caution') ? 'Caution' : core.some(f => f.status === 'alignment') ? 'Sound' : 'Unable to Assess'
  const summary = verdict === 'Unable to Assess'
    ? 'The available material does not establish a supported verdict. Review the AI interpretations and evidence gaps below; absence of evidence is not evidence of doctrinal error.'
    : `The recorded findings support a ${verdict.toLowerCase()} assessment of the supplied material on the topics actually addressed. This is not a comprehensive judgment of the subject’s teaching; other topics may remain unassessed.`
  const details = { framework: FRAMEWORK, scope: comparisonName ? 'comparison' : 'core', ...(comparisonName ? { comparisonName } : {}), findings,
    sourceAccess: material.excerpt ? 'Reader-supplied excerpt only' : 'No assessed text supplied; model background knowledge only' }
  const creation = ['Young-Earth Creationist','Old-Earth Creationist','Intelligent Design','Evolution','Theistic Evolutionist'].includes(raw?.creationView) && findings.some(f => f.topic === 'origins' && f.quotes.length && f.evidenceExplanation) ? raw.creationView : 'Not Addressed / Unclear'
  return {
    verdict, summary, strengths: core.filter(f => f.status === 'alignment').map(f => f.claim),
    concerns: core.filter(f => ['concern', 'caution'].includes(f.status)).map(f => f.claim),
    denominationalNote: null, confidence: verdict === 'Unable to Assess' ? 'Low' : 'Medium',
    confidenceNote: 'Limited to supplied excerpts and AI interpretation; sources and the complete work have not been independently verified.',
    creationView: creation, alternativeSuggestion: null, details,
  }
}

export function assessmentContext(row) {
  return { label: row.title || row.name, verdict: row.verdict, summary: row.summary, strengths: row.strengths,
    concerns: row.concerns, denominationalNote: row.denominational_note, creationView: row.creation_view,
    framework: row.assessment_details?.framework || LEGACY_FRAMEWORK, details: row.assessment_details || null }
}

// Only prior verified-to-input extracts are available for a later comparison.
// Keep source locations intact for the case of a single supplied excerpt.
export function materialFromReport(row) {
  const findings = row?.assessment_details?.findings || []
  const quotes = [...new Map(findings.flatMap(f => f.quotes || []).map(q => [q.text, q])).values()]
  const sources = [...new Map(findings.flatMap(f => f.sources || []).filter(q => !q.url).map(q => [q.excerpt, q])).values()]
  return { excerpt: quotes.map(q => q.text).join('\n[[excerpt boundary]]\n'), location: quotes[0]?.location || '', externalExcerpt: sources.map(s => s.excerpt).join('\n[[excerpt boundary]]\n'), externalCitation: sources[0]?.citation || '' }
}

// Follow-ups cannot create new evidence. Only indexed, previously recorded
// findings supply quotations/citations, even if a model asks to add its own.
export function normalizeFollowup(raw, context) {
  const answer = text(raw?.interpretation, 4000)
  if (!answer) throw new Error('No follow-up interpretation returned.')
  const findings = context?.framework === FRAMEWORK && Array.isArray(context?.details?.findings) ? context.details.findings : []
  const indices = Array.isArray(raw.findingIndexes) ? [...new Set(raw.findingIndexes.filter(i=>Number.isInteger(i)&&i>=0&&i<findings.length))] : []
  const chosen = indices.map(i=>findings[i])
  const quotes = chosen.flatMap(f=>Array.isArray(f?.quotes)?f.quotes:[])
  const sources = chosen.flatMap(f=>Array.isArray(f?.sources)?f.sources:[])
  return { answer, evidenceMode:'recorded-context-only', evidence: { quotes, sources, gap: text(raw.evidenceGap) || 'No additional source material was retrieved.' } }
}

// The theological framework is unchanged. The newer assessment contract records
// the method independently, so v1 evidence-first and older BFM reports keep their
// original semantics. Old clients can still request the strict v1 contract.
export const ASSESSMENT_VERSION = 2
export const ASSESSMENT_MODES = [
  { id: 'quick', label: 'Quick Check', description: 'AI interpretation of known teachings. Fast, no excerpts required.' },
  { id: 'research', label: 'Research Check', description: 'Search public sources for the book or author, with citations. Uses additional AI/search credits.' },
  { id: 'textual', label: 'Textual Analysis', description: 'Evaluate a passage you supply, with literal quote matching.' },
]
export const MODE_EVIDENCE_EXPLANATION = 'Quick Check uses AI background knowledge, not source access. Research Check may retrieve public source snippets; citations support only the material actually returned. Textual Analysis matches reader-supplied quotations. External context is not a direct quotation from the assessed work. Missing evidence is never proof of error.'
export const modeLabel = mode => ASSESSMENT_MODES.find(m => m.id === mode)?.label || 'Evidence-first assessment (original)'
export function assessmentModeLabel(row) {
  if (!isNewAssessment(row)) return row?.assessment_details?.framework ? 'Recorded assessment (original framework)' : 'Historical BFM assessment'
  const d = row.assessment_details
  return d.assessmentVersion === ASSESSMENT_VERSION ? modeLabel(d.mode) : 'Evidence-first assessment (original)'
}
export function assessmentVerdictLabel(row) {
  const verdict = row?.verdict || 'Unable to Assess'
  const provisional = row?.assessment_details?.provisional === true || row?.assessment_provisional === 'true' || row?.assessment_provisional === true
  return provisional && !verdict.startsWith('Unable') ? verdict + ' · Preliminary' : verdict
}

// Quick/Research findings can inform a purchasing decision without a transcript.
// Never convert silence, low recognition, or a fabricated source into a finding.
export function normalizeModeAssessment(raw, supplied, { mode = 'quick', requestedMode = mode, researchStatus = '', researchSources = [], comparisonName = '' } = {}) {
  if (mode === 'textual') {
    const result = normalizeAssessment(raw, supplied, { comparisonName })
    result.details = { ...result.details, assessmentVersion: ASSESSMENT_VERSION, mode, requestedMode, provisional: false }
    return result
  }
  const available = new Map((mode === 'research' ? researchSources : []).map(source => [source.id, source]))
  const findings = []
  for (const item of (Array.isArray(raw?.findings) ? raw.findings.slice(0, 18) : [])) {
    if (!item || typeof item !== 'object') continue
    const topic = comparisonName ? 'comparison' : item.topic
    if (!comparisonName && !topLevelTopics.has(topic)) continue
    const claim = text(item.claim)
    if (!claim) continue
    const interpretation = text(item.interpretation)
    const explanation = text(item.evidenceExplanation)
    const sources = [...new Set(Array.isArray(item.sourceIds) ? item.sourceIds : [])].slice(0, 4).map(id => available.get(id)).filter(Boolean)
    let status = statusSet.has(item.status) ? item.status : 'insufficient'
    const identityKnown = item.knowledgeConfidence === 'medium' || item.knowledgeConfidence === 'high'
    const researched = sources.length > 0 && !!explanation
    // Sources alone are not a claim: only accept a finding if the response
    // explains the connection, or it makes a specific identified AI inference.
    const interpretable = identityKnown && !!interpretation
    if ((!researched && !interpretable) || !interpretation) status = 'insufficient'
    if (status !== 'insufficient' && (DISTINCTIVE_TOPICS.includes(topic) || topic === 'origins')) status = 'distinctive'
    else if (status === 'distinctive') status = 'insufficient'
    const basis = status === 'insufficient' ? 'insufficient' : researched ? 'research' : 'ai'
    const evidenceGap = [text(item.evidenceGap),
      basis === 'ai' ? 'AI background knowledge only; no source directly verified for this finding.' : '',
      basis === 'insufficient' ? 'The subject’s position is not established by the available information.' : '',
      basis === 'research' ? 'Public source snippets do not establish the contents of the entire work.' : '',
    ].filter(Boolean).join(' ')
    findings.push({ topic, claim, status, basis, quotes: [], sources: researched ? sources.map(({id: _id, ...source}) => source) : [],
      interpretation, evidenceExplanation: researched ? explanation : '', evidenceGap })
  }
  if (!comparisonName) for (const topic of ['baptism', 'polity']) {
    if (!findings.some(f => f.topic === topic)) findings.push({ topic, status: 'insufficient', basis: 'insufficient', claim: 'Position not established by the available information.', quotes: [], sources: [], interpretation: '', evidenceExplanation: '', evidenceGap: 'No reliable subject-specific information was available.' })
  }
  const core = findings.filter(f => comparisonName || CORE_TOPICS.includes(f.topic))
  const verdict = core.some(f => f.status === 'concern') ? 'Concern' : core.some(f => f.status === 'caution') ? 'Caution' : core.some(f => f.status === 'alignment') ? 'Sound' : 'Unable to Assess'
  const usingResearch = mode === 'research' && findings.some(f => f.sources.length > 0 && f.status !== 'insufficient')
  const effectiveMode = usingResearch ? 'research' : 'quick'
  const basisMessage = usingResearch ? 'Public research snippets and AI interpretation; the complete work was not examined.' : 'AI background knowledge only; no direct access to the work or verified external research.'
  const summaryFindings = core.filter(f => f.status === (verdict === 'Concern' ? 'concern' : verdict === 'Caution' ? 'caution' : 'alignment')).slice(0, 2)
  const summary = verdict === 'Unable to Assess'
    ? 'There is not enough reliable subject-specific information for a preliminary verdict. Missing information is not doctrinal error.'
    : 'Preliminary ' + verdict.toLowerCase() + ' assessment. ' + summaryFindings.map(f => f.claim.replace(/[.?!]+$/, '')).join(' · ') + '. Review the basis and limitations below.'
  const confidence = verdict === 'Unable to Assess' ? 'Low' : usingResearch && core.some(f => f.basis === 'research') ? 'Medium' : raw?.confidence === 'medium' && core.filter(f => f.status !== 'insufficient').length >= 2 ? 'Medium' : 'Low'
  const details = { framework: FRAMEWORK, assessmentVersion: ASSESSMENT_VERSION, mode: effectiveMode, requestedMode, provisional: true,
    scope: comparisonName ? 'comparison' : 'core', ...(comparisonName ? { comparisonName } : {}), findings,
    sourceAccess: basisMessage, ...(requestedMode === 'research' ? { researchStatus: usingResearch ? 'cited-sources' : researchStatus==='cited-sources'?'no-relevant-citations':researchStatus || 'no-relevant-citations' } : {}) }
  return { verdict, summary, strengths: core.filter(f => f.status === 'alignment').map(f => f.claim), concerns: core.filter(f => ['concern','caution'].includes(f.status)).map(f => f.claim),
    denominationalNote: null, confidence, confidenceNote: basisMessage + ' Confidence reflects the limited assessment, not certainty of doctrinal correctness.',
    creationView: ['Young-Earth Creationist','Old-Earth Creationist','Intelligent Design','Evolution','Theistic Evolutionist'].includes(raw?.creationView) && findings.some(f => f.topic === 'origins' && f.status === 'distinctive') ? raw.creationView : 'Not Addressed / Unclear',
    alternativeSuggestion: null, details }
}
