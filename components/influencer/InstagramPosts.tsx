'use client'
// Postările Instagram ale creatorului, preluate prin Instagram API.
// mode="pick": creatorul alege postarea campaniei (linkul se completează singur în dovadă).
// mode="view": lista postărilor sincronizate, pe profil.
import { useCallback, useEffect, useState } from 'react'
import { Check, Heart, Instagram, MessageCircle, RefreshCw } from 'lucide-react'

type Media = {
  media_id: string; media_type: string | null; permalink: string | null; thumbnail_url: string | null
  caption: string | null; like_count: number | null; comments_count: number | null; posted_at: string | null
}

const same = (a: string, b: string) => a.replace(/[?#].*$/, '').replace(/\/$/, '') === b.replace(/[?#].*$/, '').replace(/\/$/, '')
const typeLabel = (t: string | null) => t === 'VIDEO' ? 'Reel' : t === 'CAROUSEL_ALBUM' ? 'Carusel' : 'Postare'

export default function InstagramPosts({ mode, picked = [], onPick, limit = 12 }: {
  mode: 'pick' | 'view'; picked?: string[]; onPick?: (url: string) => void; limit?: number
}) {
  const [data, setData] = useState<{ connected: boolean; handle?: string; media: Media[]; syncError?: string | null } | null>(null)
  const [loading, setLoading] = useState(false)

  const load = useCallback(async (refresh: boolean) => {
    setLoading(true)
    try {
      const r = await fetch(`/api/influencer/instagram-media${refresh ? '?refresh=1' : ''}`, { cache: 'no-store' })
      setData(await r.json())
    } catch { setData({ connected: false, media: [] }) }
    setLoading(false)
  }, [])
  useEffect(() => { load(mode === 'pick') }, [load, mode])

  if (!data) return <p className="iu-xs iu-muted">Se încarcă postările de pe Instagram…</p>
  if (!data.connected) {
    return mode === 'pick' ? (
      <p className="iu-xs iu-muted">
        Conectează-ți Instagramul din <a href="/influencer/profile" style={{ fontWeight: 700 }}>Profil</a> și îți alegi postarea direct de aici, fără să copiezi linkul.
      </p>
    ) : null
  }
  const items = data.media.filter(m => m.permalink).slice(0, limit)

  return (
    <div className="ic-col" style={{ gap: 8 }}>
      <div className="iu-row" style={{ justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
        <span className="iu-xs" style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Instagram size={14} /> {mode === 'pick' ? 'Alege postarea din Instagram' : 'Postările tale de pe Instagram'}{data.handle ? ` · @${data.handle}` : ''}
        </span>
        <button type="button" onClick={() => load(true)} disabled={loading} className="ic-linkbtn" style={{ width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Actualizează
        </button>
      </div>
      {data.syncError === 'token' && <p className="iu-xs" style={{ color: '#b91c1c' }}>Conexiunea Instagram a expirat. Reconectează-te din Profil.</p>}
      {!items.length ? (
        <p className="iu-xs iu-muted">Nu am găsit postări. Dacă abia ai publicat, apasă „Actualizează”.</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 8 }}>
          {items.map(m => {
            const on = picked.some(u => u && same(u, m.permalink!))
            const date = m.posted_at ? new Date(m.posted_at).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short' }) : ''
            const inner = (
              <>
                <div style={{ position: 'relative', aspectRatio: '4 / 5', borderRadius: 10, overflow: 'hidden', background: '#f1f0f9', border: on ? '2px solid #7c3aed' : '1px solid #e5e3f3' }}>
                  {m.thumbnail_url && <img src={m.thumbnail_url} alt={m.caption?.slice(0, 60) || 'Postare Instagram'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />}
                  <span style={{ position: 'absolute', top: 4, left: 4, fontSize: 10, fontWeight: 800, background: 'rgba(0,0,0,.6)', color: '#fff', borderRadius: 6, padding: '1px 5px' }}>{typeLabel(m.media_type)}</span>
                  {on && <span style={{ position: 'absolute', top: 4, right: 4, background: '#7c3aed', color: '#fff', borderRadius: 999, width: 20, height: 20, display: 'grid', placeItems: 'center' }}><Check size={13} /></span>}
                </div>
                <span className="iu-xs iu-muted" style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 3 }}>
                  {date}{m.like_count != null && <><Heart size={11} />{m.like_count}</>}{m.comments_count != null && <><MessageCircle size={11} />{m.comments_count}</>}
                </span>
              </>
            )
            return mode === 'pick' ? (
              <button key={m.media_id} type="button" onClick={() => onPick?.(m.permalink!)} title={m.caption || ''} style={{ textAlign: 'left', background: 'none', border: 0, padding: 0, cursor: 'pointer' }}>{inner}</button>
            ) : (
              <a key={m.media_id} href={m.permalink!} target="_blank" rel="noopener noreferrer" title={m.caption || ''} style={{ textDecoration: 'none', color: 'inherit' }}>{inner}</a>
            )
          })}
        </div>
      )}
      {mode === 'pick' && <p className="iu-xs iu-muted">Apasă pe postarea campaniei; linkul se completează singur mai sus.</p>}
    </div>
  )
}
