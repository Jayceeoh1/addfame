'use client'
// Card în dashboardul creatorului cât timp votarea e deschisă:
//  - nominalizatele văd linkul lor personal de vot, cu Distribuie / Copiază;
//  - toți ceilalți creatori văd invitația „Votează creatorul anului”.
import { useEffect, useState } from 'react'
import { getMyNomination } from '@/app/actions/awards'

type N = { title: string; endsAt: string; nominee: boolean; link: string }

export default function NominationCard() {
  const [n, setN] = useState<N | null>(null)
  const [copied, setCopied] = useState(false)
  useEffect(() => { getMyNomination().then(setN).catch(() => {}) }, [])
  if (!n) return null

  const until = new Date(n.endsAt).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long' })
  const copy = () => navigator.clipboard?.writeText(n.link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) }).catch(() => {})
  const share = () => {
    const text = `Sunt nominalizată la ${n.title}! Mă votezi? Durează 30 de secunde 💛`
    if (navigator.share) navigator.share({ title: n.title, text, url: n.link }).catch(() => {})
    else copy()
  }
  const box: React.CSSProperties = { position: 'relative', overflow: 'hidden', background: '#0E0B1F', backgroundImage: 'radial-gradient(ellipse 70% 80% at 100% 0%, rgba(242,201,76,.22), transparent 70%)', color: '#fff', borderRadius: 20, padding: 20, display: 'flex', flexDirection: 'column', gap: 10, margin: '0 0 16px' }
  const trophy = <img src="/concurs/christmas/trofeu.webp" alt="" width={96} height={96} style={{ position: 'absolute', right: 10, top: 10, width: 84, height: 84 }} />

  if (!n.nominee) return (
    <a href="/vot" style={{ ...box, textDecoration: 'none' }}>
      {trophy}
      <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1.2, textTransform: 'uppercase', color: '#F2C94C', paddingRight: 90 }}>Votul publicului</span>
      <b style={{ fontSize: 20, lineHeight: 1.25, paddingRight: 90 }}>{n.title}</b>
      <span style={{ fontSize: 14, lineHeight: 1.5, color: '#CFCCE0', paddingRight: 90 }}>7 creatoare din comunitate sunt nominalizate. Votează-o pe preferata ta până pe {until}.</span>
      <span style={{ alignSelf: 'flex-start', marginTop: 4, minHeight: 44, display: 'inline-flex', alignItems: 'center', padding: '0 18px', borderRadius: 12, background: '#F2C94C', color: '#241A00', fontWeight: 800, fontSize: 14 }}>Votează acum</span>
    </a>
  )

  return (
    <section style={box}>
      {trophy}
      <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1.2, textTransform: 'uppercase', color: '#F2C94C', paddingRight: 90 }}>Ești nominalizată</span>
      <b style={{ fontSize: 20, lineHeight: 1.25, paddingRight: 90 }}>{n.title}</b>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#CFCCE0', paddingRight: 90 }}>Votul e deschis până pe {until}. Distribuie linkul tău: cine intră pe el ajunge direct la votul pentru tine.</p>
      <div style={{ background: '#1F1A3A', borderRadius: 12, padding: '12px 14px', fontSize: 14, wordBreak: 'break-all', color: '#E2DEFF' }}>{n.link}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        <button type="button" onClick={share} style={{ minHeight: 44, borderRadius: 12, border: 'none', background: '#F2C94C', color: '#241A00', fontWeight: 800, fontSize: 14, cursor: 'pointer' }}>Distribuie</button>
        <button type="button" onClick={copy} style={{ minHeight: 44, borderRadius: 12, border: '1px solid #4A4766', background: 'transparent', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>{copied ? 'Copiat ✓' : 'Copiază linkul'}</button>
      </div>
    </section>
  )
}
