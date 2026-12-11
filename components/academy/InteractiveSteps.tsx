'use client'
// Pașii interactivi dintre capitolele unei lecții: întrebare rapidă, „care e mai bun?”, joc de sortare,
// calculatorul de engagement și roata de hook-uri. Plus confetti-ul pentru răspunsurile bune.
import { useEffect, useMemo, useState } from 'react'
import type { AcademyStep } from '@/lib/academy'

const LETTERS = ['A', 'B', 'C', 'D']

/** Confetti scurt, fără librării. `burst` crește la fiecare răspuns bun. */
export function Confetti({ burst }: { burst: number }) {
  const [on, setOn] = useState(0)
  useEffect(() => {
    if (!burst) return
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    setOn(burst)
    const t = setTimeout(() => setOn(0), 1400)
    return () => clearTimeout(t)
  }, [burst])
  const bits = useMemo(() => Array.from({ length: 34 }, (_, k) => ({
    left: Math.round(Math.random() * 100),
    delay: Math.round(Math.random() * 180),
    dur: 900 + Math.round(Math.random() * 500),
    rot: Math.round(Math.random() * 720 - 360),
    drift: Math.round(Math.random() * 120 - 60),
    color: ['#5a35e6', '#b9ff66', '#ffd166', '#ff7ab6', '#22c8f0', '#1f9d6b'][k % 6],
    w: 6 + (k % 3) * 3,
  })), [on]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!on) return null
  return (
    <div className="ix-confetti" aria-hidden="true">
      {bits.map((b, k) => (
        <i key={k} style={{ left: `${b.left}%`, background: b.color, width: b.w, height: b.w * 1.6, animationDelay: `${b.delay}ms`, animationDuration: `${b.dur}ms`, ['--rot' as any]: `${b.rot}deg`, ['--dx' as any]: `${b.drift}px` }} />
      ))}
    </div>
  )
}

type Done = (ok: boolean) => void

function Badge({ children, tone = 'v' }: { children: React.ReactNode; tone?: 'v' | 'b' | 'g' | 'y' }) {
  return <span className={`ix-badge ${tone}`}>{children}</span>
}

function Feedback({ ok, title, text }: { ok: boolean; title: string; text?: string }) {
  return (
    <div className={`ix-fb ${ok ? 'ok' : 'bad'}`} role="status">
      <span className="ix-fb-i" aria-hidden="true">{ok ? '🎉' : '💡'}</span>
      <div><b>{title}</b>{text && <span>{text}</span>}</div>
    </div>
  )
}

export function QuizStep({ step, onDone }: { step: Extract<AcademyStep, { type: 'quiz' }>; onDone: Done }) {
  const [pick, setPick] = useState<number | null>(null)
  const ok = pick === step.correct
  return (
    <div className="ix">
      <Badge tone="y">⚡ {step.label || 'Întrebare rapidă'}</Badge>
      <h2 className="ix-h">{step.q}</h2>
      <div className="ix-opts">
        {step.options.map((o, k) => {
          const cls = pick === null ? '' : k === step.correct ? 'ok' : k === pick ? 'bad' : 'dim'
          return (
            <button key={k} type="button" className={`ix-opt ${cls}`} disabled={pick !== null} style={{ animationDelay: `${k * 60}ms` }}
              onClick={() => { setPick(k); onDone(k === step.correct) }}>
              <b>{LETTERS[k]}</b><span>{o}</span>
            </button>
          )
        })}
      </div>
      {pick !== null && <Feedback ok={ok} title={ok ? 'Corect!' : `Aproape. Răspunsul bun e ${LETTERS[step.correct]}.`} text={step.explain} />}
      {pick === null && <p className="ix-hint">Nu se notează. Răspunde din instinct.</p>}
    </div>
  )
}

export function ChooseStep({ step, onDone }: { step: Extract<AcademyStep, { type: 'choose' }>; onDone: Done }) {
  const [picked, setPicked] = useState<'a' | 'b' | null>(null)
  return (
    <div className="ix">
      <Badge tone="b">🤔 Care e mai bun?</Badge>
      <h2 className="ix-h">{step.prompt}</h2>
      <div className="ix-vs">
        {(['a', 'b'] as const).map((k, idx) => {
          const better = step.better === k
          const cls = picked ? (better ? 'ok' : picked === k ? 'bad' : 'dim') : ''
          return (
            <button key={k} type="button" className={`ix-card ${cls}`} onClick={() => { if (!picked) { setPicked(k); onDone(better) } }} disabled={!!picked} style={{ animationDelay: `${idx * 80}ms` }}>
              <span className="ix-card-h"><span>Varianta {LETTERS[idx]}</span>{picked && <em>{better ? '✓ Mai bună' : 'Mai slabă'}</em>}</span>
              <span className="ix-card-t">{step[k]}</span>
            </button>
          )
        })}
      </div>
      {picked && <Feedback ok={picked === step.better} title={picked === step.better ? 'Exact!' : `Mai degrabă varianta ${step.better === 'a' ? 'A' : 'B'}.`} text={step.explain} />}
      {!picked && <p className="ix-hint">Atinge varianta pe care o alegi.</p>}
    </div>
  )
}

export function SortStep({ step, onDone }: { step: Extract<AcademyStep, { type: 'sort' }>; onDone: Done }) {
  // ordine amestecată, stabilă pentru pas
  const order = useMemo(() => step.items.map((_, k) => k).sort(() => Math.random() - 0.5), [step])
  const [placed, setPlaced] = useState<Record<number, 'left' | 'right'>>({})
  const [wrong, setWrong] = useState<number | null>(null)
  const [mistakes, setMistakes] = useState(0)
  const left = order.filter(k => !(k in placed))
  const cur = left[0]
  const finished = left.length === 0

  function put(side: 'left' | 'right') {
    if (cur === undefined) return
    if (step.items[cur].side === side) {
      const nx = { ...placed, [cur]: side }
      setPlaced(nx); setWrong(null)
      if (Object.keys(nx).length === step.items.length) onDone(mistakes === 0)
    } else {
      setWrong(cur); setMistakes(m => m + 1)
      setTimeout(() => setWrong(null), 600)
    }
  }

  const col = (side: 'left' | 'right') => order.filter(k => placed[k] === side)
  return (
    <div className="ix">
      <Badge tone="g">🧩 Joc de sortare</Badge>
      <h2 className="ix-h">{step.prompt}</h2>
      {!finished ? (
        <div className="ix-sort-cur">
          <span className="ix-k">{Object.keys(placed).length + 1} din {step.items.length}</span>
          <div key={cur} className={`ix-chipcard ${wrong === cur ? 'shake' : ''}`}>{step.items[cur].text}</div>
          <div className="ix-sort-btns">
            <button type="button" className="ix-bin l" onClick={() => put('left')}>← {step.left}</button>
            <button type="button" className="ix-bin r" onClick={() => put('right')}>{step.right} →</button>
          </div>
        </div>
      ) : (
        <Feedback ok={mistakes === 0} title={mistakes === 0 ? 'Perfect, toate din prima!' : `Gata! Ai avut ${mistakes} ${mistakes === 1 ? 'greșeală' : 'greșeli'} pe drum.`} text={step.explain} />
      )}
      <div className="ix-cols">
        {(['left', 'right'] as const).map(side => (
          <div key={side} className={`ix-col ${side}`}>
            <b>{side === 'left' ? step.left : step.right}</b>
            {col(side).map(k => <span key={k} className="ix-pill">{step.items[k].text}</span>)}
            {col(side).length === 0 && <i>nimic încă</i>}
          </div>
        ))}
      </div>
    </div>
  )
}

export function CalcStep({ step }: { step: Extract<AcademyStep, { type: 'calc' }> }) {
  const [f, setF] = useState('10000')
  const [e, setE] = useState('600')
  const [r, setR] = useState('')
  const num = (v: string) => Math.max(0, Number(String(v).replace(/[^\d]/g, '')) || 0)
  const F = num(f), E = num(e), R = num(r)
  const er = F ? E / F * 100 : 0
  const err = R ? E / R * 100 : 0
  const level = er >= 6 ? { t: 'Foarte bun', c: 'g', d: 'Comunitatea ta reacționează mult. Arată asta în Creator Guide.' }
    : er >= 3 ? { t: 'Bun', c: 'y', d: 'O rată sănătoasă. Hook-uri mai puternice și CTA-uri clare o pot crește.' }
    : er > 0 ? { t: 'Poate crește', c: 'r', d: 'Lucrează la primele 3 secunde și la întrebările care pornesc comentarii.' } : null
  const fmt = (n: number) => n.toLocaleString('ro-RO', { maximumFractionDigits: 2 })
  return (
    <div className="ix">
      <Badge tone="v">🧮 {step.title || 'Calculează-ți engagement-ul'}</Badge>
      <h2 className="ix-h">Pune cifrele tale reale și vezi pe loc rata</h2>
      <div className="ix-calc">
        <label><span>Urmăritori</span><input inputMode="numeric" value={f} onChange={x => setF(x.target.value)} /></label>
        <label><span>Interacțiuni la o postare</span><input inputMode="numeric" value={e} onChange={x => setE(x.target.value)} /><small>like + comentarii + salvări + distribuiri</small></label>
        <label><span>Reach-ul postării <i>(opțional)</i></span><input inputMode="numeric" value={r} onChange={x => setR(x.target.value)} placeholder="ex. 5000" /></label>
      </div>
      <div className="ix-res">
        <div className={`ix-big ${level?.c || ''}`}><b>{fmt(er)}%</b><span>engagement raportat la urmăritori</span></div>
        {R > 0 && <div className="ix-big"><b>{fmt(err)}%</b><span>raportat la reach</span></div>}
      </div>
      <p className="ix-formula">{fmt(E)} ÷ {fmt(F)} × 100 = <b>{fmt(er)}%</b></p>
      {level && <Feedback ok={level.c !== 'r'} title={level.t} text={level.d} />}
      {step.note && <p className="ix-hint">{step.note}</p>}
    </div>
  )
}

export function SpinStep({ step }: { step: Extract<AcademyStep, { type: 'spin' }> }) {
  const [k, setK] = useState<number | null>(null)
  const [spinning, setSpinning] = useState(false)
  const [n, setN] = useState(0)
  const [copied, setCopied] = useState(false)
  function spin() {
    if (spinning) return
    setSpinning(true); setCopied(false)
    let ticks = 0
    const iv = setInterval(() => {
      setK(Math.floor(Math.random() * step.items.length)); ticks++
      if (ticks >= 12) { clearInterval(iv); setSpinning(false); setN(x => x + 1) }
    }, 70)
  }
  async function copy() {
    if (k === null) return
    try { await navigator.clipboard.writeText(step.items[k]); setCopied(true) } catch { /* selectează manual */ }
  }
  return (
    <div className="ix">
      <Badge tone="y">🎰 {step.title}</Badge>
      <h2 className="ix-h">Învârte și primești un hook pe care să-l încerci azi</h2>
      <div className={`ix-slot ${spinning ? 'spin' : k !== null ? 'land' : ''}`} key={n}>
        {k === null ? <span className="ix-slot-ph">Apasă „Învârte”</span> : <span>„{step.items[k]}”</span>}
      </div>
      <div className="ix-row">
        <button type="button" className="ix-go" onClick={spin} disabled={spinning}>{k === null ? '🎰 Învârte' : '🔁 Încă unul'}</button>
        {k !== null && !spinning && <button type="button" className="ix-go2" onClick={copy}>{copied ? 'Copiat ✓' : 'Copiază'}</button>}
      </div>
      {step.note && <p className="ix-hint">{step.note}</p>}
    </div>
  )
}

export const INTERACTIVE_CSS = `
.ix{display:flex;flex-direction:column;gap:14px;animation:ix-in .35s ease both}
@keyframes ix-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.ix-badge{align-self:flex-start;font-size:12.5px;font-weight:800;padding:6px 11px;border-radius:999px}
.ix-badge.v{background:#eee9ff;color:#5a35e6}.ix-badge.b{background:#e8f0ff;color:#1d4ed8}.ix-badge.g{background:#dcf5ec;color:#14532d}.ix-badge.y{background:#fff1c2;color:#7a5200}
.ix-h{margin:0;font-size:22px;line-height:1.25;font-weight:800;text-wrap:balance}
.ix-hint{margin:0;font-size:13.5px;color:#6b6890}
.ix-k{font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#6b6890}
.ix-opts{display:flex;flex-direction:column;gap:10px}
.ix-opt{display:flex;gap:12px;align-items:center;text-align:left;background:#fff;border:2px solid #e8e5f5;border-radius:16px;padding:14px;font-family:inherit;font-size:15.5px;color:#14123a;cursor:pointer;min-height:56px;transition:transform .15s,border-color .15s,background .2s;animation:ix-in .3s ease both}
.ix-opt:not(:disabled):active{transform:scale(.98)}
.ix-opt b{width:30px;height:30px;border-radius:10px;background:#f3f1fa;display:flex;align-items:center;justify-content:center;flex:none;font-size:14px}
.ix-opt.ok{border-color:#1f9d6b;background:#effaf4;animation:ix-pop .45s ease}
.ix-opt.ok b{background:#1f9d6b;color:#fff}
.ix-opt.bad{border-color:#e5484d;background:#fff1f1;animation:ix-shake .45s ease}
.ix-opt.bad b{background:#e5484d;color:#fff}
.ix-opt.dim{opacity:.5}
@keyframes ix-pop{0%{transform:scale(1)}40%{transform:scale(1.04)}100%{transform:scale(1)}}
@keyframes ix-shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-7px)}40%{transform:translateX(7px)}60%{transform:translateX(-5px)}80%{transform:translateX(4px)}}
.ix-fb{display:flex;gap:12px;align-items:flex-start;border-radius:16px;padding:14px;animation:ix-in .3s ease both}
.ix-fb.ok{background:#effaf4;color:#14532d}.ix-fb.bad{background:#fff7e6;color:#7a4b00}
.ix-fb-i{font-size:22px;line-height:1}
.ix-fb div{display:flex;flex-direction:column;gap:3px;font-size:14.5px;line-height:1.45}
.ix-vs{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}
.ix-card{display:flex;flex-direction:column;gap:8px;text-align:left;background:#fff;border:2px solid #e8e5f5;border-radius:18px;padding:14px;font-family:inherit;color:#14123a;cursor:pointer;transition:transform .15s,border-color .15s;animation:ix-in .3s ease both}
.ix-card:not(:disabled):hover{border-color:#bfb2ff}
.ix-card:not(:disabled):active{transform:scale(.98)}
.ix-card-h{display:flex;justify-content:space-between;gap:8px;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:#6b6890}
.ix-card-h em{font-style:normal;text-transform:none;letter-spacing:0}
.ix-card-t{font-size:15px;line-height:1.5}
.ix-card.ok{border-color:#1f9d6b;background:#effaf4;animation:ix-pop .45s ease}
.ix-card.ok .ix-card-h em{color:#14532d}
.ix-card.bad{border-color:#e5484d;background:#fff1f1;animation:ix-shake .45s ease}
.ix-card.dim{opacity:.55}
.ix-sort-cur{display:flex;flex-direction:column;align-items:center;gap:12px;background:#f8f7fd;border-radius:20px;padding:18px 14px}
.ix-chipcard{background:#fff;border:2px solid #5a35e6;border-radius:16px;padding:16px 18px;font-size:16.5px;font-weight:700;text-align:center;max-width:440px;box-shadow:0 10px 24px -14px rgba(90,53,230,.6);animation:ix-drop .35s ease both}
.ix-chipcard.shake{animation:ix-shake .45s ease;border-color:#e5484d}
@keyframes ix-drop{from{opacity:0;transform:translateY(-12px) scale(.96)}to{opacity:1;transform:none}}
.ix-sort-btns{display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%;max-width:460px}
.ix-bin{min-height:54px;border-radius:14px;border:none;font-family:inherit;font-size:15px;font-weight:800;cursor:pointer;padding:0 10px}
.ix-bin.l{background:#14123a;color:#fff}.ix-bin.r{background:#b9ff66;color:#14123a}
.ix-bin:active{transform:scale(.97)}
.ix-cols{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.ix-col{border:1.5px dashed #d9d4f0;border-radius:16px;padding:10px;display:flex;flex-direction:column;gap:6px;min-height:70px}
.ix-col b{font-size:13px}
.ix-col i{font-size:12.5px;color:#a3a0bf;font-style:normal}
.ix-pill{font-size:13px;line-height:1.35;background:#fff;border:1.5px solid #ebe9f5;border-radius:10px;padding:6px 8px;animation:ix-drop .3s ease both}
.ix-col.left .ix-pill{border-color:#cfc6ff}.ix-col.right .ix-pill{border-color:#bfe8a0}
.ix-calc{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}
.ix-calc label{display:flex;flex-direction:column;gap:5px;font-size:13px;font-weight:800}
.ix-calc label i{font-style:normal;font-weight:600;color:#8a86ab}
.ix-calc input{border:2px solid #e8e5f5;border-radius:14px;padding:12px;font-size:18px;font-weight:800;font-family:inherit;color:#14123a;outline:none;font-variant-numeric:tabular-nums;width:100%;box-sizing:border-box}
.ix-calc input:focus{border-color:#5a35e6}
.ix-calc small{font-weight:600;color:#8a86ab;font-size:12px}
.ix-res{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}
.ix-big{border-radius:18px;padding:14px;background:#f3f1fa;display:flex;flex-direction:column;gap:2px}
.ix-big b{font-size:34px;line-height:1.05;font-weight:800;font-variant-numeric:tabular-nums}
.ix-big span{font-size:13px;color:#4a4870}
.ix-big.g{background:#dcf5ec;color:#14532d}.ix-big.y{background:#fff1c2;color:#7a5200}.ix-big.r{background:#ffe9e6;color:#9b1c1c}
.ix-formula{margin:0;font-size:14px;color:#4a4870;font-variant-numeric:tabular-nums}
.ix-slot{min-height:96px;border-radius:20px;background:linear-gradient(135deg,#14123a,#2b1d7a);color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;padding:18px;font-size:19px;font-weight:800;line-height:1.35}
.ix-slot.spin span{animation:ix-blur .07s linear infinite}
.ix-slot.land{animation:ix-pop .45s ease}
.ix-slot-ph{color:#b9b4ff;font-weight:700;font-size:16px}
@keyframes ix-blur{from{opacity:.4;transform:translateY(-4px)}to{opacity:1;transform:translateY(4px)}}
.ix-row{display:flex;gap:10px;flex-wrap:wrap}
.ix-go{min-height:52px;padding:0 20px;border:none;border-radius:16px;background:linear-gradient(135deg,#5a35e6,#9030f0);color:#fff;font-weight:800;font-size:16px;cursor:pointer;font-family:inherit}
.ix-go:disabled{opacity:.6}
.ix-go2{min-height:52px;padding:0 18px;border:2px solid #e8e5f5;border-radius:16px;background:#fff;color:#5a35e6;font-weight:800;font-size:15px;cursor:pointer;font-family:inherit}
.ix-confetti{position:fixed;inset:0;pointer-events:none;z-index:80;overflow:hidden}
.ix-confetti i{position:absolute;top:-20px;border-radius:2px;animation-name:ix-fall;animation-timing-function:cubic-bezier(.2,.6,.4,1);animation-fill-mode:forwards}
@keyframes ix-fall{0%{transform:translate(0,0) rotate(0);opacity:1}100%{transform:translate(var(--dx),70vh) rotate(var(--rot));opacity:0}}
.ix-xp{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:800;background:#14123a;color:#b9ff66;border-radius:999px;padding:5px 11px}
.ix-xp.bump{animation:ix-pop .45s ease}
@media (prefers-reduced-motion: reduce){.ix,.ix-opt,.ix-card,.ix-fb,.ix-chipcard,.ix-pill{animation:none!important}}
`
