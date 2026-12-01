'use client'

// Dashboard brand: ultimele postări ale creatorilor pe AddFame (aceeași secțiune ca în dashboardul influencerilor).
// Datele vin din API-ul public /api/public/clips (colaborări finalizate cu link de Instagram/TikTok).
import { useEffect, useState } from 'react'

type Clip = { id: string; url: string; thumb: string | null; brand: string; creator: string }

export default function RecentClips() {
  const [clips, setClips] = useState<Clip[]>([])
  useEffect(() => {
    fetch('/api/public/clips')
      .then(r => (r.ok ? r.json() : null))
      .then(json => {
        if (!json || !Array.isArray(json.clips)) return
        setClips(json.clips.slice(0, 5).map((c: any) => ({
          id: c.id, url: c.url, thumb: c.thumbnail_url || null,
          brand: c.campaign?.brand_name || 'Brand',
          creator: String(c.influencer?.name || '').split(' ')[0] || 'Creator',
        })))
      })
      .catch(() => {})
  }, [])
  if (!clips.length) return null

  return (
    <section className="bd-card" style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <style>{`
        .rc-clips { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; }
        .rc-clip { position: relative; aspect-ratio: 9 / 14; border-radius: 14px; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end; padding: 8px; text-decoration: none; color: #fff; background: linear-gradient(160deg, #3a2f8f, #14123a); min-height: 0; }
        .rc-clip img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: 0; }
        .rc-clip::after { content: ''; position: absolute; inset: 0; background: linear-gradient(to bottom, transparent 45%, rgba(10,8,40,.75)); }
        .rc-clip > :not(img) { position: relative; z-index: 1; }
        .rc-clip b, .rc-clip .rc-who { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        @media (max-width: 640px) { .rc-clips { grid-template-columns: repeat(3, minmax(0, 1fr)); } .rc-clips > :nth-child(n+4) { display: none; } }
      `}</style>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <h2>Postări recente pe AddFame</h2>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: '#075f7d', background: '#e3f6fd', padding: '3px 9px', borderRadius: 999 }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#22c8f0' }} />live
        </span>
      </div>
      <div className="rc-clips">
        {clips.map(c => (
          <a key={c.id} href={c.url} target="_blank" rel="noopener noreferrer" className="rc-clip">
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
