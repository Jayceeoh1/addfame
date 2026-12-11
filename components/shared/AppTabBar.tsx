'use client'
// Bara de jos din aplicațiile de telefon (doar în aplicație). Înlocuiește meniul hamburger.
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

export type AppTab = { href: string; label: string; icon: any; match: string[] }

export default function AppTabBar({ tabs, accent = '#5a35e6' }: { tabs: AppTab[]; accent?: string }) {
  const pathname = usePathname() || ''

  // Paginile care își calculează singure înălțimea (Mesaje) și butoanele plutitoare scad bara prin --af-tabbar.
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
        .af-tabbar{flex:none;display:grid;grid-template-columns:repeat(${tabs.length},minmax(0,1fr));background:#fff;border-top:1px solid #ebe9f5;padding:6px 6px env(safe-area-inset-bottom,0px);height:calc(60px + env(safe-area-inset-bottom,0px));box-sizing:border-box;position:relative;z-index:30}
        .af-tab{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;text-decoration:none;color:#6b6890;font-size:11px;font-weight:700;border-radius:12px;-webkit-tap-highlight-color:transparent}
        .af-tab.on{color:${accent};font-weight:800}
        .af-tab:active{background:#f3f0ff}
        html.af-kb-open .af-tabbar{display:none}
        html.af-kb-open{--af-tabbar:0px!important}
      `}</style>
      {tabs.map(t => {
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
