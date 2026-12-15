'use client'
// „Mai mult” din bara de jos a aplicației pentru branduri: tot ce era în meniul lateral și nu are tab propriu.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  Zap, ShieldCheck, BarChart2, Shield, Calendar, Wallet, Settings, LogOut, ChevronRight,
} from 'lucide-react'

const LINKS = [
  { href: '/brand/collaborations', label: 'Colaborări', sub: 'Creatorii cu care lucrezi și postările lor', icon: Zap, color: '#5a35e6', bg: '#eee9ff' },
  { href: '/brand/wallet', label: 'Portofel', sub: 'Credite, plăți și facturi', icon: Wallet, color: '#15803d', bg: '#dcfce7' },
  { href: '/brand/analytics', label: 'Analize', sub: 'Rezultatele campaniilor', icon: BarChart2, color: '#0e7490', bg: '#cffafe' },
  { href: '/brand/calendar', label: 'Calendar', sub: 'Termenele campaniilor și postărilor', icon: Calendar, color: '#c2410c', bg: '#ffedd5' },
  { href: '/brand/drepturi', label: 'Drepturi de autor', sub: 'Drepturile de folosire a clipurilor', icon: ShieldCheck, color: '#a16207', bg: '#fef3c7' },
  { href: '/brand/verify', label: 'Verificare Brand', sub: 'Confirmă datele firmei', icon: Shield, color: '#4a4870', bg: '#eeedf5' },
  { href: '/brand/settings', label: 'Setări', sub: 'Cont, logo, notificări, securitate', icon: Settings, color: '#4a4870', bg: '#eeedf5' },
]

export default function BrandMorePage() {
  const router = useRouter()
  const [profile, setProfile] = useState<{ name: string; industry: string; logo: string | null; credits: number } | null>(null)

  useEffect(() => {
    const sb = createClient()
    sb.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      sb.from('brands').select('name, industry, logo, credits_balance').eq('user_id', user.id).maybeSingle()
        .then(({ data }) => {
          if (data) setProfile({ name: data.name || 'Brand', industry: data.industry || '', logo: data.logo || null, credits: data.credits_balance ?? 0 })
        })
    })
  }, [])

  const logout = async () => {
    await createClient().auth.signOut({ scope: 'local' })
    router.replace('/auth/login')
  }

  const initial = profile?.name?.[0]?.toUpperCase() || 'B'

  return (
    <div style={{ maxWidth: 560, margin: '0 auto', padding: '20px 16px 28px', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Link href="/brand/settings" style={{ display: 'flex', alignItems: 'center', gap: 14, background: '#fff', border: '1.5px solid #ebe9f5', borderRadius: 20, padding: 16, textDecoration: 'none', color: '#14123a' }}>
        <span style={{ width: 56, height: 56, borderRadius: 18, overflow: 'hidden', flex: 'none', background: 'linear-gradient(135deg,#2f6fe0,#5a35e6)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 900, fontSize: 20 }}>
          {profile?.logo ? <img src={profile.logo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initial}
        </span>
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <b style={{ fontSize: 18, fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{profile?.name || ' '}</b>
          <span style={{ fontSize: 13, color: '#6b6890', fontWeight: 600 }}>{profile?.industry || 'Brand'} · Setări cont</span>
        </span>
        <ChevronRight style={{ width: 20, height: 20, color: '#a3a0bf', flex: 'none' }} aria-hidden="true" />
      </Link>

      {profile && (
        <Link href="/brand/wallet" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, background: '#14123a', color: '#fff', borderRadius: 20, padding: '16px 18px', textDecoration: 'none' }}>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.08em', textTransform: 'uppercase', color: '#b9b4ff' }}>Credite disponibile</span>
            <b style={{ fontSize: 22, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{profile.credits.toLocaleString('ro-RO')} RON</b>
          </span>
          <span style={{ fontSize: 13, fontWeight: 800, background: '#fff', color: '#14123a', borderRadius: 12, padding: '9px 14px' }}>Portofel</span>
        </Link>
      )}

      <nav aria-label="Mai mult" style={{ background: '#fff', border: '1.5px solid #ebe9f5', borderRadius: 20, overflow: 'hidden' }}>
        {LINKS.map((l, i) => (
          <Link key={l.href} href={l.href} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '13px 16px', minHeight: 60, boxSizing: 'border-box', textDecoration: 'none', color: '#14123a', borderTop: i ? '1px solid #f1f0f7' : 'none' }}>
            <span style={{ width: 38, height: 38, borderRadius: 12, background: l.bg, color: l.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
              <l.icon style={{ width: 19, height: 19 }} aria-hidden="true" />
            </span>
            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
              <b style={{ fontSize: 15, fontWeight: 800 }}>{l.label}</b>
              <span style={{ fontSize: 12.5, color: '#6b6890' }}>{l.sub}</span>
            </span>
            <ChevronRight style={{ width: 18, height: 18, color: '#c4c1da', flex: 'none' }} aria-hidden="true" />
          </Link>
        ))}
      </nav>

      <button type="button" onClick={logout} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, height: 52, borderRadius: 16, border: '1.5px solid #f3d3cf', background: '#fff', color: '#b42318', fontWeight: 800, fontSize: 15, cursor: 'pointer', fontFamily: 'inherit' }}>
        <LogOut style={{ width: 18, height: 18 }} aria-hidden="true" /> Deconectare
      </button>
    </div>
  )
}
