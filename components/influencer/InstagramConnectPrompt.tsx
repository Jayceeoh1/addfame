'use client'
import { startInstagramConnect } from '@/lib/ig-connect'
// Fereastră în dashboard pentru creatorii aprobați care nu și-au conectat Instagramul.
// Apare la 1,5 s după încărcare; „Mai târziu” o ascunde 3 zile pe acest dispozitiv (per cont).
import { useEffect, useState } from 'react'

const HIDE_MS = 3 * 24 * 60 * 60 * 1000
const key = (uid: string) => `af-ig-prompt-${uid}`

export default function InstagramConnectPrompt({ userId, connected, approved }: { userId: string | null; connected: boolean; approved: boolean }) {
  const [open, setOpen] = useState(false)
  const [help, setHelp] = useState(false)

  useEffect(() => {
    if (!userId || connected || !approved) return
    try {
      const until = Number(localStorage.getItem(key(userId)) || 0)
      if (until > Date.now()) return
    } catch {}
    // nu ne suprapunem peste alte ferestre (invitație de la brand, instalare aplicație etc.): așteptăm să se închidă
    let tries = 0
    let t: ReturnType<typeof setTimeout>
    const tryOpen = () => {
      const busy = document.querySelector('[aria-modal="true"], .fixed.inset-0')
      if (!busy) { setOpen(true); return }
      if (++tries < 8) t = setTimeout(tryOpen, 4000)
    }
    t = setTimeout(tryOpen, 1500)
    return () => clearTimeout(t)
  }, [userId, connected, approved])

  if (!open || !userId) return null
  const later = () => { try { localStorage.setItem(key(userId), String(Date.now() + HIDE_MS)) } catch {} ; setOpen(false) }
  const connect = () => { try { localStorage.setItem(key(userId), String(Date.now() + HIDE_MS)) } catch {} ; startInstagramConnect('influencer') }

  return (
    <div onClick={later} onKeyDown={e => { if (e.key === 'Escape') later() }}
      style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(15,12,35,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div role="dialog" aria-modal="true" aria-labelledby="igp-t" onClick={e => e.stopPropagation()}
        style={{ position: 'relative', width: '100%', maxWidth: 420, maxHeight: '90vh', overflow: 'auto', background: '#fff', color: '#17162A', borderRadius: 24, padding: '28px 22px 22px', display: 'flex', flexDirection: 'column', gap: 14, boxShadow: '0 24px 60px rgba(20,10,60,.35)' }}>
        <button type="button" onClick={later} aria-label="Închide"
          style={{ position: 'absolute', top: 10, right: 10, width: 44, height: 44, borderRadius: '50%', border: 'none', background: '#F1EFF8', color: '#17162A', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <div aria-hidden="true" style={{ width: 64, height: 64, borderRadius: 18, background: 'linear-gradient(45deg,#F9CE34 0%,#EE2A7B 50%,#6228D7 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="#fff" /></svg>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1.2, textTransform: 'uppercase', color: '#C13584' }}>Nou pe AddFame</span>
          <h2 id="igp-t" style={{ margin: 0, fontSize: 24, lineHeight: 1.15, fontWeight: 800, letterSpacing: '-0.4px' }}>Conectează-ți Instagramul</h2>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: '#4D4A63' }}>Durează 30 de secunde și te ajută să fii ales mai des de branduri.</p>
        </div>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[
            ['Urmăritorii apar automat', 'direct de la Instagram, fără să-i mai completezi de mână.'],
            ['Eticheta „Instagram verificat”', 'pe profilul tău, în fața brandurilor.'],
            ['Apari printre primii', 'în lista de creatori pe care o văd brandurile.'],
          ].map(([b, t]) => (
            <li key={b} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14.5, lineHeight: 1.45 }}>
              <span aria-hidden="true" style={{ flex: 'none', width: 22, height: 22, borderRadius: '50%', background: '#DCF5EC', color: '#14532D', display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L19 7" /></svg>
              </span>
              <span><b>{b}</b> {t}</span>
            </li>
          ))}
        </ul>
        <button type="button" onClick={connect}
          style={{ minHeight: 52, borderRadius: 14, border: 'none', background: '#17162A', color: '#fff', fontWeight: 800, fontSize: 16, cursor: 'pointer' }}>
          Conectează Instagram
        </button>
        <button type="button" onClick={later}
          style={{ minHeight: 44, borderRadius: 12, border: 'none', background: 'transparent', color: '#5F5C75', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
          Mai târziu
        </button>
        <div style={{ borderTop: '1px solid #EEECF7', paddingTop: 12 }}>
          <button type="button" onClick={() => setHelp(h => !h)} aria-expanded={help}
            style={{ border: 'none', background: 'none', padding: 0, color: '#4B3BD6', fontWeight: 700, fontSize: 13, cursor: 'pointer', textAlign: 'left' }}>
            Ai nevoie de cont Creator sau Business. Cum îl schimb?
          </button>
          {help && (
            <ol style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 13, lineHeight: 1.55, color: '#4D4A63' }}>
              <li>Deschide Instagram → profilul tău → meniul ☰ din dreapta sus.</li>
              <li>Setări → <b>Tip de cont și instrumente</b> → <b>Comută la cont profesional</b>.</li>
              <li>Alege <b>Creator</b>. E gratuit și nu se schimbă nimic la postările tale.</li>
              <li>Revino aici și apasă <b>Conectează Instagram</b>.</li>
            </ol>
          )}
        </div>
      </div>
    </div>
  )
}
