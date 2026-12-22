'use client'
// Pagina concursului sezonier (Christmas Race etc.): cadoul zilei, întrebarea zilei, misiunile, clasamentul LIVE și premiile.
import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { getChallengeState, getChallengeBoard, openDailyGift, answerDailyQuiz } from '@/app/actions/challenge'
import { themeOf, fmtDay, challengeDays, type MissionKey } from '@/lib/challenge'
import { ThemeImg, Burst, PointsPop } from '@/components/challenge/fx'

type State = Awaited<ReturnType<typeof getChallengeState>>
type Live = Extract<State, { active: true }>

const ICON: Record<MissionKey, string> = {
  daily_open: '📱', daily_gift: '🎁', streak7: '🔥', quiz: '❓', hidden_item: '🔮', runner: '🏃', golden_runner: '🌟',
  ref_influencer: '👥', ref_brand: '🏢', ref_brand_paid: '🚀', collab_done: '🏁',
}

function useCountdown(target: string | null) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  if (!target) return null
  // miezul nopții la București (ora de iarnă +02:00, de vară +03:00)
  const off = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Bucharest', timeZoneName: 'shortOffset' })
    .formatToParts(new Date(target + 'T12:00:00Z')).find(p => p.type === 'timeZoneName')?.value.replace('GMT', '') || '+2'
  const sign = off.startsWith('-') ? '-' : '+'
  const hh = String(Math.abs(parseInt(off, 10)) || 2).padStart(2, '0')
  const ms = Math.max(0, Date.parse(`${target}T00:00:00${sign}${hh}:00`) - now)
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000)
  return { d, h, m, s, done: ms === 0 }
}

const plusDay = (d: string) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10) }

export default function ChallengePage() {
  const [st, setSt] = useState<State | null>(null)
  const [fx, setFx] = useState<{ id: number; x: number; y: number; text: string; burst: boolean }[]>([])
  const [giftBusy, setGiftBusy] = useState(false)
  const [shake, setShake] = useState(false)
  const [quizBusy, setQuizBusy] = useState(false)
  const [quizErr, setQuizErr] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)

  const load = useCallback(() => getChallengeState().then(setSt).catch(() => setSt({ active: false })), [])
  useEffect(() => { load() }, [load])

  // clasament LIVE: reîmprospătare la 30 de secunde cât pagina e vizibilă
  useEffect(() => {
    if (!st?.active) return
    const t = setInterval(() => {
      if (document.hidden) return
      getChallengeBoard().then(r => setSt(s => (s && s.active && r.board ? { ...s, board: r.board, me: r.me ? { ...s.me, ...r.me } : s.me } : s))).catch(() => {})
    }, 30000)
    return () => clearInterval(t)
  }, [st?.active])

  const live = st?.active ? (st as Live) : null
  const t = themeOf(live?.challenge.theme)
  const cd = useCountdown(live ? (live.phase === 'soon' ? live.challenge.starts_on : plusDay(live.challenge.ends_on)) : null)

  const addFx = (x: number, y: number, text: string, burst = true) => setFx(f => [...f, { id: Date.now() + Math.random(), x, y, text, burst }])

  async function onGift(e: React.MouseEvent) {
    if (!live || live.giftOpened || giftBusy) return
    const x = e.clientX, y = e.clientY
    setGiftBusy(true); setShake(true)
    if ('vibrate' in navigator) try { navigator.vibrate([20, 40, 20]) } catch { }
    const [r] = await Promise.all([openDailyGift().catch(() => null), new Promise(res => setTimeout(res, 900))])
    setShake(false); setGiftBusy(false)
    if (r && 'success' in r) { addFx(x, y, `+${r.points} puncte! 🎉`); load() }
    else addFx(x, y, (r as any)?.error || 'Încearcă din nou', false)
  }

  async function onAnswer(i: number, e: React.MouseEvent) {
    if (!live?.quiz || live.quiz.answered || quizBusy) return
    const x = e.clientX, y = e.clientY
    setQuizBusy(true); setQuizErr(null)
    const r = await answerDailyQuiz(i).catch(() => null)
    setQuizBusy(false)
    if (r && 'success' in r) {
      if (r.correct) addFx(x, y, `Corect! +${r.points} puncte`)
      setSt(s => s && s.active && s.quiz ? { ...s, quiz: { ...s.quiz, answered: true, correct: r.correct, correctIndex: r.correctIndex, explanation: r.explanation, picked: i } as any } : s)
      load()
    } else setQuizErr((r as any)?.error || 'Nu am putut salva răspunsul.')
  }

  async function copy(kind: 'inf' | 'brand') {
    if (!live) return
    const code = kind === 'inf' ? live.referral.influencer : live.referral.brand
    if (!code) return
    const url = kind === 'inf' ? `${location.origin}/auth/register?ref=${code}` : `${location.origin}/auth/register?type=brand&bref=${code}`
    try { await navigator.clipboard.writeText(url) } catch { }
    setCopied(kind); setTimeout(() => setCopied(null), 2000)
  }

  const days = useMemo(() => (live ? challengeDays(live.challenge) : []), [live])

  if (!st) return <div style={{ padding: 40, textAlign: 'center', color: '#6a6690' }}>Se încarcă concursul…</div>
  if (!live) return (
    <div style={{ maxWidth: 560, margin: '60px auto', padding: '0 16px', textAlign: 'center' }}>
      <div style={{ fontSize: 48 }}>🏆</div>
      <h1 style={{ fontSize: 22, fontWeight: 900, color: '#14123a' }}>Niciun concurs în desfășurare</h1>
      <p style={{ color: '#6a6690' }}>Te anunțăm imediat ce începe următorul concurs AddFame.</p>
      <Link href="/influencer/dashboard" style={{ color: '#5a35e6', fontWeight: 800 }}>Înapoi la dashboard</Link>
    </div>
  )

  const c = live.challenge
  const C = t.colors
  const inTop = live.board.some(b => b.influencer_id === live.me.id)
  const q: any = live.quiz

  return (
    <div className="cz">
      <style>{`
        .cz { max-width: 1040px; margin: 0 auto; padding: 16px 16px 40px; display: flex; flex-direction: column; gap: 16px; color: #14123a; }
        .cz-hero { position: relative; overflow: hidden; border-radius: 24px; padding: 26px 22px; color: #fff; background: linear-gradient(135deg, ${C.from}, ${C.to}); min-height: 190px; display: flex; flex-direction: column; justify-content: flex-end; gap: 10px; }
        .cz-hero img.bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: .55; }
        .cz-hero::after { content: ''; position: absolute; inset: 0; background: linear-gradient(to top, rgba(10,6,40,.85), rgba(10,6,40,.15) 70%); }
        .cz-hero > * { position: relative; z-index: 1; }
        .cz-hero h1 { margin: 0; font-size: clamp(26px, 5vw, 40px); font-weight: 900; line-height: 1.05; text-wrap: balance; }
        .cz-chips { display: flex; flex-wrap: wrap; gap: 8px; }
        .cz-chip { background: rgba(255,255,255,.16); backdrop-filter: blur(4px); border-radius: 999px; padding: 6px 12px; font-size: 13px; font-weight: 800; }
        .cz-chip.gold { background: ${C.accent}; color: #3a2600; }
        .cz-cd { display: flex; gap: 8px; }
        .cz-cd div { background: rgba(255,255,255,.14); border-radius: 12px; padding: 6px 10px; text-align: center; min-width: 54px; }
        .cz-cd b { display: block; font-size: 22px; font-variant-numeric: tabular-nums; }
        .cz-cd span { font-size: 11px; opacity: .8; }
        .cz-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 16px; }
        .cz-card { background: #fff; border: 1px solid #e5e3f3; border-radius: 20px; padding: 18px; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
        .cz-card h2 { margin: 0; font-size: 17px; font-weight: 900; }
        .cz-muted { color: #6a6690; font-size: 13px; margin: 0; line-height: 1.5; }
        .cz-gift { align-self: center; border: 0; background: none; padding: 0; cursor: pointer; }
        .cz-gift:disabled { cursor: default; }
        .cz-gift.shake img, .cz-gift.shake span { animation: cz-shake .18s linear infinite; }
        .cz-gift:not(:disabled) img, .cz-gift:not(:disabled) span { animation: cz-bob 1.8s ease-in-out infinite; }
        @keyframes cz-shake { 0%,100% { transform: rotate(-8deg) } 50% { transform: rotate(8deg) } }
        @keyframes cz-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-6px) } }
        .cz-btn { height: 46px; border-radius: 14px; border: 0; font: inherit; font-weight: 900; font-size: 15px; cursor: pointer; background: linear-gradient(135deg, ${C.to}, #9030f0); color: #fff; }
        .cz-opt { text-align: left; border: 1.5px solid #e5e3f3; background: #fbfaff; border-radius: 14px; padding: 11px 14px; font: inherit; font-size: 14px; font-weight: 700; color: #14123a; cursor: pointer; }
        .cz-opt:disabled { cursor: default; }
        .cz-opt.ok { border-color: #1f9d6b; background: #dcf5ec; }
        .cz-opt.bad { border-color: #e23b4a; background: #fde8e8; }
        .cz-streak { display: flex; gap: 6px; }
        .cz-streak i { flex: 1; height: 10px; border-radius: 999px; background: #efeaff; }
        .cz-streak i.on { background: linear-gradient(90deg, #ffb02e, #ff6a3d); }
        .cz-m { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid #f1f0f8; }
        .cz-m:first-of-type { border-top: 0; }
        .cz-m .ic { width: 38px; height: 38px; border-radius: 12px; background: ${C.soft}; display: grid; place-items: center; font-size: 18px; flex: none; }
        .cz-m b.pts { flex: none; font-size: 13px; font-weight: 900; color: #14532d; background: #dcf5ec; padding: 4px 10px; border-radius: 999px; white-space: nowrap; }
        .cz-m .done { font-size: 11.5px; font-weight: 800; color: #5a35e6; }
        .cz-board { display: flex; flex-direction: column; gap: 6px; }
        .cz-row { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 14px; background: #fbfaff; }
        .cz-row.me { background: ${C.soft}; outline: 2px solid ${C.to}; }
        .cz-row .pos { width: 30px; text-align: center; font-weight: 900; font-variant-numeric: tabular-nums; flex: none; }
        .cz-row img.av, .cz-row .av { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; flex: none; background: linear-gradient(135deg,#22c8f0,#5a35e6); color: #fff; display: grid; place-items: center; font-weight: 900; font-size: 13px; }
        .cz-row .nm { flex: 1; min-width: 0; font-weight: 800; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cz-row .pt { font-weight: 900; font-variant-numeric: tabular-nums; }
        .cz-prize { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 14px; background: #fffaf0; border: 1px solid #f6e3b4; }
        .cz-prize .pl { width: 34px; height: 34px; border-radius: 50%; background: ${C.accent}; color: #3a2600; display: grid; place-items: center; font-weight: 900; flex: none; }
        .cz-inv { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .cz-inv div { background: ${C.soft}; border-radius: 14px; padding: 10px 12px; display: flex; flex-direction: column; gap: 2px; }
        .cz-inv b { font-size: 22px; font-weight: 900; font-variant-numeric: tabular-nums; }
        .cz-inv span { font-size: 12px; color: #4a4770; line-height: 1.3; }
        .cz-inv i { font-style: normal; font-size: 11.5px; font-weight: 800; color: #5a35e6; }
        .cz-copy { display: flex; gap: 8px; align-items: center; background: #f7f6fd; border-radius: 12px; padding: 6px 6px 6px 12px; }
        .cz-copy p { flex: 1; min-width: 0; margin: 0; font-size: 12px; font-family: ui-monospace, monospace; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cz-copy button { flex: none; height: 36px; padding: 0 12px; border-radius: 9px; border: 0; background: #5a35e6; color: #fff; font: inherit; font-weight: 800; font-size: 13px; cursor: pointer; }
        @media (prefers-reduced-motion: reduce) { .cz-gift img, .cz-gift span { animation: none !important } }
      `}</style>

      {/* HERO */}
      <section className="cz-hero">
        {t.banner && <img className="bg" src={t.banner} alt="" onError={e => ((e.target as HTMLImageElement).style.display = 'none')} />}
        <div className="cz-chips"><span className="cz-chip">{t.emoji} {fmtDay(c.starts_on)} – {fmtDay(c.ends_on)}</span>{live.phase === 'live' && <span className="cz-chip">🔴 LIVE</span>}</div>
        <h1>{c.name}</h1>
        {c.intro && <p style={{ margin: 0, fontSize: 15, opacity: .92, maxWidth: 560 }}>{c.intro}</p>}
        {cd && live.phase !== 'ended' && (
          <div>
            <p style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 800, opacity: .85, textTransform: 'uppercase', letterSpacing: '.08em' }}>{live.phase === 'soon' ? 'Începe în' : 'Se termină în'}</p>
            <div className="cz-cd">
              <div><b>{cd.d}</b><span>zile</span></div><div><b>{cd.h}</b><span>ore</span></div><div><b>{cd.m}</b><span>min</span></div><div><b>{cd.s}</b><span>sec</span></div>
            </div>
          </div>
        )}
        <div className="cz-chips">
          <span className="cz-chip gold">⭐ {live.me.points.toLocaleString('ro-RO')} puncte</span>
          {live.me.rank && <span className="cz-chip">🏆 Locul {live.me.rank} din {live.me.players}</span>}
          {live.streak > 0 && <span className="cz-chip">🔥 {live.streak} {live.streak === 1 ? 'zi' : 'zile'} la rând</span>}
        </div>
      </section>

      {!live.approved && <div className="cz-card" style={{ background: '#fff1c2', borderColor: '#f6e3b4' }}><p style={{ margin: 0, fontWeight: 700 }}>La concurs participă doar profilurile aprobate. Completează-ți profilul și revino!</p></div>}
      {live.banned && <div className="cz-card" style={{ background: '#fde8e8', borderColor: '#f5c2c2' }}><p style={{ margin: 0, fontWeight: 700 }}>Contul tău nu mai participă la acest concurs. Pentru detalii, scrie-ne.</p></div>}

      {live.phase === 'live' && live.approved && !live.banned && (
        <div className="cz-grid">
          {/* CADOUL ZILEI */}
          <section className="cz-card" style={{ alignItems: 'stretch', textAlign: 'center' }}>
            <h2>🎁 Cadoul zilei</h2>
            <button type="button" className={`cz-gift${shake ? ' shake' : ''}`} disabled={live.giftOpened || giftBusy} onClick={onGift} aria-label="Deschide cadoul zilei">
              <ThemeImg src={t.gift.closed} emoji={t.gift.emoji} size={140} style={{ opacity: live.giftOpened ? .45 : 1 }} />
            </button>
            {live.giftOpened
              ? <p className="cz-muted">Azi ai primit <b style={{ color: '#14532d' }}>+{live.giftPoints ?? 0} puncte</b>. Revino mâine pentru un cadou nou!</p>
              : <p className="cz-muted">Apasă pe cadou și vezi câte puncte primești azi.</p>}
          </section>

          {/* ÎNTREBAREA ZILEI */}
          {q && (
            <section className="cz-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <ThemeImg src={t.quizBox} emoji="❓" size={44} />
                <h2>Întrebarea zilei</h2>
              </div>
              <p style={{ margin: 0, fontWeight: 800, fontSize: 15, lineHeight: 1.45 }}>{q.question}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {q.options.map((o: string, i: number) => {
                  const cls = q.answered ? (i === q.correctIndex ? ' ok' : i === q.picked ? ' bad' : '') : ''
                  return <button key={i} type="button" className={`cz-opt${cls}`} disabled={q.answered || quizBusy} onClick={e => onAnswer(i, e)}>{o}</button>
                })}
              </div>
              {q.answered && <p className="cz-muted">{q.correct ? '✅ Corect! ' : '❌ Nu de data asta. '}{q.explanation || ''}</p>}
              {quizErr && <p className="cz-muted" style={{ color: '#b42318' }}>{quizErr}</p>}
            </section>
          )}

          {/* VÂNĂTOAREA */}
          <section className="cz-card">
            <h2>{t.emoji} Vânătoarea de azi</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <ThemeImg src={t.hidden.img} emoji={t.hidden.emoji} size={46} />
              <p className="cz-muted" style={{ flex: 1 }}>
                {live.hiddenFound ? <>Ai găsit <b>{t.hidden.name}</b> azi. Mâine se ascunde în alt loc!</> : live.hidden ? <>Azi <b>{t.hidden.name}</b> e ascuns <b>{live.hidden.hint}</b>. Găsește-l și apasă pe el!</> : <>Caută {t.hidden.name} ascuns prin aplicație.</>}
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <ThemeImg src={t.runner.img} emoji={t.runner.emoji} size={46} />
              <p className="cz-muted" style={{ flex: 1 }}>
                Din când în când <b>{t.runner.name}</b> aleargă pe ecran prin aplicație. Prinde-l cu un tap! Prinși azi: <b>{live.missions.find(m => m.key === 'runner')?.today ?? 0}/{live.missions.find(m => m.key === 'runner')?.daily_limit ?? '–'}</b>. Foarte rar apare și <b>{t.golden.name}</b> 🌟
              </p>
            </div>
            <div>
              <p className="cz-muted" style={{ marginBottom: 6 }}>Seria ta: <b>{live.streak % 7 || (live.streak ? 7 : 0)}/7</b> zile — la 7 zile la rând primești bonus.</p>
              <div className="cz-streak">{Array.from({ length: 7 }, (_, i) => <i key={i} className={i < (live.streak % 7 || (live.streak ? 7 : 0)) ? 'on' : ''} />)}</div>
            </div>
          </section>
        </div>
      )}

      <div className="cz-grid">
        {/* CLASAMENT */}
        <section className="cz-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <h2>🏆 Clasament {live.phase === 'live' ? 'LIVE' : live.phase === 'ended' ? 'final' : ''}</h2>
            <span className="cz-muted">Top {c.top_n}</span>
          </div>
          {live.board.length === 0
            ? <p className="cz-muted">{live.phase === 'soon' ? `Clasamentul pornește pe ${fmtDay(c.starts_on)}.` : 'Încă nu are nimeni puncte. Fii primul!'}</p>
            : (
              <div className="cz-board">
                {live.board.map(r => (
                  <div key={r.influencer_id} className={`cz-row${r.influencer_id === live.me.id ? ' me' : ''}`}>
                    <span className="pos">{r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</span>
                    {r.avatar ? <img className="av" src={r.avatar} alt="" /> : <span className="av">{r.name.charAt(0).toUpperCase()}</span>}
                    <span className="nm">{r.name.split(' ')[0]}{r.name.split(' ')[1] ? ` ${r.name.split(' ')[1].charAt(0)}.` : ''}</span>
                    <span className="pt">{r.points.toLocaleString('ro-RO')}</span>
                  </div>
                ))}
                {!inTop && live.me.rank && (
                  <div className="cz-row me"><span className="pos">{live.me.rank}</span><span className="av">Tu</span><span className="nm">Locul tău</span><span className="pt">{live.me.points.toLocaleString('ro-RO')}</span></div>
                )}
              </div>
            )}
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* PREMII */}
          {c.prizes.length > 0 && (
            <section className="cz-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <ThemeImg src={t.trophy} emoji="🏆" size={44} />
                <h2>Premii</h2>
              </div>
              {c.prizes.map(p => (
                <div key={p.place} className="cz-prize">
                  <span className="pl">{p.place}</span>
                  {p.image && <img src={p.image} alt="" style={{ width: 44, height: 44, objectFit: 'contain', borderRadius: 8 }} />}
                  <b style={{ fontSize: 14 }}>{p.title}</b>
                </div>
              ))}
              {c.rules_url && <a href={c.rules_url} target="_blank" rel="noopener noreferrer" style={{ color: '#5a35e6', fontWeight: 800, fontSize: 13 }}>Regulamentul concursului</a>}
            </section>
          )}

          {/* INVITĂ */}
          {(live.referral.influencer || live.referral.brand) && (
            <section className="cz-card">
              <h2>🚀 Cele mai multe puncte</h2>
              <p className="cz-muted">Adu creatori și branduri pe AddFame. Un brand care lansează o campanie îți aduce cele mai multe puncte.</p>
              {live.referral.influencer && <div className="cz-copy"><p>addfame.ro/auth/register?ref={live.referral.influencer}</p><button onClick={() => copy('inf')}>{copied === 'inf' ? 'Copiat' : 'Creatori'}</button></div>}
              {live.referral.brand && <div className="cz-copy"><p>addfame.ro/auth/register?type=brand&amp;bref={live.referral.brand}</p><button onClick={() => copy('brand')}>{copied === 'brand' ? 'Copiat' : 'Branduri'}</button></div>}
              <div className="cz-inv">
                <div><b>{live.invites.creators}</b><span>creatori înscriși cu codul tău</span><i>{live.invites.creatorsCounted} cu puncte</i></div>
                <div><b>{live.invites.brands}</b><span>branduri înscrise cu codul tău</span><i>{live.invites.brandsVerified} verificate · {live.invites.brandsLaunched} cu campanie</i></div>
              </div>
              <p className="cz-muted" style={{ fontSize: 12 }}>Se numără cei înscriși din {fmtDay(c.starts_on)}, ora României. Un creator îți aduce puncte imediat ce are nume, bio, nișe, poză de profil, număr de telefon și un link real de Instagram sau TikTok și intră în aplicație; un brand, după ce e verificat. Conturile duble (același Instagram, TikTok sau telefon) nu aduc puncte.</p>
            </section>
          )}
        </div>
      </div>

      {/* MISIUNI */}
      <section className="cz-card">
        <h2>Cum câștigi puncte</h2>
        <div>
          {live.missions.map(m => {
            const limit = m.daily_limit ? `${m.today}/${m.daily_limit} azi` : m.total_limit ? `${m.total}/${m.total_limit}` : m.total ? `${m.total}×` : ''
            return (
              <div key={m.key} className="cz-m">
                <span className="ic">{ICON[m.key] || '⭐'}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontWeight: 800, fontSize: 14 }}>{m.title}</p>
                  {m.description && <p className="cz-muted" style={{ fontSize: 12.5 }}>{m.description}</p>}
                  {limit && live.phase === 'live' && <span className="done">{limit}{m.earned ? ` · ${m.earned} puncte` : ''}</span>}
                </div>
                <b className="pts">+{m.points}{m.points_max && m.points_max > m.points ? `–${m.points_max}` : ''}</b>
              </div>
            )
          })}
        </div>
        <p className="cz-muted">Punctele din concurs sunt separate de Creator Score. Participă doar profilurile aprobate; conturile care trișează sunt descalificate.</p>
      </section>

      {live.phase === 'ended' && <p className="cz-muted" style={{ textAlign: 'center' }}>Concursul s-a încheiat. Câștigătorii sunt contactați de echipa AddFame. Mulțumim că ai participat! {t.emoji}</p>}
      {days.length === 0 && null}

      {fx.map(f => (
        <span key={f.id}>
          {f.burst && <Burst x={f.x} y={f.y} colors={t.confetti} />}
          <PointsPop x={f.x} y={f.y} text={f.text} onDone={() => setFx(list => list.filter(z => z.id !== f.id))} />
        </span>
      ))}
    </div>
  )
}
