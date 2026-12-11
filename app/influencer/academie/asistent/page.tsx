'use client'
// „Asistentul tău virtual” (Academie, doar Academy Members): alegi un clip, scoatem câteva cadre chiar pe telefon
// (clipul nu se încarcă nicăieri), iar asistentul AI îți spune ce merge și ce să schimbi. 15 analize pe lună.
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useIsNativeApp } from '@/lib/native-app'
import { ASSISTANT_MONTHLY_CREDITS, GOALS, PLATFORMS, type AssistantResult } from '@/lib/academy-assistant'

type Item = { id: string; created_at: string; goal: string; platform: string; score: number; result: AssistantResult; thumb: string | null }
type State = { member: boolean; limit: number; used?: number; left?: number; name?: string; history?: Item[]; error?: string }
type Frames = { frames: string[]; times: number[]; duration: number; thumb: string | null }

const LOADING = [
  'Mă uit la primele 3 secunde…',
  'Caut momentul în care apare produsul…',
  'Verific lumina și cadrele…',
  'Citesc textul de pe ecran…',
  'Mă gândesc la hook-uri mai bune…',
  'Îți scriu ce să schimbi la următorul clip…',
]

function wait(el: HTMLVideoElement, ev: string, ms: number) {
  return new Promise<void>((res, rej) => {
    const t = setTimeout(() => { el.removeEventListener(ev, ok); rej(new Error('timeout')) }, ms)
    const ok = () => { clearTimeout(t); el.removeEventListener(ev, ok); res() }
    el.addEventListener(ev, ok)
  })
}

function pickTimes(d: number): number[] {
  const end = Math.max(0.3, d - 0.3)
  if (d <= 4) return Array.from({ length: 5 }, (_, k) => Math.min(end, 0.15 + (end - 0.15) * k / 4))
  const early = [0.2, 1.0, 2.2]
  const rest = Math.min(9, Math.max(3, Math.round(d / 4)))
  const out = [...early]
  for (let k = 0; k < rest; k++) out.push(3 + (end - 3) * k / Math.max(1, rest - 1))
  return out.slice(0, 12)
}

async function extractFrames(file: File): Promise<Frames> {
  const url = URL.createObjectURL(file)
  const v = document.createElement('video')
  v.muted = true; v.playsInline = true; v.preload = 'auto'
  v.setAttribute('playsinline', ''); v.setAttribute('muted', '')
  v.src = url
  try {
    if (!(v.readyState >= 1)) await wait(v, 'loadedmetadata', 15000)
    const d = v.duration
    if (!isFinite(d) || d <= 0) throw new Error('durata')
    try { await v.play(); v.pause() } catch { /* unele browsere nu permit, e ok */ }
    const times = pickTimes(d)
    const c = document.createElement('canvas')
    const frames: string[] = []
    let thumb: string | null = null
    for (const t of times) {
      v.currentTime = t
      await wait(v, 'seeked', 8000)
      const w = v.videoWidth, h = v.videoHeight
      if (!w || !h) throw new Error('cadru')
      const s = Math.min(1, 640 / Math.max(w, h))
      c.width = Math.round(w * s); c.height = Math.round(h * s)
      const ctx = c.getContext('2d')!
      ctx.drawImage(v, 0, 0, c.width, c.height)
      let jpg = c.toDataURL('image/jpeg', 0.72)
      if (jpg.length > 240_000) jpg = c.toDataURL('image/jpeg', 0.5)
      if (jpg.length > 240_000) jpg = c.toDataURL('image/jpeg', 0.32)
      frames.push(jpg)
      if (!thumb && t >= 0.9) {
        const tc = document.createElement('canvas')
        const ts = 180 / Math.max(w, h)
        tc.width = Math.round(w * ts); tc.height = Math.round(h * ts)
        tc.getContext('2d')!.drawImage(v, 0, 0, tc.width, tc.height)
        thumb = tc.toDataURL('image/jpeg', 0.6)
      }
    }
    return { frames, times, duration: d, thumb }
  } finally {
    URL.revokeObjectURL(url)
    v.removeAttribute('src'); try { v.load() } catch { /* ok */ }
  }
}

const fmtDate = (s: string) => new Date(s).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long' })

export default function AsistentPage() {
  const native = useIsNativeApp()
  const [st, setSt] = useState<State | null>(null)
  const [fr, setFr] = useState<Frames | null>(null)
  const [reading, setReading] = useState(false)
  const [goal, setGoal] = useState('collab')
  const [platform, setPlatform] = useState('reels')
  const [script, setScript] = useState('')
  const [about, setAbout] = useState('')
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)
  const [err, setErr] = useState<string | null>(null)
  const [res, setRes] = useState<AssistantResult | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [guide, setGuide] = useState<boolean | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const resRef = useRef<HTMLDivElement>(null)

  const load = () => fetch('/api/academy/asistent', { cache: 'no-store' }).then(r => r.json()).then(setSt).catch(() => setSt({ member: false, limit: ASSISTANT_MONTHLY_CREDITS, error: 'Nu am putut încărca asistentul.' }))
  useEffect(() => { load() }, [])
  useEffect(() => {
    if (!busy) return
    const t = setInterval(() => setTick(x => x + 1), 2600)
    return () => clearInterval(t)
  }, [busy])

  async function onFile(f: File | undefined) {
    if (!f) return
    setErr(null); setRes(null); setFr(null); setReading(true)
    try {
      setFr(await extractFrames(f))
    } catch {
      setErr('Nu am putut citi clipul în browserul ăsta. Încearcă din telefon sau exportă clipul ca MP4.')
    } finally {
      setReading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function analyze() {
    if (!fr || busy) return
    setBusy(true); setErr(null); setRes(null); setTick(0)
    try {
      const r = await fetch('/api/academy/asistent', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ frames: fr.frames, times: fr.times, duration: fr.duration, thumb: fr.thumb, goal, platform, script, about }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok || !j.success) { setErr(j.error || 'Nu a mers. Încearcă din nou.'); return }
      setRes(j.result)
      setSt(s => s ? { ...s, left: j.left, used: (s.limit - j.left), history: j.item ? [j.item, ...(s.history || [])] : s.history } : s)
      setTimeout(() => resRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80)
    } catch {
      setErr('Nu a mers. Verifică internetul și încearcă din nou.')
    } finally { setBusy(false) }
  }

  const left = st?.left ?? 0
  const limit = st?.limit ?? ASSISTANT_MONTHLY_CREDITS
  const ring = Math.round((left / limit) * 100)

  return (
    <div className="as">
      <style>{CSS}</style>
      <div className="as-wrap">
        <Link href="/influencer/academie" className="as-back">← Academia</Link>

        <section className="as-hero">
          <div className="as-hero-t">
            <span className="as-tag"><Spark /> Doar pentru Academy Members</span>
            <h1>Asistentul tău virtual</h1>
            <p>Arată-i un clip și îți spune sincer ce merge, ce nu și ce să schimbi la următorul. Ca un mentor care se uită cu tine la fiecare cadru.</p>
          </div>
          {st?.member && !st.error && (
            <div className="as-cred" aria-label={`${left} din ${limit} analize rămase luna asta`}>
              <div className="as-ring" style={{ background: `conic-gradient(#b9ff66 ${ring}%, rgba(255,255,255,.14) 0)` }}><span><b>{left}</b><i>din {limit}</i></span></div>
              <small>analize rămase<br />luna asta</small>
            </div>
          )}
        </section>

        {!st && <p className="as-muted">Se încarcă…</p>}

        {st && !st.error && <Guide open={guide ?? !(st.history || []).length} onToggle={() => setGuide(!(guide ?? !(st.history || []).length))} limit={limit} />}

        {st && !st.member && (
          <section className="as-card as-lock">
            <span className="as-lock-i"><Spark /></span>
            <h2>Asistentul e inclus în Academy Member</h2>
            <p className="as-muted">Membrii primesc {limit} analize de clip pe lună: notă pe 10, hook-ul verificat, ce să schimbi și hook-uri mai bune, scrise pentru clipul tău.</p>
            {!native && <Link href="/influencer/academie#academy-member" className="as-btn">Vezi Academy Member</Link>}
          </section>
        )}

        {st?.member && st.error && <section className="as-card"><p>{st.error}</p></section>}

        {st?.member && !st.error && (<>
          <section className="as-card">
            <div className="as-step"><span>1</span><h2>Alege clipul</h2></div>
            <input ref={fileRef} type="file" accept="video/*" hidden onChange={e => onFile(e.target.files?.[0])} />
            {!fr && (
              <button type="button" className="as-drop" onClick={() => fileRef.current?.click()} disabled={reading}>
                <span className="as-drop-i"><Film /></span>
                <b>{reading ? 'Mă uit prin clip…' : 'Alege un clip din galerie'}</b>
                <small>Reel, TikTok sau UGC, vertical. Clipul rămâne pe telefonul tău: luăm doar câteva cadre.</small>
              </button>
            )}
            {fr && (
              <div className="as-frames-w">
                <div className="as-frames">
                  {fr.frames.map((f, k) => (
                    <figure key={k}><img src={f} alt={`Cadrul ${k + 1}`} /><figcaption>{fr.times[k].toFixed(1)}s</figcaption></figure>
                  ))}
                </div>
                <div className="as-row">
                  <span className="as-muted">{fr.frames.length} cadre · {Math.round(fr.duration)} secunde</span>
                  <button type="button" className="as-link" onClick={() => { setFr(null); setRes(null); fileRef.current?.click() }}>Alt clip</button>
                </div>
              </div>
            )}
          </section>

          <section className="as-card">
            <div className="as-step"><span>2</span><h2>Spune-i despre clip</h2></div>
            <div className="as-lbl">Ce fel de clip e?</div>
            <div className="as-chips">
              {Object.entries(GOALS).map(([k, v]) => <button key={k} type="button" className={`as-chip ${goal === k ? 'on' : ''}`} onClick={() => setGoal(k)}>{v}</button>)}
            </div>
            <div className="as-lbl">Unde îl postezi?</div>
            <div className="as-chips">
              {Object.entries(PLATFORMS).map(([k, v]) => <button key={k} type="button" className={`as-chip ${platform === k ? 'on' : ''}`} onClick={() => setPlatform(k)}>{v}</button>)}
            </div>
            <label className="as-lbl" htmlFor="as-script">Ce spui în clip <i>(opțional, dar ajută mult)</i></label>
            <textarea id="as-script" className="as-ta" rows={4} value={script} onChange={e => setScript(e.target.value)} placeholder="Lipește voice-over-ul sau textul pe care îl spui. Asistentul vede cadrele, dar nu aude sunetul." />
            <label className="as-lbl" htmlFor="as-about">Despre produs sau brief <i>(opțional)</i></label>
            <textarea id="as-about" className="as-ta" rows={2} value={about} onChange={e => setAbout(e.target.value)} placeholder="Ex.: ser hidratant, brandul vrea să arăt textura și codul de reducere" />
          </section>

          <button type="button" className="as-go" onClick={analyze} disabled={!fr || busy || left <= 0}>
            {busy ? <><span className="as-spin" /> {LOADING[tick % LOADING.length]}</>
              : left <= 0 ? 'Ai folosit toate analizele lunii'
              : <><Spark /> Cere părerea asistentului · 1 analiză</>}
          </button>
          {!fr && !busy && <p className="as-muted as-c">Alege întâi un clip.</p>}
          {err && <p className="as-err">{err}</p>}

          {res && <div ref={resRef}><ResultView r={res} /></div>}

          {(st.history || []).length > 0 && (
            <section className="as-card">
              <h2 style={{ fontSize: 18 }}>Analizele tale</h2>
              <div className="as-hist">
                {(st.history || []).map(h => (
                  <div key={h.id} className="as-h">
                    <button type="button" className="as-h-row" onClick={() => setOpen(open === h.id ? null : h.id)} aria-expanded={open === h.id}>
                      {h.thumb ? <img src={h.thumb} alt="" /> : <span className="as-h-ph"><Film /></span>}
                      <span className="as-h-t"><b>{h.result?.verdict}</b><small>{fmtDate(h.created_at)} · {GOALS[h.goal] || ''}</small></span>
                      <span className={`as-h-n ${scoreTone(h.score)}`}>{h.score}</span>
                    </button>
                    {open === h.id && h.result && <ResultView r={h.result} compact />}
                  </div>
                ))}
              </div>
            </section>
          )}
        </>)}
      </div>
    </div>
  )
}

function Guide({ open, onToggle, limit }: { open: boolean; onToggle: () => void; limit: number }) {
  return (
    <section className="as-card as-guide">
      <button type="button" className="as-guide-h" onClick={onToggle} aria-expanded={open}>
        <span className="as-guide-i" aria-hidden="true">?</span>
        <span><b>Cum folosești asistentul</b><small>{open ? 'Ascunde ghidul' : '4 pași, 1 minut de citit'}</small></span>
        <span className="as-guide-c" aria-hidden="true">{open ? '–' : '+'}</span>
      </button>
      {open && (<>
        <ol className="as-how">
          <li><span>1</span><div><b>Alege un clip din galerie</b><p>Un Reel, un TikTok sau un clip UGC, vertical. Nu trebuie să fie publicat: e chiar mai util să-l verifici <b>înainte</b> să-l postezi sau să-l trimiți brandului.</p></div></li>
          <li><span>2</span><div><b>Spune-i ce fel de clip e</b><p>UGC pentru reclamă, colaborare sau conținut propriu. Asistentul judecă diferit: la UGC caută produsul și beneficiile, la conținut propriu caută povestea și comunitatea.</p></div></li>
          <li><span>3</span><div><b>Lipește ce spui în clip</b><p>Asistentul vede cadrele, dar <b>nu aude sunetul</b>. Dacă îi dai voice-over-ul sau dialogul, îți poate spune și dacă mesajul e clar și dacă ai un CTA bun.</p></div></li>
          <li><span>4</span><div><b>Citește și aplică la următorul clip</b><p>Primești o notă pe 10, părerea despre hook, ce merge, ce să schimbi (cele mai importante 3 lucruri) și hook-uri noi pe care le poți copia.</p></div></li>
        </ol>
        <div className="as-tips">
          <div className="as-tip ok"><b>Ca să primești cel mai bun feedback</b><ul>
            <li>Alege clipul final, cu textul de pe ecran pus.</li>
            <li>Scrie la „Despre produs” ce ți-a cerut brandul (mesajele obligatorii, codul de reducere).</li>
            <li>Trimite aceeași idee în 2 variante și compară notele.</li>
          </ul></div>
          <div className="as-tip"><b>Bine de știut</b><ul>
            <li>Ai <b>{limit} analize pe lună</b>, iar fiecare clip consumă una. Se reînnoiesc pe 1 ale lunii.</li>
            <li>Dacă asistentul dă eroare, analiza <b>nu</b> se consumă.</li>
            <li>Clipul rămâne pe telefonul tău: trimitem doar câteva cadre, ca imagini.</li>
            <li>E un mentor, nu un judecător: părerea lui te ajută să crești, dar decizia finală e a ta și a brandului.</li>
          </ul></div>
        </div>
      </>)}
    </section>
  )
}

const scoreTone = (n: number) => (n >= 8 ? 'g' : n >= 5 ? 'y' : 'r')
const STARE: Record<string, string> = { bine: 'Bine', atentie: 'De lucrat', problema: 'Problemă' }

function ResultView({ r, compact }: { r: AssistantResult; compact?: boolean }) {
  const [copied, setCopied] = useState<number | null>(null)
  const copy = async (t: string, k: number) => { try { await navigator.clipboard.writeText(t); setCopied(k); setTimeout(() => setCopied(null), 1500) } catch { /* selectează manual */ } }
  return (
    <section className={`as-res ${compact ? 'compact' : ''}`}>
      <div className="as-res-top">
        <div className={`as-score ${scoreTone(r.nota)}`}><b>{r.nota}</b><i>/10</i></div>
        <div><span className="as-k">Verdictul asistentului</span><p className="as-verdict">{r.verdict}</p></div>
      </div>
      {r.lauda && <div className="as-praise"><span>👏</span><p><b>Ce ai făcut cel mai bine:</b> {r.lauda}</p></div>}
      <div className="as-blk">
        <div className="as-blk-h"><span className="as-k">Hook-ul (primele 3 secunde)</span><span className={`as-mini ${scoreTone(r.hook.nota)}`}>{r.hook.nota}/10</span></div>
        {r.hook.ce_merge && <p><b>Ce merge:</b> {r.hook.ce_merge}</p>}
        {r.hook.de_imbunatatit && <p><b>De îmbunătățit:</b> {r.hook.de_imbunatatit}</p>}
      </div>
      <div className="as-top3">
        <span className="as-k">Schimbă asta la următorul clip</span>
        <ol>{r.top3.map((t, k) => <li key={k}><span>{k + 1}</span><p>{t}</p></li>)}</ol>
      </div>
      {r.sectiuni.length > 0 && (
        <div className="as-secs">
          {r.sectiuni.map((s, k) => (
            <div key={k} className="as-sec"><div className="as-sec-h"><b>{s.titlu}</b><span className={`as-st ${s.stare}`}>{STARE[s.stare]}</span></div><p>{s.comentariu}</p></div>
          ))}
        </div>
      )}
      {r.hook_alternative.length > 0 && (
        <div className="as-blk">
          <span className="as-k">Hook-uri pe care le poți încerca</span>
          {r.hook_alternative.map((h, k) => (
            <div key={k} className="as-hook"><p>„{h}”</p><button type="button" onClick={() => copy(h, k)}>{copied === k ? 'Copiat' : 'Copiază'}</button></div>
          ))}
        </div>
      )}
    </section>
  )
}

function Spark() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l1.9 5.7L19.6 9.6 13.9 11.5 12 17.2 10.1 11.5 4.4 9.6 10.1 7.7z" /><path d="M19 15l.9 2.6 2.6.9-2.6.9L19 22l-.9-2.6-2.6-.9 2.6-.9z" /></svg> }
function Film() { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4" /></svg> }

const CSS = `
.as{min-height:100%;background:#f6f6fc;color:#14123a;padding:20px 16px 40px}
.as-wrap{max-width:720px;margin:0 auto;display:flex;flex-direction:column;gap:16px}
.as-back{font-size:14px;font-weight:700;color:#5a35e6;text-decoration:none;align-self:flex-start}
.as-muted{color:#6b6890;font-size:14px;margin:0}
.as-c{text-align:center}
.as-hero{background:radial-gradient(120% 140% at 0% 0%,#5a35e6 0%,#2b1d7a 45%,#14123a 100%);color:#fff;border-radius:24px;padding:22px;display:flex;gap:18px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.as-hero-t{flex:1 1 300px;display:flex;flex-direction:column;gap:8px;min-width:0}
.as-hero h1{margin:0;font-size:28px;line-height:1.1;font-weight:800;text-wrap:balance}
.as-hero p{margin:0;color:#d9d4ff;font-size:15px;line-height:1.5}
.as-tag{display:inline-flex;align-items:center;gap:6px;align-self:flex-start;font-size:12px;font-weight:800;letter-spacing:.02em;background:rgba(185,255,102,.14);color:#b9ff66;padding:6px 10px;border-radius:999px}
.as-cred{display:flex;flex-direction:column;align-items:center;gap:6px}
.as-cred small{font-size:12px;color:#c9c3ff;text-align:center;line-height:1.3}
.as-ring{width:92px;height:92px;border-radius:50%;display:flex;align-items:center;justify-content:center}
.as-ring span{width:74px;height:74px;border-radius:50%;background:#1d1659;display:flex;flex-direction:column;align-items:center;justify-content:center}
.as-ring b{font-size:26px;font-weight:800;line-height:1;font-variant-numeric:tabular-nums}
.as-ring i{font-style:normal;font-size:11px;color:#c9c3ff}
.as-card{background:#fff;border:1.5px solid #ebe9f5;border-radius:20px;padding:18px;display:flex;flex-direction:column;gap:12px}
.as-card h2{margin:0;font-size:17px;font-weight:800}
.as-step{display:flex;align-items:center;gap:10px}
.as-step span{width:28px;height:28px;border-radius:50%;background:#eee9ff;color:#5a35e6;font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center;flex:none}
.as-drop{border:2px dashed #cfc6ff;background:#faf8ff;border-radius:18px;padding:22px 16px;display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer;font-family:inherit;color:#14123a;text-align:center}
.as-drop:disabled{opacity:.7}
.as-drop b{font-size:16px}
.as-drop small{color:#6b6890;font-size:13px;line-height:1.4;max-width:360px}
.as-drop-i{width:48px;height:48px;border-radius:16px;background:#5a35e6;color:#fff;display:flex;align-items:center;justify-content:center}
.as-frames-w{display:flex;flex-direction:column;gap:8px}
.as-frames{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px}
.as-frames figure{margin:0;flex:none;width:64px;display:flex;flex-direction:column;gap:3px}
.as-frames img{width:64px;height:114px;object-fit:cover;border-radius:10px;background:#eee}
.as-frames figcaption{font-size:11px;color:#6b6890;text-align:center;font-variant-numeric:tabular-nums}
.as-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
.as-link{background:none;border:none;color:#5a35e6;font-weight:800;font-size:14px;cursor:pointer;font-family:inherit;padding:6px 0}
.as-lbl{font-size:13px;font-weight:800;color:#14123a;margin-top:2px}
.as-lbl i{font-style:normal;font-weight:600;color:#8a86ab}
.as-chips{display:flex;flex-wrap:wrap;gap:8px}
.as-chip{border:1.5px solid #e3e0f2;background:#fff;color:#14123a;border-radius:999px;padding:9px 13px;font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;min-height:40px}
.as-chip.on{background:#14123a;border-color:#14123a;color:#fff}
.as-ta{width:100%;box-sizing:border-box;border:1.5px solid #e3e0f2;border-radius:14px;padding:12px;font-size:16px;font-family:inherit;color:#14123a;resize:vertical;outline:none}
.as-ta:focus{border-color:#5a35e6}
.as-go{display:flex;align-items:center;justify-content:center;gap:8px;min-height:56px;border:none;border-radius:18px;background:linear-gradient(135deg,#5a35e6,#9030f0);color:#fff;font-size:16px;font-weight:800;cursor:pointer;font-family:inherit;padding:0 18px;box-shadow:0 14px 30px -14px rgba(90,53,230,.7);text-align:center}
.as-go:disabled{background:#d9d5ea;color:#6b6890;box-shadow:none;cursor:not-allowed}
.as-spin{width:18px;height:18px;border-radius:50%;border:2.5px solid rgba(255,255,255,.35);border-top-color:#fff;animation:as-r .8s linear infinite;flex:none}
@keyframes as-r{to{transform:rotate(360deg)}}
.as-err{margin:0;background:#fdecea;color:#9b1c1c;border-radius:14px;padding:12px 14px;font-size:14px;font-weight:600}
.as-lock{align-items:center;text-align:center}
.as-lock-i{width:52px;height:52px;border-radius:18px;background:#eee9ff;color:#5a35e6;display:flex;align-items:center;justify-content:center}
.as-btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 18px;border-radius:14px;background:#5a35e6;color:#fff;text-decoration:none;font-weight:800}
.as-res{background:#fff;border:1.5px solid #ebe9f5;border-radius:22px;padding:18px;display:flex;flex-direction:column;gap:14px;animation:as-in .4s ease}
.as-res.compact{border:none;padding:6px 0 4px;animation:none}
@keyframes as-in{from{opacity:.4;transform:translateY(8px)}to{opacity:1;transform:none}}
.as-res-top{display:flex;gap:14px;align-items:center}
.as-score{width:74px;height:74px;border-radius:22px;display:flex;align-items:baseline;justify-content:center;padding-top:16px;box-sizing:border-box;flex:none}
.as-score b{font-size:32px;font-weight:800;line-height:1}
.as-score i{font-style:normal;font-size:13px;font-weight:700;opacity:.7}
.as-score.g,.as-mini.g,.as-h-n.g{background:#dcf5ec;color:#14532d}
.as-score.y,.as-mini.y,.as-h-n.y{background:#fff1c2;color:#7a5200}
.as-score.r,.as-mini.r,.as-h-n.r{background:#fdecea;color:#9b1c1c}
.as-k{font-size:11.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#6b6890}
.as-verdict{margin:3px 0 0;font-size:17px;font-weight:700;line-height:1.35}
.as-praise{display:flex;gap:10px;background:#f2fbf6;border-radius:14px;padding:12px}
.as-praise p{margin:0;font-size:14.5px;line-height:1.45}
.as-blk{display:flex;flex-direction:column;gap:6px}
.as-blk p{margin:0;font-size:14.5px;line-height:1.5}
.as-blk-h{display:flex;align-items:center;justify-content:space-between;gap:8px}
.as-mini{font-size:12px;font-weight:800;padding:4px 9px;border-radius:999px}
.as-top3{background:#14123a;color:#fff;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:10px}
.as-top3 .as-k{color:#b9b4ff}
.as-top3 ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
.as-top3 li{display:flex;gap:10px;align-items:flex-start}
.as-top3 li span{width:24px;height:24px;border-radius:50%;background:#b9ff66;color:#14123a;font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center;flex:none}
.as-top3 li p{margin:0;font-size:15px;line-height:1.45}
.as-secs{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px}
.as-sec{border:1.5px solid #ebe9f5;border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:6px}
.as-sec p{margin:0;font-size:14px;line-height:1.45;color:#2b2950}
.as-sec-h{display:flex;align-items:center;justify-content:space-between;gap:8px}
.as-st{font-size:11.5px;font-weight:800;padding:3px 8px;border-radius:999px}
.as-st.bine{background:#dcf5ec;color:#14532d}
.as-st.atentie{background:#fff1c2;color:#7a5200}
.as-st.problema{background:#fdecea;color:#9b1c1c}
.as-hook{display:flex;align-items:center;gap:10px;border:1.5px solid #ebe9f5;border-radius:12px;padding:10px 12px}
.as-hook p{flex:1;margin:0;font-weight:700}
.as-hook button{border:none;background:#eee9ff;color:#5a35e6;font-weight:800;border-radius:10px;padding:8px 12px;cursor:pointer;font-family:inherit;flex:none}
.as-guide{gap:14px}
.as-guide-h{display:flex;align-items:center;gap:12px;background:none;border:none;padding:0;cursor:pointer;font-family:inherit;color:#14123a;text-align:left;width:100%}
.as-guide-h>span:nth-child(2){flex:1;display:flex;flex-direction:column;gap:1px}
.as-guide-h b{font-size:16px;font-weight:800}
.as-guide-h small{font-size:12.5px;color:#6b6890}
.as-guide-i{width:36px;height:36px;border-radius:12px;background:#fff1c2;color:#7a5200;font-weight:900;font-size:18px;display:flex;align-items:center;justify-content:center;flex:none}
.as-guide-c{width:30px;height:30px;border-radius:50%;background:#f3f1fa;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:800;color:#5a35e6;flex:none}
.as-how{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}
.as-how li{display:flex;gap:12px;align-items:flex-start}
.as-how li>span{width:28px;height:28px;border-radius:50%;background:#5a35e6;color:#fff;font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center;flex:none;margin-top:1px}
.as-how b{font-size:15px}
.as-how p{margin:2px 0 0;font-size:14px;line-height:1.5;color:#2b2950}
.as-tips{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}
.as-tip{border-radius:16px;padding:14px;background:#f6f4ff;display:flex;flex-direction:column;gap:6px}
.as-tip.ok{background:#f2fbf6}
.as-tip b{font-size:14px}
.as-tip ul{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:5px;font-size:13.5px;line-height:1.45;color:#2b2950}
.as-hist{display:flex;flex-direction:column;gap:8px}
.as-h{border:1.5px solid #ebe9f5;border-radius:16px;padding:8px 10px}
.as-h-row{display:flex;align-items:center;gap:10px;width:100%;background:none;border:none;padding:0;cursor:pointer;font-family:inherit;color:#14123a;text-align:left}
.as-h-row img,.as-h-ph{width:40px;height:56px;border-radius:8px;object-fit:cover;flex:none;background:#f0eef8;display:flex;align-items:center;justify-content:center;color:#8a86ab}
.as-h-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.as-h-t b{font-size:14px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.as-h-t small{font-size:12px;color:#6b6890}
.as-h-n{font-weight:800;font-size:15px;border-radius:12px;padding:6px 10px;flex:none}
`
