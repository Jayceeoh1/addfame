'use client'

// Dashboard brand: ultimele postări ale creatorilor pe AddFame (aceeași secțiune ca în dashboardul influencerilor).
// Datele vin din API-ul public /api/public/clips (colaborări finalizate cu link de Instagram/TikTok).
import { useEffect, useState } from 'react'
import { postCode } from '@/lib/featured-clips'

type Clip = { id: string; url: string; thumb: string | null; brand: string; creator: string }

const SHOW = 5
const ROTATE_MS = 4000
const REFRESH_MS = 5 * 60 * 1000

export default function RecentClips() {
  const [clips, setClips] = useState<Clip[]>([])
  const [start, setStart] = useState(0)
  const [paused, setPaused] = useState(false)
  // true = adminul a ales postările (Admin → Setări): se arată doar ele, fixe, fără rotație
  const [fixed, setFixed] = useState(false)

  // dacă adminul a ales postări (Admin → Setări), se arată doar acelea;
  // altfel ultimele postări (până la 40), reîncărcate la 5 minute ca să apară și cele noi
  useEffect(() => {
    let alive = true
    const get = (u: string) => fetch(u).then(r => (r.ok ? r.json() : null)).then(j => (Array.isArray(j?.clips) ? j.clips : [])).catch(() => [])
    const load = () => Promise.all([get('/api/public/featured-clips'), get('/api/public/clips?limit=40')]).then(([featured, recent]) => {
      if (!alive) return
      const seen = new Set<string>()
      const key = (c: any) => postCode(c.url) || c.id
      setFixed(featured.length > 0)
      const list = (featured.length ? featured : recent).filter((c: any) => c?.id && c?.url && !seen.has(key(c)) && seen.add(key(c)))
      setClips(list.map((c: any) => ({
        id: c.id, url: c.url, thumb: c.thumbnail_url || null,
        brand: c.campaign?.brand_name || (c.featured ? 'Postare AddFame' : 'Brand'),
        creator: String(c.influencer?.name || '').split(' ')[0] || (c.featured ? '' : 'Creator'),
      })))
    })
    load()
    const id = setInterval(load, REFRESH_MS)
    return () => { alive = false; clearInterval(id) }
  }, [])

  // la 4 secunde postările se mută cu una la stânga și intră una nouă în dreapta; pauză cât ține mouse-ul pe ele sau cât tabul e ascuns
  useEffect(() => {
    if (fixed || clips.length <= SHOW || paused) return
    const id = setInterval(() => { if (!document.hidden) setStart(s => (s + 1) % clips.length) }, ROTATE_MS)
    return () => clearInterval(id)
  }, [clips.length, paused, fixed])

  if (!clips.length) return null
  const shown = Array.from({ length: Math.min(SHOW, clips.length) }, (_, i) => clips[(start + i) % clips.length])

  return (
    <section className="bd-card" style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <style>{`
        .rc-clips { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; }
        .rc-clip { position: relative; aspect-ratio: 9 / 14; border-radius: 14px; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end; padding: 8px; text-decoration: none; color: #fff; background: linear-gradient(160deg, #3a2f8f, #14123a); min-height: 0; }
        .rc-clip img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: 0; }
        .rc-clip::after { content: ''; position: absolute; inset: 0; background: linear-gradient(to bottom, transparent 45%, rgba(10,8,40,.75)); }
        .rc-clip > :not(img) { position: relative; z-index: 1; }
        .rc-clip.in { animation: rc-in .6s ease both; }
        @keyframes rc-in { from { opacity: 0; transform: translateX(14px) scale(.97); } to { opacity: 1; transform: none; } }
        @media (prefers-reduced-motion: reduce) { .rc-clip.in { animation: none; } }
        .rc-clip b, .rc-clip .rc-who { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        @media (max-width: 640px) { .rc-clips { grid-template-columns: repeat(3, minmax(0, 1fr)); } .rc-clips > :nth-child(n+4) { display: none; } }
      `}</style>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <h2>Postări recente pe AddFame</h2>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: '#075f7d', background: '#e3f6fd', padding: '3px 9px', borderRadius: 999 }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#22c8f0' }} />live
        </span>
      </div>
      <div className="rc-clips" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} aria-live="off">
        {shown.map((c, i) => (
          <a key={c.id} href={c.url} target="_blank" rel="noopener noreferrer" className={`rc-clip${i === shown.length - 1 && start > 0 ? ' in' : ''}`}>
            {c.thumb && <img src={c.thumb} alt="" />}
            <span style={{ position: 'absolute', top: 8, right: 8, fontSize: 10, fontWeight: 800, padding: '2px 7px', borderRadius: 6, background: 'rgba(0,0,0,.55)' }}>{c.url.includes('tiktok') ? 'TikTok' : 'Reel'}</span>
            <b style={{ fontSize: 12 }}>{c.brand}</b>
            <span className="rc-who" style={{ fontSize: 11, color: '#d9d0ff' }}>{c.creator}</span>
          </a>
        ))}
      </div>
    </section>
  )
}
