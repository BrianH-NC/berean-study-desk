import { TOPIC_LABELS, DISTINCTIVE_TOPICS, FRAMEWORK_EXPLANATION, BAPTIST_EXPLANATION, EVIDENCE_EXPLANATION } from '../../supabase/functions/_shared/doctrineFramework.js'

const STATUS = { alignment: 'Alignment', concern: 'Core concern', caution: 'Needs clarification', distinctive: 'Distinctive', insufficient: 'Insufficient evidence' }

export function FrameworkDescription() {
  return <div className="doctrine-framework"><strong>Analysis framework: Evangelical core + Baptist perspective</strong><p>{FRAMEWORK_EXPLANATION}</p><details><summary>How Baptist distinctives and evidence are handled</summary><p>{BAPTIST_EXPLANATION}</p><p>{EVIDENCE_EXPLANATION}</p><p>Compare the Baptist Faith &amp; Message 2000 or another confession separately, if desired. Creation and origins are informational.</p></details></div>
}

export function EvidenceFields({ value, onChange, disabled }) {
  const field = (key, label, maxLength, multiline = false) => <label className="field" htmlFor={'evidence-'+key}><span>{label}</span>{multiline ? <textarea id={'evidence-'+key} className="input" rows={4} maxLength={maxLength} value={value[key] || ''} disabled={disabled} onChange={e=>onChange({...value,[key]:e.target.value})}/> : <input id={'evidence-'+key} className="input" maxLength={maxLength} value={value[key] || ''} disabled={disabled} onChange={e=>onChange({...value,[key]:e.target.value})}/>}</label>
  return <details className="doctrine-evidence-input"><summary>Supply evidence (optional)</summary>
    <p>Paste a short excerpt from the work or teaching you are assessing. Without assessed text, the result will be an AI-assisted inquiry with an insufficient-evidence verdict. We do not retrieve or read the book automatically.</p>
    <p className="card-meta">Only submit material you can share. Matched quotations and their citations may be stored in the shared Doctrine Check report, visible to signed-in users.</p>
    {field('excerpt','Assessed material — exact excerpt',12000,true)}
    {field('location','Excerpt location (page, chapter, timestamp, if known)',300)}
    {field('externalCitation','External source citation (author, title, location or URL)',500)}
    {field('externalExcerpt','Exact excerpt from external source (optional supporting context)',6000,true)}
  </details>
}

function Finding({ finding, comparison }) {
  const label = STATUS[finding.status] || 'Recorded finding'
  return <article className="doctrine-finding">
    <div className="doctrine-finding-heading"><h4>{TOPIC_LABELS[finding.topic] || finding.topic}</h4><span className="tag tag-neutral">{comparison && finding.status==='concern'?'Comparison concern':label}</span></div>
    <p><strong>{finding.status==='insufficient'?'Unestablished: ':''}{finding.claim}</strong></p>
    <dl>
      <dt>Direct quotation from assessed material</dt>
      <dd>{finding.quotes?.length ? finding.quotes.map((q,i)=><blockquote key={i}>“{q.text}”<small>{q.location || 'Location not supplied'} · Matched to reader-supplied excerpt</small></blockquote>) : 'None available.'}</dd>
      <dt>External supporting sources</dt>
      <dd>{finding.sources?.length ? finding.sources.map((q,i)=><div key={i}><blockquote>“{q.excerpt}”</blockquote><small>{q.citation} · Reader-supplied citation, not independently verified</small></div>) : 'No verified external source supplied.'}</dd>
      <dt>AI interpretation / inference</dt>
      <dd>{finding.interpretation || 'No interpretation recorded.'}{finding.evidenceExplanation&&<p><strong>How the evidence supports this:</strong> {finding.evidenceExplanation}</p>}</dd>
      <dt>Missing or insufficient evidence</dt>
      <dd>{finding.evidenceGap || 'No specific gap recorded; the view is limited to the supplied text.'}</dd>
    </dl>
  </article>
}
export function EvidenceFindings({ details, comparison = false }) {
  const findings = Array.isArray(details?.findings) ? details.findings : []
  const distinctives = findings.filter(f=>DISTINCTIVE_TOPICS.includes(f.topic))
  const core = findings.filter(f=>!DISTINCTIVE_TOPICS.includes(f.topic)&&f.topic!=='origins')
  const origins = findings.filter(f=>f.topic==='origins')
  return <section className="doctrine-analysis doctrine-evidence">
    <p className="card-meta">{details?.sourceAccess ? details.sourceAccess + '. ' : ''}{EVIDENCE_EXPLANATION}</p>
    <h3>{comparison?'Comparison findings':'Core evangelical findings'}</h3>
    {core.length ? core.map((f,i)=><Finding key={i} finding={f} comparison={comparison}/>) : <p>No supported findings recorded.</p>}
    {!comparison&&<><h3>Baptist perspective &amp; evangelical distinctives</h3><p>{BAPTIST_EXPLANATION}</p>{distinctives.map((f,i)=><Finding key={i} finding={f}/>)}{origins.length>0&&<><h3>Creation &amp; origins (informational)</h3>{origins.map((f,i)=><Finding key={i} finding={f}/>)}</>}</>}
  </section>
}
