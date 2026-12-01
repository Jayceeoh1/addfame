'use client'

// Quiz de 1 Decembrie „Ce fel de creator român ești?” — 8 întrebări, rezultat cu 4 tipuri, +25 puncte o dată, card de Story.
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { getQuizState, submitQuiz } from '@/app/actions/quiz-1dec'
import { getStoryAvatar } from '@/app/actions/halloween-quiz'
import { QUIZ_QUESTIONS, QUIZ_POINTS, QUIZ_TYPES, QUIZ_FOOTER, typeById, scoreQuiz, type CreatorType } from '@/lib/quiz-1dec'
import { makeStoryImage, shareOrDownload } from '@/lib/quiz-1dec-story'

type Screen = 'start' | 'q' | 'result' | 'all'
const LETTERS = ['A', 'B', 'C', 'D']

export default function Quiz1DecPage() {
  const root = useRef<HTMLDivElement>(null)
  const [st, setSt] = useState<any>(null)
  const [screen, setScreen] = useState<Screen>('start')
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState<number[]>([])
  const [result, setResult] = useState<{ t: CreatorType; counts: number[] | null; points: number; replay: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [sharing, setSharing] = useState(false)

  useEffect(() => { getQuizState().then(setSt).catch(() => setSt({ enabled: false })) }, [])
  useEffect(() => { try { window.scrollTo({ top: 0 }) } catch { /* ok */ } }, [screen, i])

  const played = st?.result ? typeById(st.result.typeId) : null

  function start() { setAnswers([]); setI(0); setResult(null); setMsg(null); setScreen('q') }
  function showSaved() { if (!played) return; setResult({ t: played, counts: null, points: 0, replay: false }); setMsg(null); setScreen('result') }
  function pick(k: number) { const a = answers.slice(); a[i] = k + 1; setAnswers(a) }
  function back() { if (i === 0) setScreen('start'); else setI(i - 1) }

  async function next() {
    if (!answers[i]) return
    if (i < QUIZ_QUESTIONS.length - 1) { setI(i + 1); return }
    const local = scoreQuiz(answers)
    if (!local) return
    // a mai jucat: rezultatul nou se arată, fără puncte și fără să-l salvăm
    if (st?.result) { setResult({ t: local.type, counts: local.counts, points: 0, replay: true }); setScreen('result'); return }
    setBusy(true); setMsg(null)
    const r: any = await submitQuiz(answers)
    setBusy(false)
    if (r?.error) { setMsg(r.error); return }
    const t = typeById(r.typeId)
    if (!t) return
    setResult({ t, counts: r.alreadyPlayed ? null : local.counts, points: r.points || 0, replay: !!r.alreadyPlayed })
    setSt((s: any) => ({ ...s, result: { typeId: r.typeId, points: r.points } }))
    setScreen('result')
  }

  async function share() {
    if (!result || sharing) return
    setSharing(true); setMsg(null)
    try {
      const cs = root.current ? getComputedStyle(root.current) : null
      const avatar = await getStoryAvatar().catch(() => null)
      const blob = await makeStoryImage({
        type: result.t, handle: st?.handle || '', avatar,
        fontDisplay: cs?.getPropertyValue('--font-display'), fontBody: cs?.getPropertyValue('--font-body'),
      })
      const how = await shareOrDownload(blob, `addfame-1-decembrie-${result.t.id.toLowerCase()}.png`)
      if (how === 'downloaded') setMsg('Imaginea s-a descărcat. Postează-o pe Instagram Story și dă tag @addfame.ro 🇷🇴')
    } catch { setMsg('Nu am putut crea imaginea. Încearcă din nou.') }
    setSharing(false)
  }

  const q = QUIZ_QUESTIONS[i]
  const last = i === QUIZ_QUESTIONS.length - 1

  return (
    <div ref={root} className="rq">
      <style>{`
        .rq { min-height: 100%; padding: 24px 16px 40px; box-sizing: border-box; display: flex; justify-content: center; font-family: var(--font-body, system-ui), system-ui, sans-serif; color: #10224f; }
        .rq-card { width: 100%; max-width: 520px; border-radius: 24px; overflow: hidden; box-sizing: border-box; border: 1px solid #e7e1d3; background: #fffdf8; display: flex; flex-direction: column; }
        .rq-flag { display: grid; grid-template-columns: repeat(3, 1fr); height: 8px; }
        .rq-flag i:nth-child(1) { background: #1f3fa8 } .rq-flag i:nth-child(2) { background: #f5c400 } .rq-flag i:nth-child(3) { background: #d0202f }
        .rq-in { padding: 22px 20px 24px; display: flex; flex-direction: column; gap: 16px; }
        .rq h1, .rq h2 { font-family: var(--font-display, system-ui), system-ui, sans-serif; margin: 0; letter-spacing: -0.03em; text-wrap: balance; font-weight: 800; }
        .rq h1 { font-size: 32px; line-height: 1.06; }
        .rq h2 { font-size: 24px; line-height: 1.18; }
        .rq p { margin: 0; color: #4a5578; line-height: 1.55; }
        .rq-tag { align-self: center; display: inline-flex; padding: 5px 12px; border-radius: 999px; background: #10224f; color: #f5c400; font-size: 12px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
        .rq-center { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 14px; }
        .rq-hero { width: 240px; height: 240px; max-width: 100%; border-radius: 50%; overflow: hidden; background: radial-gradient(circle at 50% 60%, #fff 0 55%, #e6ecff 56% 100%); display: flex; align-items: flex-end; justify-content: center; }
        .rq-hero img { width: 236px; height: 236px; object-fit: contain; display: block; }
        .rq-cast { display: flex; gap: 8px; justify-content: center; }
        .rq-cast img { width: 48px; height: 48px; border-radius: 50%; object-fit: cover; object-position: 50% 12%; border: 2px solid; display: block; }
        .rq-chips { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
        .rq-chip { padding: 6px 12px; border-radius: 999px; background: #fff; border: 1.5px solid #e7e1d3; font-weight: 800; font-size: 13px; font-variant-numeric: tabular-nums; }
        .rq-chip.v { background: #1f3fa8; border-color: #1f3fa8; color: #fff; }
        .rq-btn { min-height: 52px; width: 100%; border-radius: 14px; border: 0; background: #1f3fa8; color: #fff; font-family: inherit; font-weight: 800; font-size: 16px; cursor: pointer; padding: 0 16px; }
        .rq-btn:disabled { background: #e7e1d3; color: #5b6482; cursor: default; }
        .rq-btn2 { min-height: 48px; width: 100%; border-radius: 14px; border: 1.5px solid #e7e1d3; background: #fff; color: #10224f; font-family: inherit; font-weight: 800; font-size: 15px; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; padding: 0 16px; }
        .rq-link { min-height: 44px; border: 0; background: none; color: #1f3fa8; font-family: inherit; font-weight: 800; font-size: 14.5px; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; }
        .rq-top { display: flex; align-items: center; gap: 12px; }
        .rq-back { width: 44px; height: 44px; flex: none; border-radius: 12px; border: 1.5px solid #e7e1d3; background: #fff; display: grid; place-items: center; cursor: pointer; color: #10224f; }
        .rq-bar { flex: 1; height: 10px; border-radius: 999px; background: #ebe6da; overflow: hidden; }
        .rq-bar i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #1f3fa8, #f5c400 55%, #d0202f); transition: width .3s; }
        .rq-step { font-weight: 800; font-size: 14px; color: #4a5578; min-width: 34px; text-align: right; font-variant-numeric: tabular-nums; }
        .rq-opts { display: flex; flex-direction: column; gap: 10px; }
        .rq-opt { min-height: 56px; width: 100%; display: flex; align-items: center; gap: 12px; padding: 10px 14px; box-sizing: border-box; border-radius: 14px; font-family: inherit; font-size: 15px; font-weight: 600; line-height: 1.35; color: #10224f; cursor: pointer; text-align: left; background: #fff; border: 2px solid #e7e1d3; }
        .rq-opt.on { background: #e6ecff; border-color: #1f3fa8; }
        .rq-opt b { width: 30px; height: 30px; flex: none; border-radius: 9px; display: grid; place-items: center; font-size: 14px; background: #f4f1ea; color: #10224f; }
        .rq-opt.on b { background: #1f3fa8; color: #fff; }
        .rq-res { width: 320px; max-width: 100%; aspect-ratio: 800 / 731; border-radius: 28px; overflow: hidden; display: flex; align-items: flex-end; }
        .rq-res img { width: 100%; height: auto; display: block; }
        .rq-traits { width: 100%; box-sizing: border-box; background: #f4f1ea; border-radius: 14px; padding: 12px 14px; font-size: 14px; line-height: 1.5; color: #33405f; text-align: left; }
        .rq-traits b { color: #10224f; }
        .rq-msg { font-size: 14px; font-weight: 700; color: #33405f; text-align: center; }
        .rq-foot { font-size: 12.5px !important; color: #5b6482 !important; line-height: 1.5; }
        .rq-all { display: flex; flex-direction: column; gap: 12px; }
        .rq-type { display: flex; gap: 12px; align-items: flex-start; border: 1px solid #e7e1d3; border-radius: 18px; padding: 12px; background: #fff; text-align: left; }
        .rq-type img { width: 84px; height: 84px; flex: none; border-radius: 14px; object-fit: cover; object-position: 50% 10%; }
        .rq-type h3 { margin: 0 0 4px; font-family: var(--font-display, system-ui), system-ui, sans-serif; font-size: 17px; line-height: 1.2; font-weight: 800; }
        .rq-type p { font-size: 13.5px; line-height: 1.45; }
        .rq-type small { display: block; font-size: 11px; font-weight: 800; letter-spacing: .06em; margin-bottom: 2px; }
      `}</style>

      <div className="rq-card">
        <div className="rq-flag" aria-hidden="true"><i /><i /><i /></div>
        <div className="rq-in">
          {!st && <p style={{ textAlign: 'center' }}>Se încarcă…</p>}

          {st && !st.enabled && (
            <div className="rq-center">
              <span className="rq-tag">Quiz de 1 Decembrie</span>
              <h2>Quiz-ul nu e activ acum</h2>
              <p>Revino curând, pregătim următorul joc.</p>
              <Link href="/influencer/dashboard" className="rq-btn2">Înapoi la dashboard</Link>
            </div>
          )}

          {st?.enabled && screen === 'start' && (
            <div className="rq-center">
              <span className="rq-tag">Quiz de 1 Decembrie</span>
              <div className="rq-hero" aria-hidden="true"><img src="/1decembrie/start.webp" alt="" /></div>
              <h1>Ce fel de creator român ești?</h1>
              {played ? (<>
                <p>Ai jucat deja: tu ești <b style={{ color: '#10224f' }}>{played.name}</b>. Poți să-ți vezi rezultatul sau să joci din nou, de distracție (fără puncte).</p>
                <div className="rq-cast" aria-hidden="true">{QUIZ_TYPES.map(t => <img key={t.id} src={t.img} alt="" style={{ borderColor: t.fg, background: t.bg }} />)}</div>
                <button className="rq-btn" onClick={showSaved}>Vezi rezultatul meu</button>
                <button className="rq-btn2" onClick={start}>Joacă din nou</button>
              </>) : (<>
                <p>8 întrebări, 4 variante și la final afli ce tip de creator ești.</p>
                <div className="rq-chips">
                  <span className="rq-chip">8 întrebări · 1 minut</span>
                  {st.approved && <span className="rq-chip v">+{QUIZ_POINTS} puncte Creator Score</span>}
                </div>
                <div className="rq-cast" aria-hidden="true">{QUIZ_TYPES.map(t => <img key={t.id} src={t.img} alt="" style={{ borderColor: t.fg, background: t.bg }} />)}</div>
                <button className="rq-btn" onClick={start}>Începe quiz-ul</button>
                {st.approved && <p className="rq-foot">Punctele se primesc o singură dată. Poți rejuca oricând, doar de distracție.</p>}
              </>)}
            </div>
          )}

          {st?.enabled && screen === 'q' && (<>
            <div className="rq-top">
              <button className="rq-back" onClick={back} aria-label="Înapoi">
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 6l-6 6 6 6" /></svg>
              </button>
              <div className="rq-bar" aria-hidden="true"><i style={{ width: `${Math.round((i + (answers[i] ? 1 : 0)) / QUIZ_QUESTIONS.length * 100)}%` }} /></div>
              <span className="rq-step">{i + 1}/{QUIZ_QUESTIONS.length}</span>
            </div>
            <h2>{q.q}</h2>
            <div className="rq-opts" role="radiogroup" aria-label={q.q}>
              {q.options.map((o, k) => (
                <button key={k} role="radio" aria-checked={answers[i] === k + 1} className={`rq-opt ${answers[i] === k + 1 ? 'on' : ''}`} onClick={() => pick(k)}>
                  <b>{LETTERS[k]}</b><span style={{ flex: 1, minWidth: 0 }}>{o}</span>
                </button>
              ))}
            </div>
            <button className="rq-btn" onClick={next} disabled={!answers[i] || busy}>
              {busy ? 'Se calculează…' : last ? 'Vezi rezultatul' : 'Mai departe'}
            </button>
            {msg && <div className="rq-msg">{msg}</div>}
          </>)}

          {st?.enabled && screen === 'result' && result && (
            <div className="rq-center">
              <span className="rq-tag">Majoritar {result.t.id} · rezultatul tău</span>
              <div className="rq-res" style={{ background: `radial-gradient(circle at 50% 55%, #fff 0 30%, ${result.t.bg} 75%)` }}>
                <img src={result.t.img} alt={result.t.name} />
              </div>
              <h1 style={{ fontSize: 28 }}>{result.t.name}</h1>
              <p style={{ fontSize: 15.5, color: '#33405f' }}>{result.t.text}</p>
              <div className="rq-traits"><b>Te caracterizează:</b> {result.t.traits}</div>
              <div className="rq-chips">
                {result.points > 0 && <span className="rq-chip v">+{result.points} puncte Creator Score</span>}
                {result.replay && <span className="rq-chip">Joc de distracție · fără puncte</span>}
                {result.counts && <span className="rq-chip">A {result.counts[0]} · B {result.counts[1]} · C {result.counts[2]} · D {result.counts[3]}</span>}
              </div>
              <button className="rq-btn" onClick={share} disabled={sharing}>{sharing ? 'Pregătim imaginea…' : 'Distribuie pe Instagram Story'}</button>
              {msg && <div className="rq-msg">{msg}</div>}
              <button className="rq-btn2" onClick={() => setScreen('all')}>Vezi toate cele 4 tipuri</button>
              <button className="rq-link" onClick={start}>Joacă din nou</button>
              <p className="rq-foot">{QUIZ_FOOTER}</p>
            </div>
          )}

          {st?.enabled && screen === 'all' && (
            <div className="rq-center">
              <span className="rq-tag">Cele 4 tipuri</span>
              <div className="rq-all" style={{ width: '100%' }}>
                {QUIZ_TYPES.map(t => (
                  <div key={t.id} className="rq-type">
                    <img src={t.img} alt="" style={{ background: t.bg }} />
                    <div style={{ minWidth: 0 }}>
                      <small style={{ color: t.fg }}>MAJORITAR {t.id}</small>
                      <h3>{t.name}</h3>
                      <p>{t.text}</p>
                    </div>
                  </div>
                ))}
              </div>
              <p className="rq-foot">Câștigă litera aleasă de cele mai multe ori. La egalitate, cea aleasă ultima.</p>
              {result && <button className="rq-btn2" onClick={() => setScreen('result')}>Înapoi la rezultatul meu</button>}
              <Link href="/influencer/dashboard" className="rq-link">Înapoi la dashboard</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
