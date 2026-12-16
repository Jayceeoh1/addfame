'use client'
// Stratul global al concursului (în layout-ul influencerului):
//  - prima intrare din zi → punctele zilnice (o dată pe zi);
//  - spiridușul (sau personajul temei) aleargă din când în când pe ecran — se prinde cu un tap;
//  - globul ascuns apare pe o singură pagină, într-un loc ales pe creator și zi.
// Serverul decide tot (apariție, puncte, limite); aici doar animația.
import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { getChallengeLayer, challengeCheckIn, awardChallengeReferral, spawnRunner, catchRunner, claimHiddenItem } from '@/app/actions/challenge'
import { themeOf } from '@/lib/challenge'
import { ThemeImg, Burst, PointsPop } from '@/components/challenge/fx'

type Layer = Awaited<ReturnType<typeof getChallengeLayer>>
type Runner = { token: string; golden: boolean; fromLeft: boolean; top: number; seconds: number }
type Fx = { id: number; x: number; y: number; text: string }

const store = {
  get(k: string) { try { return localStorage.getItem(k) } catch { return null } },
  set(k: string, v: string) { try { localStorage.setItem(k, v) } catch { } },
}

export default function ChallengeLayer() {
  const path = usePathname() || ''
  const [layer, setLayer] = useState<Layer | null>(null)
  const [runner, setRunner] = useState<Runner | null>(null)
  const [fx, setFx] = useState<Fx[]>([])
  const [hiddenGone, setHiddenGone] = useState(false)
  const busy = useRef(false)
  const reduce = useRef(false)

  useEffect(() => {
    reduce.current = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    getChallengeLayer().then(l => {
      setLayer(l)
      // o dată pe zi per cont (în același browser pot intra mai multe conturi)
      if (l.live && store.get(`af-ch-in-${l.me}`) !== l.today) {
        challengeCheckIn().then(r => {
          store.set(`af-ch-in-${l.me}`, l.today)
          const pts = (r.gained || []).reduce((s, g) => s + g.points, 0)
          if (pts > 0) pop(window.innerWidth / 2, 110, `+${pts} puncte azi ${themeOf(l.theme).emoji}`)
        }).catch(() => {})
      } else if (l.live && l.referred) {
        // punctele zilei sunt deja luate; invitația se verifică totuși, ca să nu aștepte până mâine
        awardChallengeReferral().catch(() => {})
      }
    }).catch(() => {})
  }, [])

  const pop = useCallback((x: number, y: number, text: string, burst = false) => {
    const id = Date.now() + Math.random()
    setFx(f => [...f, { id, x, y, text: (burst ? '\u0001' : '') + text }])
  }, [])

  // spiridușul: o încercare la 40–150 de secunde pe pagină, cât timp tabul e vizibil
  useEffect(() => {
    if (!layer?.live || !layer.runner || path.startsWith('/influencer/concurs')) return
    let t: ReturnType<typeof setTimeout>
    const schedule = () => {
      t = setTimeout(async () => {
        if (document.hidden || runner) return schedule()
        const r = await spawnRunner().catch(() => null)
        if (r && r.show) setRunner({ token: r.token, golden: r.golden, fromLeft: r.fromLeft, top: r.top, seconds: r.seconds })
        else if (r && !r.show) return // limita de azi atinsă
        schedule()
      }, (40 + Math.random() * 110) * 1000)
    }
    schedule()
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layer, path])

  async function onCatch(e: React.MouseEvent | React.TouchEvent) {
    if (!runner || busy.current) return
    busy.current = true
    const pt = 'touches' in e ? e.touches[0] : (e as React.MouseEvent)
    const x = pt?.clientX ?? window.innerWidth / 2, y = pt?.clientY ?? window.innerHeight / 2
    const tok = runner.token
    setRunner(null)
    if ('vibrate' in navigator) try { navigator.vibrate(30) } catch { }
    const r = await catchRunner(tok).catch(() => null)
    busy.current = false
    if (r && 'success' in r) pop(x, y, r.golden ? `🌟 +${r.points} puncte! Cel de aur!` : `+${r.points} puncte`, true)
    else pop(x, y, (r as any)?.error || 'Prea târziu!')
  }

  async function onHidden(e: React.MouseEvent) {
    if (busy.current) return
    busy.current = true
    const x = e.clientX, y = e.clientY
    const r = await claimHiddenItem(path).catch(() => null)
    busy.current = false
    setHiddenGone(true)
    if (r && 'success' in r) pop(x, y, `+${r.points} puncte! L-ai găsit!`, true)
  }

  if (!layer?.live) return null
  const t = themeOf(layer.theme)
  const showHidden = !!layer.hidden && !hiddenGone && (path === layer.hidden.path || path.startsWith(layer.hidden.path + '/'))

  return (
    <>
      <style>{`
        @keyframes chl-run-r { from { transform: translateX(-140px) } to { transform: translateX(calc(100vw + 140px)) } }
        @keyframes chl-run-l { from { transform: translateX(calc(100vw + 140px)) scaleX(-1) } to { transform: translateX(-140px) scaleX(-1) } }
        @keyframes chl-hop { 0%,100% { translate: 0 0 } 50% { translate: 0 -12px } }
        @keyframes chl-wobble { 0%,100% { transform: rotate(-6deg) } 50% { transform: rotate(6deg) } }
        .chl-runner { position: fixed; left: 0; z-index: 9990; width: 96px; height: 96px; padding: 0; border: 0; background: none; cursor: pointer; -webkit-tap-highlight-color: transparent; }
        .chl-runner > span { display: block; animation: chl-hop .38s ease-in-out infinite; }
        .chl-runner.gold > span { filter: drop-shadow(0 0 14px rgba(255,200,60,.95)); }
        .chl-hidden { position: fixed; z-index: 9989; width: 44px; height: 44px; padding: 0; border: 0; background: none; cursor: pointer; opacity: .92; animation: chl-wobble 2.4s ease-in-out infinite; -webkit-tap-highlight-color: transparent; }
        @media (prefers-reduced-motion: reduce) { .chl-runner > span, .chl-hidden { animation: none } }
      `}</style>

      {runner && (
        <button
          type="button"
          aria-label={`Prinde-l pe ${runner.golden ? t.golden.name : t.runner.name}!`}
          className={`chl-runner${runner.golden ? ' gold' : ''}`}
          style={{ top: `${runner.top}vh`, animation: `${runner.fromLeft ? 'chl-run-r' : 'chl-run-l'} ${reduce.current ? runner.seconds * 1.6 : runner.seconds}s linear forwards` }}
          onAnimationEnd={() => setRunner(null)}
          onClick={onCatch}
        >
          <span><ThemeImg src={runner.golden ? t.golden.img : t.runner.img} emoji={runner.golden ? t.golden.emoji : t.runner.emoji} size={88} /></span>
        </button>
      )}

      {showHidden && layer.hidden && (
        <button type="button" aria-label={`Ai găsit ${t.hidden.name}!`} className="chl-hidden"
          style={{ left: `${layer.hidden.x}vw`, top: `${layer.hidden.y}vh` }} onClick={onHidden}>
          <ThemeImg src={t.hidden.img} emoji={t.hidden.emoji} size={44} />
        </button>
      )}

      {fx.map(f => {
        const burst = f.text.startsWith('\u0001')
        const text = burst ? f.text.slice(1) : f.text
        return (
          <span key={f.id}>
            {burst && <Burst x={f.x} y={f.y} colors={t.confetti} />}
            <PointsPop x={f.x} y={f.y} text={text} onDone={() => setFx(list => list.filter(z => z.id !== f.id))} />
          </span>
        )
      })}
    </>
  )
}
