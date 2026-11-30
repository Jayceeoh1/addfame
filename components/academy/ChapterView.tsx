'use client'
// Un capitol de lecție (Academy): text cu subtitluri, imagini, checklist bifabil, casete „Tip”, citat și buton.
// Folosit în lecția creatorului și în previzualizarea din admin.
import { useState } from 'react'
import Link from 'next/link'
import { parseBody, type AcademyStep, type BodyBlock } from '@/lib/academy'

type Chapter = Extract<AcademyStep, { type: 'chapter' }>

export function LessonText({ text }: { text: string }) {
  const blocks = parseBody(text)
  return (<>
    {blocks.map((b: BodyBlock, k) => {
      const parts = (pp: BodyBlock['parts'][number]) => pp.map((s, n) => s.bold ? <b key={n}>{s.text}</b> : <span key={n}>{s.text}</span>)
      if (b.kind === 'h') return <h3 key={k} className="ach-h3">{parts(b.parts[0])}</h3>
      if (b.kind === 'list') return <ul key={k} className="al-list">{b.parts.map((pp, j) => <li key={j}>{parts(pp)}</li>)}</ul>
      if (b.kind === 'note') return <p key={k} className="ach-note">{parts(b.parts[0])}</p>
      return <p key={k}>{parts(b.parts[0])}</p>
    })}
  </>)
}

function Img({ url, caption, tone }: { url: string; caption?: string; tone?: string }) {
  return (
    <figure className="ach-fig">
      <img src={url} alt={caption || ''} loading="lazy" />
      {(caption || tone) && <figcaption className={tone ? `ach-tone ${tone}` : undefined}>{tone === 'good' ? 'Așa da' : tone === 'bad' ? 'Așa nu' : ''}{tone && caption ? ' · ' : ''}{caption}</figcaption>}
    </figure>
  )
}

function Checklist({ title, items, homework }: { title?: string; items: string[]; homework?: boolean }) {
  const [on, setOn] = useState<Record<number, boolean>>({})
  const done = items.filter((_, k) => on[k]).length
  return (
    <div className={`ach-check ${homework ? 'hw' : ''}`}>
      <div className="ach-check-h"><b>{title || (homework ? 'Ce ai de făcut' : 'Checklist rapid')}</b><span>{done}/{items.length}</span></div>
      {items.map((it, k) => (
        <label key={k}>
          <input type="checkbox" checked={!!on[k]} onChange={e => setOn(o => ({ ...o, [k]: e.target.checked }))} />
          <span>{it}</span>
        </label>
      ))}
    </div>
  )
}

export default function ChapterView({ step, n, total }: { step: Chapter; n: number; total: number }) {
  return (
    <article className="ach">
      <span className="ach-label">{step.label || `Capitolul ${n} din ${total}`}</span>
      <h2 className="al-h2">{step.title}</h2>
      {step.lead && <p className="ach-lead">{step.lead}</p>}
      {step.blocks.map((b, k) => {
        switch (b.k) {
          case 'text': return <div key={k} className="ach-text"><LessonText text={b.text} /></div>
          case 'image': return <Img key={k} {...b} />
          case 'images': return <div key={k} className="ach-imgs">{b.items.map((x, j) => <Img key={j} {...x} />)}</div>
          case 'checklist': return <Checklist key={k} title={b.title} items={b.items} homework={b.homework} />
          case 'tip': return (
            <div key={k} className="ach-tip">
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V17h5v-1.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" /></svg>
              <div>{b.title && <b>{b.title}</b>}<LessonText text={b.text} /></div>
            </div>
          )
          case 'quote': return <blockquote key={k} className="ach-quote">{b.text}</blockquote>
          case 'cta': return (
            <div key={k} className="ach-cta">
              {b.href.startsWith('/') ? <Link href={b.href} className="al-btn">{b.label}</Link> : <a href={b.href} target="_blank" rel="noopener noreferrer" className="al-btn">{b.label}</a>}
              {b.note && <span className="ac-muted">{b.note}</span>}
            </div>
          )
          default: return null
        }
      })}
    </article>
  )
}

export const CHAPTER_CSS = `
.ach { background: #fff; border: 1px solid #e8e5f3; border-radius: 24px; padding: clamp(20px, 4vw, 36px); display: flex; flex-direction: column; gap: 16px; }
.ach-label { font-size: 12px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: #5b2fd0; }
.ach-lead { font-size: 18px; line-height: 1.55; color: #3d3a63; max-width: 65ch; }
.ach-text { display: flex; flex-direction: column; gap: 12px; font-size: 16px; line-height: 1.65; color: #2a2850; }
.ach-text p { max-width: 68ch; margin: 0; }
.ach-text b { color: #14123a; }
.ach-h3 { font-size: 20px; font-weight: 800; line-height: 1.3; margin-top: 6px !important; }
.ach-note { background: #f6f4fb; border-radius: 14px; padding: 14px 16px; color: #2a2850; }
.ach-fig { margin: 0; display: flex; flex-direction: column; gap: 8px; }
.ach-fig img { width: 100%; height: auto; border-radius: 16px; display: block; background: #f3f1fa; }
.ach-fig figcaption { font-size: 13px; color: #5d5a80; text-align: center; }
.ach-tone { font-weight: 800; text-align: left !important; }
.ach-tone.good { color: #0f6b37 !important; } .ach-tone.bad { color: #a3261b !important; }
.ach-imgs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
@media (max-width: 560px) { .ach-imgs { grid-template-columns: 1fr; } }
.ach-check { background: #efeaff; border-radius: 18px; padding: 16px 18px; display: flex; flex-direction: column; gap: 6px; }
.ach-check.hw { background: #f6f4fb; border: 1.5px solid #d9ccff; }
.ach-check-h { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 4px; }
.ach-check-h b { font-size: 15px; } .ach-check-h span { font-size: 13px; font-weight: 800; color: #5b2fd0; font-variant-numeric: tabular-nums; }
.ach-check label { display: flex; gap: 12px; align-items: center; min-height: 44px; font-size: 15px; line-height: 1.4; color: #2c2950; cursor: pointer; }
.ach-check input { width: 20px; height: 20px; accent-color: #5b2fd0; flex: none; }
.ach-check input:checked + span { color: #6b6890; text-decoration: line-through; }
.ach-tip { background: #fff6e9; border-radius: 16px; padding: 16px 18px; display: flex; gap: 12px; align-items: flex-start; color: #4a2c00; }
.ach-tip svg { flex: none; color: #b45309; margin-top: 2px; }
.ach-tip > div { display: flex; flex-direction: column; gap: 6px; font-size: 15px; line-height: 1.55; }
.ach-tip p { margin: 0; }
.ach-quote { margin: 0; background: #2a1673; color: #fff; border-radius: 18px; padding: 22px 24px; font-family: var(--font-display, system-ui), system-ui, sans-serif; font-weight: 800; font-size: clamp(19px, 2.6vw, 24px); line-height: 1.3; letter-spacing: -0.01em; }
.ach-cta { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
`
