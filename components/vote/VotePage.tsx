'use client'
// Pagina publică de vot — stil „Gala”: fundal închis, auriu, trofeu, numărătoare inversă, carduri cu poze.
// Un singur vot per persoană: serverul verifică emailul și telefonul; pe dispozitiv ținem minte votul ca să nu mai poată alege altceva.
import { useEffect, useMemo, useState } from 'react'
import { fontVars } from '@/lib/fonts'
import { requestAwardVote } from '@/app/actions/awards'

type Nominee = { id: string; name: string; slug: string | null; avatar: string | null; niche: string | null; pct: number | null }
type Award = { id: string; title: string; intro: string | null; endsAt: string; open: boolean; showResults: boolean; prizes: { place: number; label: string; prize?: string }[]; rulesUrl: string | null }
type Mine = { nomineeId: string; name: string; state: 'sent' | 'confirmed' }

const MEDAL = ['#F2C94C', '#D5D9E2', '#D9965F']
const MEDAL_INK = ['#2A1E00', '#1E2027', '#2B1405']
const storeKey = (id: string) => `af-vot-${id}`
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join('')

function parts(endsAt: string, now: number) {
  const ms = Math.max(0, new Date(endsAt).getTime() - now)
  return [
    [Math.floor(ms / 86400000), 'zile'], [Math.floor(ms % 86400000 / 3600000), 'ore'],
    [Math.floor(ms % 3600000 / 60000), 'min'], [Math.floor(ms % 60000 / 1000), 'sec'],
  ] as [number, string][]
}

export default function VotePage({ award, nominees, preselect }: { award: Award; nominees: Nominee[]; preselect: string | null }) {
  const [picked, setPicked] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [agree, setAgree] = useState(false)
  const [website, setWebsite] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [mine, setMine] = useState<Mine | null>(null)
  const [now, setNow] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setNow(Date.now())
    const t = setInterval(() => setNow(Date.now()), 1000)
    try { const m = localStorage.getItem(storeKey(award.id)); if (m) setMine(JSON.parse(m)) } catch {}
    return () => clearInterval(t)
  }, [award.id])
  useEffect(() => { if (preselect && award.open) setPicked(preselect) }, [preselect, award.open])

  const pickedNom = useMemo(() => nominees.find(n => n.id === picked) || null, [nominees, picked])
  const top3 = useMemo(() => award.showResults ? [...nominees].sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0)).slice(0, 3) : [], [nominees, award.showResults])
  const anyVotes = top3.some(n => (n.pct ?? 0) > 0)
  const canVote = award.open && !mine

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!pickedNom) return
    setBusy(true); setErr(null)
    const r: any = await requestAwardVote({ awardId: award.id, nomineeId: pickedNom.id, email, phone, agree, website })
    setBusy(false)
    if (r?.error) { setErr(r.error); return }
    const m: Mine = { nomineeId: pickedNom.id, name: pickedNom.name, state: 'sent' }
    setMine(m); setPicked(null)
    try { localStorage.setItem(storeKey(award.id), JSON.stringify(m)) } catch {}
  }

  function shareLink() {
    const n = nominees.find(x => x.id === mine?.nomineeId)
    const url = `${location.origin}/vot${n?.slug ? '/' + n.slug : ''}`
    const text = `Am votat la ${award.title}! Votează și tu 🏆`
    if (navigator.share) navigator.share({ title: award.title, text, url }).catch(() => {})
    else navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) }).catch(() => {})
  }

  return (
    <div className={`gv ${fontVars}`}>
      <style>{css}</style>
      <header className="gv-top">
        <a href="/" className="gv-logo">AddFame</a>
        {award.rulesUrl && <a href={award.rulesUrl} className="gv-rules">Regulament</a>}
      </header>

      <section className="gv-hero">
        <div className="gv-hero-txt">
          <span className="gv-eyebrow">AddFame Awards · votul publicului</span>
          <h1>{award.title.replace(/\s*(\d{4})$/, '')} <em>{(award.title.match(/(\d{4})$/) || [])[1] || ''}</em></h1>
          <p>{award.intro || 'Votează-l pe preferatul tău.'} Fiecare persoană are un singur vot.</p>
          {award.open ? (
            <div className="gv-count" aria-label="Timp rămas">
              {(now ? parts(award.endsAt, now) : [[0, 'zile'], [0, 'ore'], [0, 'min'], [0, 'sec']] as [number, string][]).map(([v, l]) => (
                <div key={l}><b>{String(v).padStart(2, '0')}</b><span>{l}</span></div>
              ))}
            </div>
          ) : <div className="gv-closed">Votarea s-a încheiat. Mulțumim tuturor celor care au votat!</div>}
        </div>
        <img src="/concurs/christmas/trofeu.webp" alt="" className="gv-trophy" width={384} height={384} />
      </section>

      <main className="gv-main">
        {mine && (
          <section className="gv-mine" role="status">
            <div>
              <b>{mine.state === 'confirmed' ? `Ai votat pentru ${mine.name} ✓` : `Mai ai un pas: confirmă votul pentru ${mine.name}`}</b>
              <p>{mine.state === 'confirmed' ? 'Votul tău a fost înregistrat. Fiecare persoană votează o singură dată.' : 'Ți-am trimis un link pe email. Apasă „Confirmă votul” în cel mult o oră. Verifică și Spam sau Promoții.'}</p>
            </div>
            <button type="button" onClick={shareLink}>{copied ? 'Link copiat ✓' : 'Trimite linkul prietenilor'}</button>
          </section>
        )}

        {award.prizes?.length > 0 && (
          <section className="gv-prizes" aria-label="Premii">
            {award.prizes.slice(0, 3).map((p, i) => (
              <div key={p.place} className="gv-prize" style={{ ['--m' as any]: MEDAL[i] }}>
                <span className="gv-medal" style={{ background: MEDAL[i], color: MEDAL_INK[i] }}>{p.place}</span>
                <b>{p.label}</b>
                {p.prize && <span>{p.prize}</span>}
              </div>
            ))}
          </section>
        )}

        {award.showResults && anyVotes && (
          <section className="gv-podium" aria-label="Clasament live">
            <h2>Clasament live</h2>
            <div className="gv-pod">
              {[1, 0, 2].map(i => top3[i] && (
                <div key={top3[i].id} className={`gv-pod-col p${i + 1}`}>
                  {top3[i].avatar ? <img src={top3[i].avatar!} alt="" style={{ borderColor: MEDAL[i] }} /> : <div className="gv-pod-ini" style={{ borderColor: MEDAL[i] }}>{initials(top3[i].name)}</div>}
                  <b>{top3[i].name.split(' ')[0]}</b>
                  <div className="gv-pod-bar" style={{ background: MEDAL[i], color: MEDAL_INK[i] }}><strong>{i + 1}</strong><span>{top3[i].pct}%</span></div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section aria-label="Nominalizați">
          <div className="gv-sec-head"><h2>Cele 7 nominalizate</h2>{canVote && <span>Apasă pe preferata ta</span>}</div>
          <div className="gv-grid">
            {nominees.map(n => {
              const isMine = mine?.nomineeId === n.id
              return (
                <article key={n.id} className={`gv-card ${isMine ? 'mine' : ''}`}>
                  <div className="gv-photo">
                    {n.avatar ? <img src={n.avatar} alt={n.name} loading="lazy" /> : <div className="gv-ini">{initials(n.name)}</div>}
                    {isMine && <span className="gv-badge">Votul tău</span>}
                  </div>
                  <div className="gv-card-body">
                    <b>{n.name}</b>
                    {n.niche && <span className="gv-niche">{n.niche}</span>}
                    {n.pct !== null && <div className="gv-bar" aria-label={`${n.pct}% din voturi`}><i style={{ width: `${Math.max(n.pct, 2)}%` }} /><em>{n.pct}%</em></div>}
                    {canVote && <button type="button" onClick={() => { setPicked(n.id); setErr(null) }}>Votează</button>}
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      </main>

      <footer className="gv-foot">
        Organizator: ADD FAME DIGITAL S.R.L.{award.rulesUrl && <> · <a href={award.rulesUrl}>Regulament</a></>}
      </footer>

      {pickedNom && canVote && (
        <div className="gv-sheet-wrap" onClick={() => setPicked(null)} onKeyDown={e => { if (e.key === 'Escape') setPicked(null) }}>
          <form className="gv-sheet" role="dialog" aria-modal="true" aria-labelledby="gv-sheet-t" onClick={e => e.stopPropagation()} onSubmit={submit}>
            <button type="button" className="gv-x" aria-label="Închide" onClick={() => setPicked(null)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
            <div className="gv-sheet-who">
              {pickedNom.avatar ? <img src={pickedNom.avatar} alt="" /> : <div className="gv-ini sm">{initials(pickedNom.name)}</div>}
              <div><span>Votezi pentru</span><b id="gv-sheet-t">{pickedNom.name}</b></div>
            </div>
            <p className="gv-warn">Ai un singur vot. După confirmare nu îl mai poți schimba.</p>
            <label>Email<input type="email" required autoComplete="email" placeholder="nume@gmail.com" value={email} onChange={e => setEmail(e.target.value)} /></label>
            <small>Gmail, Yahoo, iCloud sau Outlook.</small>
            <label>Telefon mobil<input type="tel" required autoComplete="tel" placeholder="07xx xxx xxx" value={phone} onChange={e => setPhone(e.target.value)} /></label>
            <input className="gv-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={website} onChange={e => setWebsite(e.target.value)} />
            <label className="gv-check"><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} /><span>Accept <a href={award.rulesUrl || '/regulament-votare'} target="_blank">regulamentul</a>. Emailul și telefonul sunt folosite doar ca să verificăm că votezi o singură dată.</span></label>
            {err && <p className="gv-err" role="alert">{err}</p>}
            <button type="submit" className="gv-go" disabled={busy || !agree}>{busy ? 'Se trimite…' : 'Votează și primește linkul de confirmare'}</button>
          </form>
        </div>
      )}
    </div>
  )
}

const css = `
.gv{min-height:100vh;background:#0E0B1F;background-image:radial-gradient(ellipse 80% 50% at 70% 0%,rgba(242,201,76,.16),transparent 70%);color:#F4F1FF;font-family:var(--font-body),system-ui,sans-serif}
.gv *{box-sizing:border-box}
.gv a{color:#F2C94C}
.gv-top{max-width:1040px;margin:0 auto;display:flex;justify-content:space-between;align-items:center;padding:18px 20px}
.gv .gv-logo{font-family:var(--font-display),system-ui,sans-serif;font-weight:800;font-size:20px;color:#fff;text-decoration:none;letter-spacing:-.3px}
.gv .gv-rules{font-size:13px;font-weight:700;color:#E9E3C8}
.gv-hero{max-width:1040px;margin:0 auto;padding:12px 20px 8px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:16px;align-items:center}
.gv-hero-txt{display:flex;flex-direction:column;gap:14px}
.gv-eyebrow{font-size:12px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;color:#F2C94C}
.gv-hero h1{margin:0;font-family:var(--font-display),system-ui,sans-serif;font-weight:800;font-size:clamp(36px,7vw,64px);line-height:1;letter-spacing:-1.5px;text-wrap:balance}
.gv-hero h1 em{font-style:normal;color:#F2C94C}
.gv-hero p{margin:0;font-size:16px;line-height:1.55;color:#C9C3E3;max-width:52ch}
.gv-trophy{width:clamp(120px,26vw,260px);height:auto;filter:drop-shadow(0 18px 40px rgba(242,201,76,.35))}
.gv-count{display:grid;grid-template-columns:repeat(4,minmax(0,72px));gap:8px}
.gv-count div{background:#1A1533;border:1px solid #2E2850;border-radius:14px;padding:10px 0;text-align:center;display:flex;flex-direction:column;gap:2px}
.gv-count b{font-family:var(--font-display),system-ui,sans-serif;font-size:24px;font-variant-numeric:tabular-nums}
.gv-count span{font-size:11px;color:#A9A2C8}
.gv-closed{padding:12px 14px;border-radius:12px;background:#1A1533;color:#F2C94C;font-weight:700}
.gv-main{max-width:1040px;margin:0 auto;padding:20px 20px 32px;display:flex;flex-direction:column;gap:28px}
.gv h2{margin:0;font-family:var(--font-display),system-ui,sans-serif;font-size:22px;font-weight:800;letter-spacing:-.3px}
.gv-mine{display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between;background:#F2C94C;color:#241A00;border-radius:18px;padding:16px 18px}
.gv-mine b{font-size:17px}.gv-mine p{margin:4px 0 0;font-size:14px;line-height:1.5;color:#4A3A07;max-width:60ch}
.gv-mine button{min-height:44px;padding:0 16px;border-radius:12px;border:none;background:#241A00;color:#F2C94C;font-weight:800;font-size:14px;font-family:inherit;cursor:pointer}
.gv-prizes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.gv-prize{background:#17132C;border:1px solid #2A2448;border-top:3px solid var(--m);border-radius:16px;padding:16px 12px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px}
.gv-prize b{font-size:15px}.gv-prize span:not(.gv-medal){font-size:12.5px;line-height:1.4;color:#C9C3E3}
.gv-medal{width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-family:var(--font-display),system-ui,sans-serif}
.gv-podium{display:flex;flex-direction:column;gap:14px}
.gv-pod{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;align-items:end;max-width:520px}
.gv-pod-col{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center}
.gv-pod-col img,.gv-pod-ini{width:64px;height:64px;border-radius:50%;object-fit:cover;border:3px solid;background:#2A2545}
.gv-pod-ini{display:flex;align-items:center;justify-content:center;font-weight:800}
.gv-pod-col.p1 img,.gv-pod-col.p1 .gv-pod-ini{width:80px;height:80px}
.gv-pod-col b{font-size:14px}
.gv-pod-bar{width:100%;border-radius:12px 12px 0 0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;height:64px}
.gv-pod-col.p1 .gv-pod-bar{height:92px}.gv-pod-col.p3 .gv-pod-bar{height:50px}
.gv-pod-bar strong{font-family:var(--font-display),system-ui,sans-serif;font-size:22px}.gv-pod-bar span{font-size:12px;font-weight:800}
.gv-sec-head{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:14px}.gv-sec-head span{font-size:13px;color:#A9A2C8}
.gv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px}
.gv-card{background:#17132C;border:1px solid #2A2448;border-radius:20px;overflow:hidden;display:flex;flex-direction:column;transition:transform .15s,border-color .15s}
.gv-card:hover{transform:translateY(-2px);border-color:#4A4070}
.gv-card.mine{border:2px solid #F2C94C}
.gv-photo{position:relative;aspect-ratio:4/5;background:#2A2545}
.gv-photo img{width:100%;height:100%;object-fit:cover;display:block}
.gv-ini{width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-family:var(--font-display),system-ui,sans-serif;font-weight:800;font-size:34px;color:#F2C94C}
.gv-ini.sm{width:56px;height:56px;border-radius:50%;background:#2A2545;font-size:18px}
.gv-badge{position:absolute;top:10px;left:10px;padding:5px 10px;border-radius:99px;background:#F2C94C;color:#241A00;font-size:12px;font-weight:800}
.gv-card-body{padding:12px;display:flex;flex-direction:column;gap:8px;flex:1}
.gv-card-body b{font-size:15px;line-height:1.25}
.gv-niche{align-self:flex-start;font-size:11.5px;font-weight:700;padding:3px 8px;border-radius:99px;background:#241E42;color:#C9C3E3}
.gv-bar{position:relative;height:20px;border-radius:10px;background:#241E42;overflow:hidden;margin-top:auto}
.gv-bar i{position:absolute;inset:0 auto 0 0;background:#6E5FD0;border-radius:10px}
.gv-bar em{position:relative;display:block;text-align:center;font-style:normal;font-size:11.5px;font-weight:800;line-height:20px}
.gv-card-body button{min-height:44px;border-radius:12px;border:none;background:#F2C94C;color:#241A00;font-weight:800;font-size:14px;font-family:inherit;cursor:pointer;margin-top:auto}
.gv-card-body .gv-bar+button{margin-top:0}
.gv-card-body button:hover{background:#FFD866}
.gv-foot{padding:24px 20px 40px;text-align:center;font-size:12.5px;color:#8C86A8}
.gv-sheet-wrap{position:fixed;inset:0;z-index:50;background:rgba(8,6,20,.72);display:flex;align-items:flex-end;justify-content:center;padding:0}
.gv-sheet{position:relative;width:100%;max-width:480px;max-height:92vh;overflow:auto;background:#F4F1FF;color:#17132C;border-radius:24px 24px 0 0;padding:22px 20px calc(22px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:12px}
@media(min-width:640px){.gv-sheet-wrap{align-items:center;padding:20px}.gv-sheet{border-radius:24px}}
.gv .gv-sheet a{color:#4B3BD6;font-weight:700}
.gv-x{position:absolute;top:12px;right:12px;width:44px;height:44px;border-radius:50%;border:none;background:#E6E1F7;color:#17132C;display:flex;align-items:center;justify-content:center;cursor:pointer}
.gv-sheet-who{display:flex;align-items:center;gap:12px;padding-right:48px}
.gv-sheet-who img{width:56px;height:56px;border-radius:50%;object-fit:cover;border:3px solid #F2C94C}
.gv-sheet-who span{font-size:12px;font-weight:700;color:#5B557A;text-transform:uppercase;letter-spacing:1px}
.gv-sheet-who b{display:block;font-family:var(--font-display),system-ui,sans-serif;font-size:20px;line-height:1.2}
.gv-warn{margin:0;padding:10px 12px;border-radius:12px;background:#FFF4D6;color:#6A4A00;font-size:13px;font-weight:700}
.gv-sheet label{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:700}
.gv-sheet input[type=email],.gv-sheet input[type=tel]{height:50px;border-radius:12px;border:1.5px solid #D6D1EA;padding:0 14px;font-size:16px;font-family:inherit;color:#17132C;background:#fff}
.gv-sheet input:focus{outline:2px solid #4B3BD6;outline-offset:1px}
.gv-sheet small{font-size:12px;color:#5B557A;margin-top:-6px}
.gv-sheet .gv-check{flex-direction:row;align-items:flex-start;gap:10px;font-weight:500;line-height:1.45;color:#4A4466}
.gv-check input{width:20px;height:20px;margin:0;flex-shrink:0}
.gv-hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}
.gv-err{margin:0;padding:10px 12px;border-radius:10px;background:#FDECEC;color:#9B1C1C;font-size:14px;font-weight:700}
.gv-go{min-height:52px;border-radius:14px;border:none;background:#17132C;color:#F2C94C;font-weight:800;font-size:15px;font-family:inherit;cursor:pointer}
.gv-go:disabled{opacity:.5;cursor:default}
@media(max-width:560px){.gv-hero{grid-template-columns:minmax(0,1fr)}.gv-trophy{position:absolute;right:12px;top:64px;width:110px;opacity:.95}.gv-hero{position:relative}.gv-hero-txt h1,.gv-hero-txt p,.gv-eyebrow{padding-right:96px}.gv-hero-txt .gv-count{padding-right:0}.gv-prizes{grid-template-columns:minmax(0,1fr)}.gv-prize{flex-direction:row;flex-wrap:wrap;text-align:left;border-top:1px solid #2A2448;border-left:4px solid var(--m)}.gv-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(prefers-reduced-motion:reduce){.gv-card{transition:none}.gv-card:hover{transform:none}}
`
