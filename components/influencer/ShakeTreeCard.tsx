'use client'
// Dashboard: intrarea în „Scutură bradul”. Apare doar cât timp evenimentul e pornit (și înainte de start, ca anunț).
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { getTreeState } from '@/app/actions/shake-tree'
import XmasTree from '@/components/winter/XmasTree'

export default function ShakeTreeCard() {
  const [st, setSt] = useState<any>(null)
  useEffect(() => { getTreeState().then(setSt).catch(() => {}) }, [])
  if (!st?.enabled) return null
  const today = st.days.find((d: any) => d.day === st.today)
  const soon = st.phase === 'soon'
  const title = soon ? 'Scutură bradul 🎄 vine curând' : st.shakenToday ? `Azi ți-a picat un cadou de ${(today?.points || 0) + (today?.bonus || 0)} puncte!` : 'Scutură bradul! Azi te așteaptă un cadou'
  const sub = soon ? `Din ${new Date(st.start + 'T12:00:00Z').toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}: în fiecare zi, 5–35 puncte.`
    : st.shakenToday ? 'Revino mâine pentru următorul cadou.' : 'O scuturare pe zi, 5–35 puncte Creator Score.'
  return (
    <Link href="/influencer/scutura-bradul" className="stc" aria-label="Scutură bradul">
      <style>{`
        .stc { position: relative; overflow: hidden; display: flex; align-items: center; gap: 14px; padding: 16px 18px; border-radius: 20px; text-decoration: none; color: #fff;
          background: radial-gradient(120% 140% at 0% 0%, #1f7a4d 0%, #0f3d2a 55%, #0b2a1d 100%); transition: transform .15s; }
        .stc:hover { transform: translateY(-2px); }
        .stc-t { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
        .stc-tag { font-size: 11.5px; font-weight: 800; letter-spacing: .07em; text-transform: uppercase; color: #ffd75e; }
        .stc-h { font-size: 18px; font-weight: 800; line-height: 1.2; }
        .stc-s { font-size: 13.5px; color: #cfe8d9; }
        .stc-dots { display: flex; gap: 4px; margin-top: 4px; }
        .stc-dots i { width: 9px; height: 9px; border-radius: 50%; background: rgba(255,255,255,.2); }
        .stc-dots i.on { background: #ffd75e; } .stc-dots i.now { outline: 2px solid #fff; outline-offset: 1px; }
        .stc-cta { flex: none; background: #ffd75e; color: #0b2a1d; font-weight: 800; font-size: 14px; border-radius: 12px; padding: 10px 14px; }
        .stc-snow { position: absolute; inset: 0; pointer-events: none; background-image: radial-gradient(2px 2px at 20% 30%, #fff8, transparent), radial-gradient(1.5px 1.5px at 70% 20%, #fff8, transparent), radial-gradient(2px 2px at 85% 70%, #fff6, transparent), radial-gradient(1.5px 1.5px at 40% 80%, #fff6, transparent); }
        @media (max-width: 480px) { .stc-cta { display: none } }
      `}</style>
      <span className="stc-snow" />
      <XmasTree size={64} />
      <span className="stc-t">
        <span className="stc-tag">Eveniment de iarnă</span>
        <span className="stc-h">{title}</span>
        <span className="stc-s">{sub}</span>
        {!soon && <span className="stc-dots" aria-hidden="true">{st.days.map((d: any) => <i key={d.day} className={`${d.points != null ? 'on' : ''} ${d.day === st.today ? 'now' : ''}`} />)}</span>}
      </span>
      <span className="stc-cta">{soon ? 'Vezi' : st.shakenToday ? 'Vezi bradul' : 'Scutură'}</span>
    </Link>
  )
}
