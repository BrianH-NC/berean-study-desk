// Renders a study's content blocks in the reader. Questions and journal prompts get a writing box
// whose answer is saved with the study.
import { useEffect, useRef, useState } from 'react'
import { responseKey } from '../lib/studyModel'

import { StudyInline as Inline } from './StudyReferences'
export { Inline }

// A source's own number is a label, not a link back to itself. Any further
// numbered citations, Scripture references, or URLs in that entry stay live.
function ReferenceEntry({text}){
  const value=String(text??'')
  const match=value.match(/^(\s*(?:\*{1,2})?(?:\[\d{1,4}\]|\d{1,4}[.)])(?:\*{1,2})?\s*)/)
  return match?<><Inline text={match[0]} citations={false}/><Inline text={value.slice(match[0].length)}/></>:<Inline text={value}/>
}

function Answer({ id, value, onSave, label, rows = 4 }) {
  const [text, setText] = useState(value || '')
  const [state, setState] = useState('')
  const timer = useRef(null), latest = useRef(text), saver = useRef(onSave)
  useEffect(() => { saver.current = onSave }, [onSave])
  useEffect(() => { if (!timer.current) setText(value || '') }, [value])
  // Leaving the page saves what was typed in the last second.
  useEffect(() => () => { if (timer.current) { clearTimeout(timer.current); void saver.current(latest.current) } }, [])
  function change(v) {
    setText(v); latest.current = v; setState('')
    clearTimeout(timer.current)
    timer.current = setTimeout(async () => { timer.current = null; setState('Saving…'); try { await saver.current(v); setState('Saved') } catch { setState('Not saved. Keep this tab open and try again.') } }, 900)
  }
  return <div className="sd-answer">
    <textarea id={id} aria-label={label} rows={rows} value={text} onChange={e => change(e.target.value)} placeholder="Write here…" />
    <span className="sd-saved" aria-live="polite">{state}</span>
  </div>
}

export function StudyBlock({ block: b, section, index, responses = {}, onAnswer }) {
  const key = responseKey(section.id, index)
  const save = onAnswer ? value => onAnswer(key, value) : null
  switch (b.type) {
    case 'p': return <p className={`sd-p${b.small ? ' is-small' : ''}${b.italic ? ' is-italic' : ''}`}><Inline text={b.text} /></p>
    case 'h': return <><h3 className="sd-h"><Inline text={b.text} /></h3>{b.write && save && <Answer id={`a-${key}`} label={b.text} value={responses[key]} onSave={save} rows={6} />}</>
    case 'quote': return <blockquote className="sd-quote"><p><Inline text={b.text} /></p>{b.ref && <cite><Inline text={b.ref}/></cite>}</blockquote>
    case 'callout': return <aside className="sd-callout">{b.title && <h4><Inline text={b.title}/></h4>}{String(b.text || '').split('\n').map((t, i) => <p key={i}><Inline text={t} /></p>)}</aside>
    case 'cards': return <figure className="sd-figure"><div className="sd-cards">{b.title && <h4><Inline text={b.title}/></h4>}{(b.items || []).map((it, i) => <div key={i} className="sd-card">{it.label && <strong><Inline text={it.label}/></strong>}{it.text && <span><Inline text={it.text} /></span>}</div>)}</div>{b.caption && <figcaption><Inline text={b.caption}/></figcaption>}</figure>
    case 'figure': return <figure className="sd-figure sd-illustration">{b.image?.src ? <img src={b.image.src} width={b.image.width} height={b.image.height} alt={b.alt || 'Illustration'} loading="lazy" decoding="async" /> : <p className="sd-muted"><Inline text={b.alt}/></p>}{b.caption && <figcaption><Inline text={b.caption}/></figcaption>}</figure>
    case 'table': return <figure className="sd-figure">{b.title && <h4 className="sd-table-title"><Inline text={b.title}/></h4>}<div className="sd-table-wrap"><table className="sd-table">{b.header && <thead><tr>{b.header.map((h, i) => <th key={i} scope="col"><Inline text={h} /></th>)}</tr></thead>}<tbody>{(b.rows || []).map((r, i) => <tr key={i}>{r.map((c, j) => j === 0 ? <th key={j} scope="row"><Inline text={c} /></th> : <td key={j}><Inline text={c} /></td>)}</tr>)}</tbody></table></div>{b.caption && <figcaption><Inline text={b.caption}/></figcaption>}</figure>
    case 'question': return <div className="sd-question"><p><span className="sd-qn">{b.n ? `${b.n}.` : '•'}</span> <Inline text={b.text} /></p>{save && <Answer id={`a-${key}`} label={`Question ${b.n || ''}: ${b.text}`} value={responses[key]} onSave={save} />}</div>
    case 'prompt': return <div className="sd-question is-prompt"><h3 className="sd-h"><Inline text={b.text}/></h3>{save && <Answer id={`a-${key}`} label={b.text} value={responses[key]} onSave={save} rows={6} />}</div>
    case 'ref': return <p className="sd-p is-small"><ReferenceEntry text={b.text}/></p>
    case 'refs': return <ol className="sd-refs">{(b.items || []).map((r, i) => <li key={i}><ReferenceEntry text={r}/></li>)}</ol>
    case 'glossary': return <dl className="sd-glossary">{(b.items || []).map((g, i) => <div key={i}><dt><Inline text={g.term}/></dt><dd><Inline text={g.def} /></dd></div>)}</dl>
    default: return b.text ? <p className="sd-p"><Inline text={b.text} /></p> : null
  }
}
