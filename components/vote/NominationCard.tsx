'use client'
// Card în dashboardul creatorului: apare doar dacă e nominalizat la votarea activă, cu linkul lui de vot.
import { useEffect, useState } from 'react'
import { getMyNomination } from '@/app/actions/awards'

export default function NominationCard() {
  const [n, setN] = useState<{ title: string; endsAt: string; link: string } | null>(null)
  const [copied, setCopied] = useState(false)
  useEffect(() => { getMyNomination().then(setN).catch(() => {}) }, [])
  if (!n) return null

  const copy = () => {
    navigator.clipboard?.writeText(n.link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) }).catch(() => {})
  }
  const share = () => {
    const text = `Sunt nominalizat(ă) la ${n.title}! Mă votezi? Durează 30 de secunde 💜`
    if (navigator.share) navigator.share({ title: n.title, text, url: n.link }).catch(() => {})
    else copy()
  }
  const until = new Date(n.endsAt).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long' })

  return (
    <section style={{ background: '#17162A', color: '#fff', borderRadius: 20, padding: 20, display: 'flex', flexDirection: 'column', gap: 12, margin: '0 0 16px' }}>
      <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.2, textTransform: 'uppercase', color: '#E8B931' }}>🏆 Ești nominalizat</span>
      <b style={{ fontSize: 20, lineHeight: 1.25 }}>{n.title}</b>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#CFCCE0' }}>Votul e deschis până pe {until}. Distribuie linkul tău: cine intră pe el ajunge direct la votul pentru tine.</p>
      <div style={{ background: '#252340', borderRadius: 12, padding: '12px 14px', fontSize: 14, wordBreak: 'break-all', color: '#E2DEFF' }}>{n.link}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        <button type="button" onClick={share} style={{ minHeight: 44, borderRadius: 12, border: 'none', background: '#fff', color: '#17162A', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>Distribuie</button>
        <button type="button" onClick={copy} style={{ minHeight: 44, borderRadius: 12, border: '1px solid #4A4766', background: 'transparent', color: '#fff', fontWeight: 600, fontSize: 14, cursor: 'pointer' }}>{copied ? 'Copiat ✓' : 'Copiază linkul'}</button>
      </div>
    </section>
  )
}
