'use client'
// Pagina publică de vot (varianta „Clar”): nominalizații, alegerea, email + telefon, confirmare pe email.
import { useEffect, useMemo, useState } from 'react'
import { fontVars } from '@/lib/fonts'
import { requestAwardVote } from '@/app/actions/awards'

type Nominee = { id: string; name: string; slug: string | null; avatar: string | null; niche: string | null; pct: number | null }
type Award = { id: string; title: string; intro: string | null; endsAt: string; open: boolean; showResults: boolean; prizes: { place: number; label: string; prize?: string }[]; rulesUrl: string | null }

const MEDAL = ['#E8B931', '#BFC4CE', '#C9864F']
const MEDAL_TEXT = ['#3B2A00', '#22242B', '#2E1606']

function left(endsAt: string, now: number) {
  const ms = Math.max(0, new Date(endsAt).getTime() - now)
  const d = Math.floor(ms / 86400000), h = Math.floor(ms % 86400000 / 3600000), m = Math.floor(ms % 3600000 / 60000)
  return d > 0 ? `Mai sunt ${d} ${d === 1 ? 'zi' : 'zile'}` : ms > 0 ? `Mai sunt ${h} h ${m} min` : 'Votarea s-a încheiat'
}
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join('')

export default function VotePage({ award, nominees, preselect }: { award: Award; nominees: Nominee[]; preselect: string | null }) {
  const [picked, setPicked] = useState<string | null>(preselect)
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [agree, setAgree] = useState(false)
  const [website, setWebsite] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(t) }, [])
  useEffect(() => { if (preselect) document.getElementById('vot-form')?.scrollIntoView({ block: 'start' }) }, [preselect])

  const pickedNom = useMemo(() => nominees.find(n => n.id === picked) || null, [nominees, picked])
  const step = sent ? 3 : picked ? 2 : 1

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!picked) return
    setBusy(true); setErr(null)
    const r: any = await requestAwardVote({ awardId: award.id, nomineeId: picked, email, phone, agree, website })
    setBusy(false)
    if (r?.error) setErr(r.error); else setSent(true)
  }

  return (
    <div className={`vt ${fontVars}`}>
      <style>{css}</style>
      <header className="vt-top"><a href="/" className="vt-logo">Add<span>Fame</span></a>{award.rulesUrl && <a href={award.rulesUrl} className="vt-link">Regulament</a>}</header>
      <main className="vt-main">
        <section className="vt-hero">
          <div className="vt-chips"><span className="vt-chip">{award.title}</span><span className="vt-chip vt-chip-warm">{left(award.endsAt, now)}</span></div>
          <h1>Alege {award.title.toLowerCase().startsWith('creatorul') ? 'creatorul anului' : 'favoritul tău'}</h1>
          <p>{award.intro || 'Votează-l pe preferatul tău.'} Ai un singur vot{award.showResults ? '.' : '. Scorurile rămân secrete până la anunțul câștigătorilor.'}</p>
        </section>

        {award.prizes?.length > 0 && (
          <section className="vt-prizes">
            {award.prizes.slice(0, 3).map((p, i) => (
              <div key={p.place} className="vt-prize">
                <span className="vt-medal" style={{ background: MEDAL[i], color: MEDAL_TEXT[i] }}>{p.place}</span>
                <b>{p.label}</b>{p.prize && <span>{p.prize}</span>}
              </div>
            ))}
          </section>
        )}

        {!award.open ? (
          <div className="vt-card vt-done"><b>Votarea s-a încheiat.</b><p>Mulțumim tuturor celor care au votat! Câștigătorii sunt anunțați pe Instagram AddFame.</p></div>
        ) : (
          <>
            <ol className="vt-steps" aria-label="Pașii votului">
              {['Alege', 'Datele tale', 'Confirmă pe email'].map((s, i) => (
                <li key={s} className={step > i ? 'on' : ''}><span>{i + 1}</span>{s}</li>
              ))}
            </ol>

            <section className="vt-grid">
              {nominees.map(n => (
                <div key={n.id} className={`vt-nom ${picked === n.id ? 'sel' : ''}`}>
                  {n.avatar ? <img src={n.avatar} alt="" className="vt-ava" /> : <div className="vt-ava vt-ini">{initials(n.name)}</div>}
                  <div className="vt-nom-txt"><b>{n.name}</b>{n.niche && <span>{n.niche}</span>}</div>
                  {n.pct !== null && <div className="vt-bar" aria-label={`${n.pct}% din voturi`}><i style={{ width: `${n.pct}%` }} /><em>{n.pct}%</em></div>}
                  <button type="button" disabled={sent} onClick={() => { setPicked(n.id); setErr(null); setTimeout(() => document.getElementById('vot-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50) }}>
                    {picked === n.id ? 'Ales' : 'Votează'}
                  </button>
                </div>
              ))}
            </section>

            {pickedNom && !sent && (
              <form id="vot-form" className="vt-card" onSubmit={submit}>
                <h2>Confirmă votul pentru {pickedNom.name}</h2>
                <label>Email<input type="email" required autoComplete="email" placeholder="nume@gmail.com" value={email} onChange={e => setEmail(e.target.value)} /></label>
                <small>Acceptăm adrese Gmail, Yahoo, iCloud sau Outlook.</small>
                <label>Telefon mobil<input type="tel" required autoComplete="tel" placeholder="07xx xxx xxx" value={phone} onChange={e => setPhone(e.target.value)} /></label>
                <input className="vt-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={e => setWebsite(e.target.value)} name="website" />
                <label className="vt-check"><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} />Accept regulamentul. Emailul și telefonul sunt folosite doar ca să verificăm că fiecare persoană votează o singură dată.</label>
                {err && <p className="vt-err" role="alert">{err}</p>}
                <button type="submit" className="vt-primary" disabled={busy || !agree}>{busy ? 'Se trimite…' : 'Trimite linkul de confirmare'}</button>
                <small>Votul se numără după ce apeși linkul primit pe email. Un singur vot pe email și pe telefon.</small>
              </form>
            )}

            {sent && pickedNom && (
              <div id="vot-form" className="vt-card vt-done">
                <b>Verifică emailul</b>
                <p>Ți-am trimis un link la <b>{email}</b>. Apasă „Confirmă votul” în cel mult o oră. Dacă nu-l găsești, uită-te și în Spam sau Promoții.</p>
              </div>
            )}
          </>
        )}
      </main>
      <footer className="vt-foot">Organizator: ADD FAME DIGITAL S.R.L. · addfame.ro</footer>
    </div>
  )
}

const css = `
.vt{min-height:100vh;background:#F6F5FB;color:#17162A;font-family:var(--font-body),system-ui,sans-serif}
.vt *{box-sizing:border-box}
.vt-top{display:flex;justify-content:space-between;align-items:center;padding:16px 20px;background:#fff;border-bottom:1px solid #E6E3F2}
.vt-logo{font-family:var(--font-display),system-ui,sans-serif;font-weight:800;font-size:18px;color:#17162A;text-decoration:none}.vt-logo span{color:#4B3BD6}
.vt-link{font-size:13px;font-weight:600;color:#4B3BD6}
.vt-main{max-width:720px;margin:0 auto;padding:0 20px 32px;display:flex;flex-direction:column;gap:20px}
.vt-hero{padding-top:26px;display:flex;flex-direction:column;gap:12px}
.vt-hero h1{margin:0;font-family:var(--font-display),system-ui,sans-serif;font-weight:800;font-size:clamp(28px,6vw,40px);line-height:1.1;letter-spacing:-.8px;text-wrap:balance}
.vt-hero p{margin:0;font-size:15px;line-height:1.55;color:#4D4A63;max-width:60ch}
.vt-chips{display:flex;gap:6px;flex-wrap:wrap}.vt-chip{font-size:12px;font-weight:700;padding:6px 10px;border-radius:99px;background:#E9E6FF;color:#3326A8}.vt-chip-warm{background:#FFF1DD;color:#8A4B00}
.vt-prizes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.vt-prize{background:#fff;border:1px solid #E6E3F2;border-radius:14px;padding:12px 10px;display:flex;flex-direction:column;gap:6px;align-items:center;text-align:center;font-size:13px}.vt-prize span:not(.vt-medal){font-size:12px;color:#5F5C75;line-height:1.35}
.vt-medal{width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800}
.vt-steps{list-style:none;margin:0;padding:0;display:flex;gap:10px;flex-wrap:wrap;font-size:13px;font-weight:700;color:#5F5C75}
.vt-steps li{display:flex;align-items:center;gap:6px}.vt-steps li span{width:24px;height:24px;border-radius:50%;background:#D9D5EE;color:#4D4A63;display:flex;align-items:center;justify-content:center;font-size:12px}
.vt-steps li.on{color:#17162A}.vt-steps li.on span{background:#4B3BD6;color:#fff}
.vt-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.vt-nom{background:#fff;border:1px solid #E6E3F2;border-radius:18px;padding:14px;display:flex;flex-direction:column;gap:10px;align-items:center;text-align:center}
.vt-nom.sel{border:2px solid #4B3BD6;padding:13px}
.vt-ava{width:84px;height:84px;border-radius:50%;object-fit:cover;background:#ECE9FA}.vt-ini{display:flex;align-items:center;justify-content:center;font-weight:800;font-size:22px;color:#4B3BD6}
.vt-nom-txt{display:flex;flex-direction:column;gap:2px}.vt-nom-txt b{font-size:15px}.vt-nom-txt span{font-size:12px;color:#5F5C75}
.vt-bar{width:100%;position:relative;height:18px;border-radius:9px;background:#ECE9FA;overflow:hidden}.vt-bar i{position:absolute;inset:0 auto 0 0;background:#C9C2F7}.vt-bar em{position:relative;font-style:normal;font-size:11px;font-weight:700;line-height:18px}
.vt-nom button{width:100%;min-height:44px;border-radius:12px;border:1.5px solid #CFC9F2;background:#fff;color:#3326A8;font-weight:700;font-size:14px;font-family:inherit;cursor:pointer}
.vt-nom.sel button{background:#4B3BD6;border-color:#4B3BD6;color:#fff}.vt-nom button:disabled{opacity:.6;cursor:default}
.vt-card{background:#fff;border:1px solid #E6E3F2;border-radius:20px;padding:20px;display:flex;flex-direction:column;gap:12px;scroll-margin-top:16px}
.vt-card h2{margin:0;font-size:18px;font-weight:800}
.vt-card label{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600}
.vt-card input[type=email],.vt-card input[type=tel]{height:48px;border-radius:12px;border:1.5px solid #D9D5EE;padding:0 14px;font-size:16px;font-family:inherit;color:#17162A;background:#fff}
.vt-card input:focus{outline:2px solid #4B3BD6;outline-offset:1px}
.vt-card small{font-size:12px;line-height:1.5;color:#5F5C75;margin-top:-4px}
.vt-check{flex-direction:row!important;align-items:flex-start;gap:10px!important;font-weight:500!important;line-height:1.45;color:#4D4A63}.vt-check input{width:20px;height:20px;margin:0;flex-shrink:0}
.vt-hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}
.vt-err{margin:0;padding:10px 12px;border-radius:10px;background:#FDECEC;color:#9B1C1C;font-size:14px;font-weight:600}
.vt-primary{min-height:50px;border-radius:14px;border:none;background:#4B3BD6;color:#fff;font-weight:700;font-size:15px;font-family:inherit;cursor:pointer}.vt-primary:disabled{opacity:.55;cursor:default}
.vt-done{background:#17162A;color:#fff;border:none}.vt-done p{margin:0;font-size:14px;line-height:1.55;color:#CFCCE0}.vt-done b{font-size:17px}
.vt-foot{padding:22px 20px;font-size:12px;color:#6B6880;text-align:center}
`
