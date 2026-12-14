'use client'
// Dashboard influencer: cardul concursului sezonier (Christmas Race etc.) — locul, punctele și intrarea în concurs.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { getChallengeSummary } from '@/app/actions/challenge'
import { themeOf, fmtDay } from '@/lib/challenge'
import { ThemeImg } from '@/components/challenge/fx'

export default function ChallengeCard() {
  const [s, setS] = useState<Awaited<ReturnType<typeof getChallengeSummary>> | null>(null)
  useEffect(() => { getChallengeSummary().then(setS).catch(() => {}) }, [])
  if (!s?.active) return null
  const t = themeOf(s.theme)
  const sub = s.phase === 'soon' ? `Începe pe ${fmtDay(s.starts_on)}. Primii din clasament câștigă premii!`
    : s.phase === 'live' ? (s.rank ? `Ești pe locul ${s.rank} din ${s.players} · ${s.points.toLocaleString('ro-RO')} puncte` : 'Intră azi, deschide cadoul și urcă în clasament!')
      : 'Concursul s-a încheiat. Vezi clasamentul final.'
  return (
    <Link href="/influencer/concurs" style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 18px', borderRadius: 20, color: '#fff', textDecoration: 'none', background: `linear-gradient(135deg, ${t.colors.from}, ${t.colors.to})`, position: 'relative', overflow: 'hidden' }}>
      <ThemeImg src={t.trophy} emoji="🏆" size={64} style={{ flex: 'none', filter: 'drop-shadow(0 6px 14px rgba(0,0,0,.35))' }} />
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <span style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: '.08em', textTransform: 'uppercase', color: t.colors.accent }}>{s.phase === 'live' ? '🔴 LIVE · ' : ''}{t.emoji} Concurs</span>
        <b style={{ fontSize: 19, lineHeight: 1.2 }}>{s.name}</b>
        <span style={{ fontSize: 13.5, opacity: .9 }}>{sub}</span>
      </span>
      <span style={{ flex: 'none', background: '#fff', color: '#3a1fa8', fontWeight: 900, fontSize: 14, padding: '10px 14px', borderRadius: 12 }}>{s.phase === 'live' ? 'Joacă' : 'Vezi'}</span>
    </Link>
  )
}
