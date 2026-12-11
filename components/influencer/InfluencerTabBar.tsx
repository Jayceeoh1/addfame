'use client'
// Bara de jos din aplicațiile de telefon (doar influencer, doar în aplicație).
// Înlocuiește meniul hamburger: Acasă, Campanii, Colaborări, Mesaje și „Mai mult”.
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { Home, Briefcase, Zap, MessageSquare, User } from 'lucide-react'

const TABS = [
  { href: '/influencer/dashboard', label: 'Acasă', icon: Home, match: ['/influencer/dashboard'] },
  { href: '/influencer/campaigns', label: 'Campanii', icon: Briefcase, match: ['/influencer/campaigns', '/influencer/castinguri'] },
  { href: '/influencer/collaborations', label: 'Colaborări', icon: Zap, match: ['/influencer/collaborations'] },
  { href: '/influencer/inbox', label: 'Mesaje', icon: MessageSquare, match: ['/influencer/inbox'] },
  {
    href: '/influencer/meniu', label: 'Mai mult', icon: User,
    match: ['/influencer/meniu', '/influencer/profile', '/influencer/media-kit', '/influencer/media-kit-setup', '/influencer/settings', '/influencer/rewards', '/influencer/academie', '/influencer/wallet'],
  },
]

export default function InfluencerTabBar() {
  const pathname = usePathname() || ''

  // Paginile care își calculează singure înălțimea (Mesaje) scad bara din înălțime prin --af-tabbar.
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--af-tabbar', 'calc(60px + env(safe-area-inset-bottom, 0px))')
    root.classList.add('af-has-tabbar')
    return () => {
      root.style.removeProperty('--af-tabbar')
      root.classList.remove('af-has-tabbar')
    }
  }, [])

  const isOn = (m: string[]) => m.some(p => pathname === p || pathname.startsWith(p + '/'))

  return (
    <nav className="af-tabbar" aria-label="Meniu principal">
      <style>{`
        .af-tabbar{flex:none;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));background:#fff;border-top:1px solid #ebe9f5;padding:6px 6px env(safe-area-inset-bottom,0px);height:calc(60px + env(safe-area-inset-bottom,0px));box-sizing:border-box;position:relative;z-index:30}
        .af-tab{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;text-decoration:none;color:#6b6890;font-size:11px;font-weight:700;border-radius:12px;-webkit-tap-highlight-color:transparent}
        .af-tab.on{color:#5a35e6;font-weight:800}
        .af-tab:active{background:#f3f0ff}
        html.af-kb-open .af-tabbar{display:none}
        html.af-kb-open{--af-tabbar:0px!important}
      `}</style>
      {TABS.map(t => {
        const on = isOn(t.match)
        return (
          <Link key={t.href} href={t.href} className={`af-tab ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined}>
            <t.icon style={{ width: 23, height: 23 }} strokeWidth={on ? 2.4 : 2} aria-hidden="true" />
            {t.label}
          </Link>
        )
      })}
    </nav>
  )
}
