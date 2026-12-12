'use client'
// „Scutură bradul” (15–21 decembrie): o scuturare pe zi, toată pagina tremură, cade un cadou cu 5–35 puncte.
// Punctele le alege serverul. Pe Android merge și scuturatul telefonului, plus vibrație.
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { getTreeState, shakeTree } from '@/app/actions/shake-tree'
import XmasTree from '@/components/winter/XmasTree'
import { Confetti } from '@/components/academy/InteractiveSteps'
import { dayLabel, giftTier, GIFT_INFO } from '@/lib/shake-tree'

type Gift = { points: number; bonus: number; already: boolean }

export default function ScuturaBradulPage() {
  const [st, setSt] = useState<any>(null)
  const [shaking, setShaking] = useState(false)
  const [gift, setGift] = useState<Gift | null>(null)
  const [opened, setOpened] = useState(false)
  const [burst, setBurst] = useState(0)
  const [err, setErr] = useState<string | null>(null)
  const busy = useRef(false)
  const rootRef = useRef<HTMLDivElement>(null)

  const load = () => getTreeState().then(setSt).catch(() => setSt({ enabled: false }))
  useEffect(() => { load() }, [])

  const canShake = st?.enabled && st.phase === 'live' && !st.shakenToday && st.approved

  const shake = useCallback(async () => {
    if (busy.current || !canShake) return
    busy.current = true; setErr(null); setShaking(true); setGift(null); setOpened(false)
    try { navigator.vibrate?.([70, 40, 90, 40, 120]) } catch { /* iPhone nu vibrează din pagină */ }
    // toată aplicația tremură, nu doar bradul
    try {
      const main = (rootRef.current?.closest('main') as HTMLElement | null) || rootRef.current
      main?.animate?.([
        { transform: 'translate(0,0)' }, { transform: 'translate(-9px,3px) rotate(-.6deg)' }, { transform: 'translate(8px,-3px) rotate(.6deg)' },
        { transform: 'translate(-7px,2px) rotate(-.4deg)' }, { transform: 'translate(6px,-2px) rotate(.4deg)' }, { transform: 'translate(-3px,1px)' }, { transform: 'translate(0,0)' },
      ], { duration: 900, easing: 'ease-in-out' })
    } catch { /* ok */ }
    const [r] = await Promise.all([shakeTree().catch(() => ({ error: 'Nu a mers. Încearcă din nou.' })), new Promise(res => setTimeout(res, 950))])
    setShaking(false)
    if ((r as any)?.error) { setErr((r as any).error); busy.current = false; return }
    const g = { points: (r as any).points || 0, bonus: (r as any).bonus || 0, already: !!(r as any).already }
    setGift(g)
    if (g.already) setOpened(true)
    setTimeout(() => { load(); busy.current = false }, 1200)
  }, [canShake])

  // Cadoul se deschide când îl atingi: explodează în confetti din locul lui.
  const [boom, setBoom] = useState(0)
  function openGift() {
    if (!gift || opened) return
    try { navigator.vibrate?.(60) } catch { /* ok */ }
    setBoom(b => b + 1)
    setTimeout(() => setOpened(true), 260)
    if (gift.points >= 25 || gift.bonus) { setBurst(b => b + 1); if (gift.points >= 35 || gift.bonus) setTimeout(() => setBurst(b => b + 1), 500) }
  }

  // Android / browser: scuturatul telefonului (iPhone cere permisiune, acolo rămâne butonul)
  useEffect(() => {
    if (!canShake || typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return
    if (typeof (DeviceMotionEvent as any).requestPermission === 'function') return
    let lastT = 0
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity
      if (!a) return
      const f = Math.sqrt((a.x || 0) ** 2 + (a.y || 0) ** 2 + (a.z || 0) ** 2)
      const now = Date.now()
      if (f > 24 && now - lastT > 1500) { lastT = now; shake() }
    }
    window.addEventListener('devicemotion', onMotion)
    return () => window.removeEventListener('devicemotion', onMotion)
  }, [canShake, shake])

  const total = gift ? gift.points + gift.bonus : 0
  const tier = gift ? giftTier(gift.points, gift.bonus) : 'mic'
  const info = GIFT_INFO[tier]
  const gold = tier === 'aur' || tier === 'bonus'

  return (
    <div ref={rootRef} className="sb">
      <style>{CSS}</style>
      <Confetti burst={burst} />
      <div className="sb-snow" aria-hidden="true">{Array.from({ length: 26 }, (_, k) => <i key={k} style={{ left: `${(k * 37) % 100}%`, animationDelay: `${(k % 9) * -0.9}s`, animationDuration: `${6 + (k % 5)}s`, width: 3 + (k % 3) * 2, height: 3 + (k % 3) * 2 }} />)}</div>

      <div className="sb-wrap">
        <Link href="/influencer/dashboard" className="sb-back">← Acasă</Link>
        <header className="sb-head">
          <span className="sb-tag">Eveniment de iarnă · 15–21 decembrie</span>
          <h1>Scutură bradul</h1>
          <p>În fiecare zi, o scuturare și un cadou: între 5 și 35 de puncte Creator Score. Cine scutură în toate cele 7 zile primește în ultima zi un cadou-surpriză de +{st?.streakBonus || 25}.</p>
        </header>

        {!st && <p className="sb-muted">Se încarcă…</p>}
        {st && !st.enabled && <div className="sb-card"><p>Bradul s-a odihnit. Evenimentul nu e activ acum.</p></div>}

        {st?.enabled && (<>
          <section className="sb-stage">
            <div className={`sb-tree ${shaking ? 'go' : ''}`}><XmasTree size={250} shaking={shaking} /></div>
            {gift && (
              <div className={`sb-gift ${gold ? 'gold' : ''} ${opened ? 'open' : ''}`} aria-live="polite">
                {!opened && (
                  <button type="button" className={`sb-box-img ${boom ? 'pop' : ''}`} onClick={openGift} aria-label={`Deschide ${info.name.toLowerCase()}`}>
                    <img src={info.img} alt="" draggable={false} />
                  </button>
                )}
                {boom > 0 && <Burst key={boom} colors={info.colors} big={gold || tier === 'special'} />}
                {!opened && <span className="sb-tap">Atinge cadoul ca să-l deschizi</span>}
                {opened && (
                  <div className="sb-prize">
                    <img src={info.img} alt="" />
                    <b>+{total}</b>
                    <span>{gift.already ? 'Cadoul de azi l-ai primit deja' : tier === 'bonus' ? 'Cadou + bonus 7 din 7! 🌟' : tier === 'aur' ? 'Cadoul de aur! 🌟' : `${info.name} · puncte Creator Score`}</span>
                  </div>
                )}
              </div>
            )}
          </section>

          {st.phase === 'soon' && <div className="sb-card sb-c"><b>Bradul se poate scutura de {new Date(st.start + 'T12:00:00Z').toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}.</b><span className="sb-muted">Revino atunci pentru primul cadou!</span></div>}

          {st.phase === 'live' && !st.approved && <div className="sb-card sb-c"><b>Bradul îl pot scutura doar profilurile aprobate.</b><Link href="/influencer/profile" className="sb-link">Completează-ți profilul →</Link></div>}

          {st.phase === 'live' && st.approved && (
            st.shakenToday && !shaking
              ? <div className="sb-card sb-c"><b>{gift ? 'Felicitări! 🎁' : 'Ai scuturat bradul azi.'}</b><span className="sb-muted">Următorul cadou te așteaptă mâine. Bradul se umple din nou la miezul nopții.</span></div>
              : <button type="button" className="sb-btn" onClick={shake} disabled={shaking}>{shaking ? 'Se scutură…' : '🎄 Scutură bradul'}</button>
          )}
          {err && <p className="sb-err">{err}</p>}

          <section className="sb-card">
            <div className="sb-row"><b>Cadourile tale</b><span className="sb-total">{st.total} puncte</span></div>
            <div className="sb-days">
              {st.days.map((d: any, k: number) => {
                const past = d.day < st.today, now = d.day === st.today
                return (
                  <div key={d.day} className={`sb-day ${d.points != null ? 'got' : past ? 'miss' : ''} ${now ? 'now' : ''}`}>
                    <span className="sb-day-l">{k === st.days.length - 1 ? '★ ' : ''}{dayLabel(d.day)}</span>
                    <span className="sb-day-i">{d.points != null ? <img src={GIFT_INFO[giftTier(d.points, d.bonus)].img} alt="" /> : past ? '❄️' : now ? '🎄' : '🔒'}</span>
                    <span className="sb-day-p">{d.points != null ? `+${d.points + (d.bonus || 0)}` : now ? 'azi' : past ? '—' : ''}</span>
                  </div>
                )
              })}
            </div>
            <p className="sb-muted" style={{ fontSize: 13 }}>Pe Android poți și să scuturi telefonul. Cadourile intră direct în Creator Score.</p>
          </section>
        </>)}
      </div>
    </div>
  )
}

/** Explozia de confetti din mijlocul cadoului (în toate direcțiile). */
function Burst({ colors, big }: { colors: string[]; big: boolean }) {
  const n = big ? 70 : 44
  const bits = Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2 + Math.random() * 0.5
    const d = (big ? 150 : 110) + Math.random() * (big ? 140 : 90)
    return { dx: Math.cos(a) * d, dy: Math.sin(a) * d - 40, rot: Math.random() * 720 - 360, c: colors[k % colors.length], w: 6 + (k % 3) * 3, round: k % 4 === 0, delay: Math.random() * 80 }
  })
  return (
    <div className="sb-burst" aria-hidden="true">
      <i className="sb-flash" />
      {bits.map((b, k) => <i key={k} style={{ background: b.c, width: b.w, height: b.round ? b.w : b.w * 1.7, borderRadius: b.round ? '50%' : 2, animationDelay: `${b.delay}ms`, ['--dx' as any]: `${b.dx}px`, ['--dy' as any]: `${b.dy}px`, ['--rot' as any]: `${b.rot}deg` }} />)}
    </div>
  )
}

const CSS = `
.sb{position:relative;min-height:100%;background:radial-gradient(120% 70% at 50% 0%,#1f5a43 0%,#0f2f24 55%,#0a1f18 100%);color:#fff;padding:18px 16px 40px;overflow:hidden}
.sb-wrap{position:relative;z-index:1;max-width:560px;margin:0 auto;display:flex;flex-direction:column;gap:16px}
.sb-back{color:#ffd75e;text-decoration:none;font-weight:800;font-size:14px;align-self:flex-start}
.sb-head{display:flex;flex-direction:column;gap:8px;text-align:center;align-items:center}
.sb-tag{font-size:12px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:#ffd75e}
.sb-head h1{margin:0;font-size:34px;line-height:1.05;font-weight:900}
.sb-head p{margin:0;color:#cfe8d9;font-size:15px;line-height:1.5;max-width:440px}
.sb-muted{color:#a9cdb9;font-size:14px;margin:0}
.sb-stage{position:relative;display:flex;justify-content:center;align-items:flex-end;min-height:320px}
.sb-tree{transform-origin:50% 100%}
.sb-gift{position:absolute;left:50%;top:40%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:10px;animation:sb-drop .9s cubic-bezier(.3,1.4,.5,1) both}
@keyframes sb-drop{0%{transform:translate(-50%,-160px) rotate(-20deg);opacity:0}60%{opacity:1}100%{transform:translate(-50%,60px) rotate(0)}}
.sb-gift.open{transform:translate(-50%,60px)}
.sb-box-img{background:none;border:none;padding:0;cursor:pointer;width:150px;height:150px;animation:sb-wiggle 1.4s ease-in-out .9s infinite;-webkit-tap-highlight-color:transparent}
.sb-box-img img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 16px 22px rgba(0,0,0,.45));pointer-events:none;user-select:none}
.sb-gift.gold .sb-box-img img{filter:drop-shadow(0 0 22px rgba(255,215,94,.75)) drop-shadow(0 16px 22px rgba(0,0,0,.4))}
.sb-box-img.pop{animation:sb-pop-out .28s ease-in forwards}
@keyframes sb-wiggle{0%,60%,100%{transform:rotate(0) scale(1)}70%{transform:rotate(-8deg) scale(1.05)}80%{transform:rotate(8deg) scale(1.05)}90%{transform:rotate(-4deg)}}
@keyframes sb-pop-out{to{transform:scale(1.45);opacity:0}}
.sb-tap{font-size:13.5px;font-weight:800;color:#ffd75e;animation:sb-breath 1.6s ease-in-out infinite}
.sb-burst{position:absolute;left:50%;top:75px;width:0;height:0;pointer-events:none;z-index:5}
.sb-burst i{position:absolute;left:0;top:0;animation:sb-fly .95s cubic-bezier(.15,.7,.3,1) forwards}
@keyframes sb-fly{0%{transform:translate(-50%,-50%) rotate(0);opacity:1}80%{opacity:1}100%{transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy) + 60px)) rotate(var(--rot));opacity:0}}
.sb-flash{width:40px!important;height:40px!important;border-radius:50%;background:radial-gradient(circle,#fff 0%,rgba(255,235,160,.8) 40%,transparent 70%)!important;animation:sb-flash .45s ease-out forwards!important}
@keyframes sb-flash{from{transform:translate(-50%,-50%) scale(.3);opacity:1}to{transform:translate(-50%,-50%) scale(7);opacity:0}}
.sb-prize img{width:64px;height:64px;object-fit:contain;margin-bottom:4px}
.sb-day-i img{width:26px;height:26px;object-fit:contain;display:block}
.sb-box{position:relative;width:88px;height:70px;border-radius:10px;background:linear-gradient(135deg,#e23b4a,#b51f33);box-shadow:0 14px 30px -10px rgba(0,0,0,.6)}
.sb-gift.gold .sb-box{background:linear-gradient(135deg,#ffd75e,#e0a514)}
.sb-ribbon{position:absolute;left:50%;top:0;bottom:0;width:14px;transform:translateX(-50%);background:#fff3c4}
.sb-lid{position:absolute;left:-6px;right:-6px;top:-16px;height:22px;border-radius:8px;background:inherit;filter:brightness(1.08);box-shadow:inset 0 -3px 0 rgba(0,0,0,.12);transition:transform .45s cubic-bezier(.3,1.6,.5,1)}
.sb-lid::after{content:'';position:absolute;left:50%;top:-14px;width:34px;height:18px;transform:translateX(-50%);border:5px solid #fff3c4;border-bottom:none;border-radius:20px 20px 0 0}
.sb-gift.open .sb-lid{transform:translate(18px,-46px) rotate(28deg)}
.sb-prize{display:flex;flex-direction:column;align-items:center;gap:2px;background:#fff;color:#0f2f24;border-radius:18px;padding:12px 20px;box-shadow:0 18px 40px -16px rgba(0,0,0,.6);animation:sb-pop .5s cubic-bezier(.3,1.6,.5,1) both}
.sb-prize b{font-size:40px;line-height:1;font-weight:900;color:#1f7a4d}
.sb-gift.gold .sb-prize b{color:#c48a00}
.sb-prize span{font-size:13px;font-weight:700;color:#3b5a4c}
@keyframes sb-pop{from{transform:scale(.4);opacity:0}to{transform:scale(1);opacity:1}}
.sb-btn{min-height:60px;border:none;border-radius:20px;background:linear-gradient(135deg,#ffd75e,#f0a91a);color:#0b2a1d;font-size:19px;font-weight:900;cursor:pointer;font-family:inherit;box-shadow:0 16px 34px -14px rgba(255,200,60,.8);animation:sb-breath 2.4s ease-in-out infinite}
.sb-btn:disabled{opacity:.8;animation:none}
.sb-btn:active{transform:scale(.97)}
@keyframes sb-breath{0%,100%{transform:scale(1)}50%{transform:scale(1.03)}}
.sb-card{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);border-radius:20px;padding:16px;display:flex;flex-direction:column;gap:12px;backdrop-filter:blur(4px)}
.sb-c{align-items:center;text-align:center;gap:6px}
.sb-link{color:#ffd75e;font-weight:800;text-decoration:none}
.sb-err{margin:0;background:#3b1a1a;color:#ffc9c2;border-radius:14px;padding:12px 14px;font-weight:700;font-size:14px;text-align:center}
.sb-row{display:flex;justify-content:space-between;align-items:center}
.sb-total{font-weight:900;color:#ffd75e;font-variant-numeric:tabular-nums}
.sb-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
.sb-day{display:flex;flex-direction:column;align-items:center;gap:3px;border-radius:14px;padding:8px 2px;background:rgba(255,255,255,.06)}
.sb-day.got{background:rgba(255,215,94,.18)}
.sb-day.now{outline:2px solid #ffd75e}
.sb-day.miss{opacity:.55}
.sb-day-l{font-size:10.5px;color:#cfe8d9;text-transform:capitalize;white-space:nowrap}
.sb-day-i{font-size:20px;line-height:1.1}
.sb-day-p{font-size:12px;font-weight:800;color:#ffd75e;min-height:15px}
.sb-snow{position:absolute;inset:0;pointer-events:none;z-index:0}
.sb-snow i{position:absolute;top:-10px;border-radius:50%;background:#fff;opacity:.7;animation:sb-fall linear infinite}
@keyframes sb-fall{to{transform:translate(30px,110vh)}}
@media (prefers-reduced-motion: reduce){.sb-snow i,.sb-btn,.sb-gift,.sb-prize{animation:none!important}}
`
