'use client'
// „Mai mult” din bara de jos a aplicației: tot ce era în meniul lateral și nu are tab propriu.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { WALLET_HIDDEN } from '@/lib/withdrawals-config'
import {
  User, Megaphone, FileText, Sliders, Wallet, Star, GraduationCap, Settings, LogOut, ChevronRight,
} from 'lucide-react'

const LINKS = [
  { href: '/influencer/profile', label: 'Profilul meu', sub: 'Poză, bio, nișe, conturi sociale', icon: User, color: '#5a35e6', bg: '#eee9ff' },
  { href: '/influencer/castinguri', label: 'Evenimente', sub: 'Castinguri și evenimente cu branduri', icon: Megaphone, color: '#c2410c', bg: '#ffedd5' },
  { href: '/influencer/media-kit', label: 'Media Kit', sub: 'Pagina ta pentru branduri', icon: FileText, color: '#0e7490', bg: '#cffafe' },
  { href: '/influencer/media-kit-setup', label: 'Setup Media Kit', sub: 'Ce apare în Media Kit', icon: Sliders, color: '#0e7490', bg: '#cffafe' },
  { href: '/influencer/wallet', label: 'Portofel', sub: 'Sold și retrageri', icon: Wallet, color: '#15803d', bg: '#dcfce7', wallet: true },
  { href: '/influencer/rewards', label: 'Recompense', sub: 'Creator Score și niveluri', icon: Star, color: '#a16207', bg: '#fef3c7' },
  { href: '/influencer/academie', label: 'Academie', sub: 'Curs gratuit și certificat', icon: GraduationCap, color: '#5a35e6', bg: '#eee9ff' },
  { href: '/influencer/settings', label: 'Setări', sub: 'Cont, notificări, securitate, ștergere cont', icon: Settings, color: '#4a4870', bg: '#eeedf5' },
]

export default function InfluencerMorePage() {
  const router = useRouter()
  const [profile, setProfile] = useState<{ name: string; avatar: string | null } | null>(null)

  useEffect(() => {
    const sb = createClient()
    sb.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      sb.from('influencers').select('name, avatar').eq('user_id', user.id).maybeSingle()
        .then(({ data }) => { if (data) setProfile({ name: data.name || 'Creator', avatar: data.avatar || null }) })
    })
  }, [])

  const logout = async () => {
    await createClient().auth.signOut({ scope: 'local' })
    router.replace('/auth/login')
  }

  const links = LINKS.filter(l => !(l.wallet && WALLET_HIDDEN))
  const initial = profile?.name?.[0]?.toUpperCase() || '?'

  return (
    <div style={{ maxWidth: 560, margin: '0 auto', padding: '20px 16px 28px', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Link href="/influencer/profile" style={{ display: 'flex', alignItems: 'center', gap: 14, background: '#fff', border: '1.5px solid #ebe9f5', borderRadius: 20, padding: 16, textDecoration: 'none', color: '#14123a' }}>
        <span style={{ width: 56, height: 56, borderRadius: 18, overflow: 'hidden', flex: 'none', background: 'linear-gradient(135deg,#7040f0,#9030f0)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 900, fontSize: 20 }}>
          {profile?.avatar ? <img src={profile.avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initial}
        </span>
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <b style={{ fontSize: 18, fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{profile?.name || ' '}</b>
          <span style={{ fontSize: 13, color: '#6b6890', fontWeight: 600 }}>Vezi și editează profilul</span>
        </span>
        <ChevronRight style={{ width: 20, height: 20, color: '#a3a0bf', flex: 'none' }} />
      </Link>

      <nav aria-label="Mai mult" style={{ background: '#fff', border: '1.5px solid #ebe9f5', borderRadius: 20, overflow: 'hidden' }}>
        {links.slice(1).map((l, i) => (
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
