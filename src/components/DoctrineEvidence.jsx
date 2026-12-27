import { TOPIC_LABELS, DISTINCTIVE_TOPICS, FRAMEWORK_EXPLANATION, BAPTIST_EXPLANATION, EVIDENCE_EXPLANATION, MODE_EVIDENCE_EXPLANATION, ASSESSMENT_MODES, ASSESSMENT_VERSION, modeLabel } from '../../supabase/functions/_shared/doctrineFramework.js'

const STATUS = { alignment: 'Alignment', concern: 'Core concern', caution: 'Needs clarification', distinctive: 'Distinctive', insufficient: 'Insufficient evidence' }

export function FrameworkDescription() {
  return <div className="doctrine-framework"><strong>Analysis framework: Evangelical core + Baptist perspective</strong><p>{FRAMEWORK_EXPLANATION}</p><details><summary>How Baptist distinctives and evidence are handled</summary><p>{BAPTIST_EXPLANATION}</p><p>{MODE_EVIDENCE_EXPLANATION}</p><p>Compare the Baptist Faith &amp; Message 2000 or another confession separately, if desired. Creation and origins are informational.</p></details></div>
}

export function AssessmentModePicker({ value = 'quick', onChange, disabled = false, name = 'assessment-mode' }) {
  return <fieldset className="doctrine-mode-picker" disabled={disabled}><legend>Assessment level</legend>
    {ASSESSMENT_MODES.map(m=><label key={m.id} className={'doctrine-mode-option'+(value===m.id?' selected':'')}>
      <input type="radio" name={name} value={m.id} checked={value===m.id} onChange={()=>onChange(m.id)}/>
      <span><strong>{m.label}{m.id==='quick'?' (default)':''}</strong><small>{m.description}</small></span>
    </label>)}
  </fieldset>
}

export function EvidenceFields({ value, onChange, disabled, expanded = false }) {
  const field = (key, label, maxLength, multiline = false) => <label className="field" htmlFor={'evidence-'+key}><span>{label}</span>{multiline ? <textarea id={'evidence-'+key} className="input" rows={4} maxLength={maxLength} value={value[key] || ''} disabled={disabled} onChange={e=>onChange({...value,[key]:e.target.value})}/> : <input id={'evidence-'+key} className="input" maxLength={maxLength} value={value[key] || ''} disabled={disabled} onChange={e=>onChange({...value,[key]:e.target.value})}/>}</label>
  return <details className="doctrine-evidence-input" open={expanded || undefined}><summary>Textual Analysis — supplied evidence</summary>
    <p>Paste an excerpt from the work or teaching you want assessed. This mode evaluates only the supplied material. Use Quick Check or Research Check if you do not have an excerpt.</p>
    <p className="card-meta">Only submit material you can share. Matched quotations and their citations may be stored in the shared Doctrine Check report, visible to signed-in users.</p>
    {field('excerpt','Assessed material — exact excerpt',12000,true)}
    {field('location','Excerpt location (page, chapter, timestamp, if known)',300)}
    {field('externalCitation','External source citation (author, title, location or URL)',500)}
    {field('externalExcerpt','Exact excerpt from external source (optional supporting context)',6000,true)}
  </details>
}

export function SupportingSource({ source }) {
  // Existing user-supplied citations have no URL/provenance. Only API-native
  // web citations receive links and a separate research provenance label.
  let safeUrl = ''
  if(source.provenance==='web-search' && source.url) try { const u=new URL(source.url); if(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password)safeUrl=u.href } catch { /* Invalid stored URL is plain text. */ }
  return <div><blockquote>“{source.excerpt}”</blockquote><small>{safeUrl ? <a href={safeUrl} target="_blank" rel="noopener noreferrer">{source.citation}</a>:source.citation} · {safeUrl?'Retrieved public web snippet, not a full-work quotation':'Reader-supplied citation, not independently verified'}</small></div>
}

function Finding({ finding, comparison }) {
  const label = STATUS[finding.status] || 'Recorded finding'
  return <article className="doctrine-finding">
    <div className="doctrine-finding-heading"><h4>{TOPIC_LABELS[finding.topic] || finding.topic}</h4><span className="tag tag-neutral">{comparison && finding.status==='concern'?'Comparison concern':label}{finding.basis==='ai'?' · AI inference':finding.basis==='research'?' · public research':''}</span></div>
    <p><strong>{finding.status==='insufficient'?'Unestablished: ':''}{finding.claim}</strong></p>
    <dl>
      <dt>Direct quotation from assessed material</dt>
      <dd>{finding.quotes?.length ? finding.quotes.map((q,i)=><blockquote key={i}>“{q.text}”<small>{q.location || 'Location not supplied'} · Matched to reader-supplied excerpt</small></blockquote>) : 'None available.'}</dd>
      <dt>External supporting sources</dt>
      <dd>{finding.sources?.length ? finding.sources.map((q,i)=><SupportingSource key={i} source={q}/>) : 'No supporting source recorded.'}</dd>
      <dt>AI interpretation / inference</dt>
      <dd>{finding.interpretation || 'No interpretation recorded.'}{finding.evidenceExplanation&&<p><strong>How the evidence supports this:</strong> {finding.evidenceExplanation}</p>}</dd>
      <dt>Missing or insufficient evidence</dt>
      <dd>{finding.evidenceGap || 'No specific gap recorded; the assessment remains limited to the stated source access.'}</dd>
    </dl>
  </article>
}
export function EvidenceFindings({ details, comparison = false }) {
  const findings = Array.isArray(details?.findings) ? details.findings : []
  const distinctives = findings.filter(f=>DISTINCTIVE_TOPICS.includes(f.topic))
  const core = findings.filter(f=>!DISTINCTIVE_TOPICS.includes(f.topic)&&f.topic!=='origins')
  const origins = findings.filter(f=>f.topic==='origins')
  const versioned = details?.assessmentVersion===ASSESSMENT_VERSION
  return <section className="doctrine-analysis doctrine-evidence">
    {versioned&&<div className="doctrine-mode-report"><span className="tag tag-neutral">{modeLabel(details.mode)}</span>{details.provisional&&<span className="tag tag-neutral">Preliminary</span>}{details.requestedMode==='research'&&details.mode!=='research'&&<p role="status">Research did not yield usable cited evidence. This is a Quick Check fallback; no web sources are claimed. You can try Research Check again.</p>}</div>}
    <p className="card-meta">{details?.sourceAccess ? details.sourceAccess + ' ' : ''}{versioned?MODE_EVIDENCE_EXPLANATION:EVIDENCE_EXPLANATION}</p>
    <h3>{comparison?'Comparison findings':'Core evangelical findings'}</h3>
    {core.length ? core.map((f,i)=><Finding key={i} finding={f} comparison={comparison}/>) : <p>No supported findings recorded.</p>}
    {!comparison&&<><h3>Baptist perspective &amp; evangelical distinctives</h3><p>{BAPTIST_EXPLANATION}</p>{distinctives.map((f,i)=><Finding key={i} finding={f}/>)}{origins.length>0&&<><h3>Creation &amp; origins (informational)</h3>{origins.map((f,i)=><Finding key={i} finding={f}/>)}</>}</>}
  </section>
}
