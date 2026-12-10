'use client'

// Ecranul de start din aplicațiile de telefon (înainte de login).
// Arată clipurile alese de admin (Admin → Clipuri recomandate) într-o bandă care curge singură;
// dacă adminul n-a ales nimic, ultimele postări cu miniatură din colaborări.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { postCode } from '@/lib/featured-clips'
import { fontVars } from '@/lib/fonts'

type Clip = { id: string; url: string; thumb: string; brand: string; creator: string }

const MAX_CLIPS = 8

export default function AppStartPage() {
  const router = useRouter()
  const [clips, setClips] = useState<Clip[]>([])
  const [loaded, setLoaded] = useState(false)
  const [creators, setCreators] = useState<number | null>(null)
  const [open, setOpen] = useState<Clip | null>(null)

  // Cine e deja logat merge direct în cont.
  useEffect(() => {
    createClient().auth.getSession().then(({ data }) => {
      if (data.session?.user) router.replace('/')
    }).catch(() => {})
  }, [router])

  useEffect(() => {
    let alive = true
    const get = (u: string) => fetch(u).then(r => (r.ok ? r.json() : null)).then(j => (Array.isArray(j?.clips) ? j.clips : [])).catch(() => [])
    Promise.all([get('/api/public/featured-clips'), get('/api/public/clips?limit=40')]).then(([featured, recent]) => {
      if (!alive) return
      const seen = new Set<string>()
      const pick = (list: any[]) => list
        .filter((c: any) => c?.id && c?.url && c?.thumbnail_url)
        .filter((c: any) => { const k = postCode(c.url) || c.id; if (seen.has(k)) return false; seen.add(k); return true })
      const list = [...pick(featured), ...pick(recent)].slice(0, MAX_CLIPS)
      setClips(list.map((c: any) => ({
        id: c.id, url: c.url, thumb: c.thumbnail_url,
        brand: c.campaign?.brand_name || 'AddFame',
        creator: String(c.influencer?.name || '').split(' ')[0] || '',
      })))
      setLoaded(true)
    })
    fetch('/api/public/stats').then(r => (r.ok ? r.json() : null)).then(j => { if (alive && j?.influencers) setCreators(j.influencers) }).catch(() => {})
    return () => { alive = false }
  }, [])

  // Banda se dublează ca să curgă fără pauză (a doua jumătate continuă prima).
  const strip = clips.length ? [...clips, ...clips] : []

  return (
    <div className={`as ${fontVars}`}>
      <style>{CSS}</style>

      <header className="as-top as-in" style={{ animationDelay: '0ms' }}>
        <div className="as-brand">
          <img src="/logo.png" alt="" className="as-logo" />
          <span>AddFame</span>
        </div>
        <Link href="/auth/login" className="as-ghost">Am deja cont</Link>
      </header>

      <section className="as-hero">
        <h1 className="as-in" style={{ animationDelay: '80ms' }}>Brandul tău, în feed-ul oamenilor reali.</h1>
        <p className="as-in" style={{ animationDelay: '160ms' }}>Câteva dintre clipurile făcute de creatori AddFame.</p>
      </section>

      <div className="as-strip-wrap as-in" style={{ animationDelay: '240ms' }} aria-label="Clipuri făcute pe AddFame">
        {strip.length > 0 ? (
          <div className="as-strip" style={{ animationDuration: `${Math.max(18, clips.length * 6)}s` }}>
            {strip.map((c, i) => (
              <button
                key={`${c.id}-${i}`}
                type="button"
                className={`as-clip ${(i % clips.length) % 2 ? 'low' : ''}`}
                onClick={() => setOpen(c)}
                aria-label={`Clip pentru ${c.brand}${c.creator ? ` cu ${c.creator}` : ''}`}
                aria-hidden={i >= clips.length ? true : undefined}
                tabIndex={i >= clips.length ? -1 : 0}
              >
                <img src={c.thumb} alt="" loading={i < 4 ? 'eager' : 'lazy'} />
                <span className="as-play" aria-hidden="true">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="#14123a"><path d="M7 4 L20 12 L7 20 Z" /></svg>
                </span>
                <span className="as-cap">
                  <b>{c.brand}</b>
                  {c.creator && <small>cu {c.creator}</small>}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="as-strip as-static">
            {[0, 1, 2, 3].map(i => <div key={i} className={`as-clip as-skel ${i % 2 ? 'low' : ''} ${loaded ? 'done' : ''}`} />)}
          </div>
        )}
      </div>

      <section className="as-sheet as-up" style={{ animationDelay: '320ms' }}>
        <div className="as-sheet-head">
          <h2>Cum vrei să începi?</h2>
          {creators !== null && (
            <span className="as-live"><i aria-hidden="true" />{creators.toLocaleString('ro-RO')} creatori</span>
          )}
        </div>
        <Link href="/auth/register?type=brand" className="as-opt as-opt-main">
          <span><b>Sunt brand</b><small>Lansez o campanie cu creatori</small></span>
          <Arrow color="#ffffff" />
        </Link>
        <Link href="/auth/register?type=influencer" className="as-opt">
          <span><b>Sunt influencer</b><small>Aplic la colaborări plătite și barter</small></span>
          <Arrow color="#5a35e6" />
        </Link>
        <Link href="/auth/login" className="as-login">Am deja cont · <b>Intră</b></Link>
      </section>

      {open && (
        <div className="as-modal" role="dialog" aria-modal="true" aria-label={`Clip ${open.brand}`} onClick={e => { if (e.target === e.currentTarget) setOpen(null) }}>
          <div className="as-modal-card">
            <button type="button" className="as-close" onClick={() => setOpen(null)} aria-label="Închide">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6 L18 18 M18 6 L6 18" /></svg>
            </button>
            <img src={open.thumb} alt="" />
            <div className="as-modal-foot">
              <span><b>{open.brand}</b>{open.creator && <small>cu {open.creator}</small>}</span>
              <a href={open.url} target="_blank" rel="noopener noreferrer" className="as-watch">Vezi clipul</a>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Arrow({ color }: { color: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12 H19" /><path d="M13 6 L19 12 L13 18" />
    </svg>
  )
}

const CSS = `
.as{min-height:100dvh;background:#14123a;color:#fff;font-family:var(--font-body),system-ui,sans-serif;display:flex;flex-direction:column;overflow:hidden;padding-top:env(safe-area-inset-top,0px)}
.as-top{display:flex;align-items:center;justify-content:space-between;padding:16px 20px 0}
.as-brand{display:flex;align-items:center;gap:8px;font-family:var(--font-display),sans-serif;font-weight:800;font-size:19px;letter-spacing:-.02em}
.as-logo{width:32px;height:32px;border-radius:10px;background:#fff;object-fit:contain;padding:3px;box-sizing:border-box}
.as-ghost{color:#fff;text-decoration:none;font-size:14px;font-weight:700;padding:12px 4px}
.as-hero{padding:20px 20px 0;display:flex;flex-direction:column;gap:8px}
.as-hero h1{margin:0;font-family:var(--font-display),sans-serif;font-weight:800;font-size:clamp(28px,8.6vw,36px);line-height:1.04;letter-spacing:-.03em;text-wrap:balance}
.as-hero p{margin:0;font-size:15px;line-height:1.45;color:#c9c6e6}
.as-strip-wrap{margin-top:18px;overflow:hidden;padding:22px 0 34px;-webkit-mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent);mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent)}
.as-strip{display:flex;gap:12px;width:max-content;padding-left:20px;animation:as-flow linear infinite}
.as-strip.as-static{animation:none}
.as-strip-wrap:active .as-strip{animation-play-state:paused}
.as-clip{position:relative;flex:none;width:150px;height:236px;border-radius:20px;overflow:hidden;background:#2a2160;border:0;padding:0;cursor:pointer;box-shadow:0 24px 44px -20px rgba(0,0,0,.7),0 0 0 1px rgba(255,255,255,.06);animation:as-float 6s ease-in-out infinite;will-change:transform}
.as-clip.low{margin-top:28px;animation-name:as-float-b}
.as-clip:nth-child(3n+1){animation-duration:6.4s;animation-delay:-1.2s}
.as-clip:nth-child(3n+2){animation-duration:5.6s;animation-delay:-3.1s}
.as-clip:nth-child(3n){animation-duration:7.2s;animation-delay:-4.6s}
.as-clip img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.as-skel{background:linear-gradient(110deg,#251e57 30%,#33297a 50%,#251e57 70%);background-size:200% 100%;animation:as-shine 1.4s linear infinite}
.as-skel.done{animation:none;background:#251e57}
.as-play{position:absolute;top:10px;left:10px;width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,.92);display:flex;align-items:center;justify-content:center}
.as-cap{position:absolute;left:0;right:0;bottom:0;padding:28px 12px 12px;display:flex;flex-direction:column;gap:2px;text-align:left;background:linear-gradient(0deg,rgba(10,8,30,.88),rgba(10,8,30,0))}
.as-cap b{font-size:13px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.as-cap small{font-size:11px;font-weight:600;color:#e4e1fb}
.as-sheet{margin-top:auto;background:#fff;color:#14123a;border-radius:28px 28px 0 0;padding:22px 20px calc(24px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:12px}
.as-sheet-head{display:flex;align-items:center;justify-content:space-between;gap:12px}
.as-sheet h2{margin:0;font-family:var(--font-display),sans-serif;font-weight:800;font-size:19px;letter-spacing:-.02em}
.as-live{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:#4a4870;white-space:nowrap}
.as-live i{width:7px;height:7px;border-radius:50%;background:#1f9d6b;animation:as-pulse 2s ease-in-out infinite}
.as-opt{min-height:60px;border-radius:16px;background:#f1eefe;color:#14123a;text-decoration:none;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;box-sizing:border-box;transition:transform .15s}
.as-opt:active{transform:scale(.98)}
.as-opt span{display:flex;flex-direction:column;gap:2px}
.as-opt b{font-weight:800;font-size:16px}
.as-opt small{font-size:12px;color:#4a4870}
.as-opt-main{background:#5a35e6;color:#fff}
.as-opt-main small{color:#e2dcff}
.as-login{text-align:center;font-size:14px;font-weight:600;color:#4a4870;padding:10px;text-decoration:none}
.as-login b{color:#5a35e6}
.as-modal{position:fixed;inset:0;z-index:80;background:rgba(10,8,30,.82);display:flex;align-items:center;justify-content:center;padding:24px;animation:as-fade .2s ease-out}
.as-modal-card{position:relative;width:min(100%,360px);border-radius:24px;overflow:hidden;background:#1c1747;animation:as-pop .25s cubic-bezier(.2,.9,.3,1.2)}
.as-modal-card img{display:block;width:100%;aspect-ratio:9/14;object-fit:cover}
.as-close{position:absolute;top:10px;right:10px;width:44px;height:44px;border-radius:50%;border:0;background:rgba(10,8,30,.6);display:flex;align-items:center;justify-content:center;cursor:pointer}
.as-modal-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px}
.as-modal-foot span{display:flex;flex-direction:column;gap:2px}
.as-modal-foot b{font-size:15px;font-weight:800}
.as-modal-foot small{font-size:12px;color:#c9c6e6}
.as-watch{flex:none;background:#fff;color:#14123a;text-decoration:none;font-weight:800;font-size:14px;padding:12px 16px;border-radius:12px}
.as-in{opacity:1;animation:as-rise .6s cubic-bezier(.2,.8,.2,1) both}
.as-up{animation:as-sheet .7s cubic-bezier(.2,.8,.2,1) both}
@keyframes as-flow{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes as-float{0%,100%{transform:translateY(0) rotate(-1.2deg)}50%{transform:translateY(-16px) rotate(1.2deg)}}
@keyframes as-float-b{0%,100%{transform:translateY(-6px) rotate(1.4deg)}50%{transform:translateY(12px) rotate(-1deg)}}
@keyframes as-shine{to{background-position:-200% 0}}
@keyframes as-pulse{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes as-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes as-sheet{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
@keyframes as-fade{from{opacity:0}to{opacity:1}}
@keyframes as-pop{from{transform:scale(.92);opacity:0}to{transform:none;opacity:1}}
@media (prefers-reduced-motion: reduce){
  .as-strip,.as-clip,.as-in,.as-up,.as-live i,.as-skel,.as-modal,.as-modal-card{animation:none!important}
  .as-strip-wrap{overflow-x:auto}
}
`
