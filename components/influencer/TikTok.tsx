'use client'
// TikTok în profilul creatorului (conectare / deconectare) și alegerea clipului TikTok la dovada postării.
// Cât timp aplicația TikTok e în Sandbox, butonul apare doar conturilor de test (lib/tiktok.ts → tiktokEnabledFor).
import { useCallback, useEffect, useState } from 'react'
import { Check, Eye, Heart, RefreshCw } from 'lucide-react'
import { startTikTokConnect } from '@/lib/ig-connect'

type Media = { video_id: string; title: string | null; cover_image_url: string | null; share_url: string | null; view_count: number | null; like_count: number | null; posted_at: string | null }
type State = { enabled: boolean; connected: boolean; tiktok_handle?: string | null; tt_followers?: number | null; tt_likes?: number | null; tt_videos_count?: number | null; tt_profile_url?: string | null; syncError?: string | null; media: Media[] }

const ERR: Record<string, string> = {
  denied: 'Ai refuzat permisiunile cerute de TikTok.',
  already_linked: 'Acest cont TikTok e deja conectat la alt cont AddFame.',
  scope: 'Nu ai bifat toate permisiunile. Încearcă din nou și acceptă tot ce cere TikTok.',
  config: 'Conectarea TikTok nu e încă pornită. Revino puțin mai târziu.',
}
const fmt = (n: number | null | undefined) => (n ?? 0).toLocaleString('ro-RO')
const same = (a: string, b: string) => a.replace(/[?#].*$/, '').replace(/\/$/, '') === b.replace(/[?#].*$/, '').replace(/\/$/, '')

function useTikTok(refresh: boolean) {
  const [data, setData] = useState<State | null>(null)
  const [loading, setLoading] = useState(false)
  const load = useCallback(async (r: boolean) => {
    setLoading(true)
    try { const res = await fetch(`/api/influencer/tiktok${r ? '?refresh=1' : ''}`, { cache: 'no-store' }); setData(await res.json()) }
    catch { setData({ enabled: false, connected: false, media: [] }) }
    setLoading(false)
  }, [])
  useEffect(() => { load(refresh) }, [load, refresh])
  return { data, loading, load }
}

/** Cardul din Profil: „Conectează TikTok” sau contul conectat, cu urmăritorii verificați. */
export function TikTokConnectCard({ onStatus }: { onStatus?: (connected: boolean) => void } = {}) {
  const { data, load } = useTikTok(false)
  useEffect(() => { if (data) onStatus?.(!!data.connected) }, [data, onStatus])
  // Pe telefon, conectarea se termină în browser: când creatorul revine în aplicație, reîncărcăm starea.
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') load(false) }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [load])
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    const st = p.get('tiktok')
    if (!st) return
    setMsg(st === 'success' ? { ok: true, text: 'TikTok conectat! Urmăritorii tăi sunt acum verificați.' } : { ok: false, text: ERR[p.get('reason') || ''] || 'Conectarea TikTok nu a reușit. Încearcă din nou.' })
    p.delete('tiktok'); p.delete('reason')
    window.history.replaceState({}, '', window.location.pathname + (p.toString() ? `?${p}` : ''))
  }, [])

  if (!data || (!data.enabled && !data.connected)) return null

  async function disconnect() {
    if (!window.confirm('Deconectezi TikTok? Ștergem datele preluate de la TikTok.')) return
    setBusy(true)
    await fetch('/api/auth/tiktok/disconnect', { method: 'POST' }).catch(() => {})
    setBusy(false); setMsg(null); load(false)
  }

  return (
    <div style={{ border: '1px solid #e8e5f3', borderRadius: 16, padding: 14, display: 'flex', flexDirection: 'column', gap: 10, background: '#fff', marginBottom: 12 }}>
      {msg && <div style={{ padding: '8px 10px', borderRadius: 10, fontSize: 13, fontWeight: 700, background: msg.ok ? '#dcf5ec' : '#fdecec', color: msg.ok ? '#14532d' : '#9b1c1c' }}>{msg.text}</div>}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div aria-hidden="true" style={{ width: 40, height: 40, borderRadius: 12, background: '#111', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="#fff"><path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-1.84-2.48V9.78a5.73 5.73 0 1 0 4.93 5.67V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.24-1.48z" /></svg>
        </div>
        <div style={{ flex: 1, minWidth: 160 }}>
          <b style={{ fontSize: 14 }}>TikTok</b>
          {data.connected ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4, fontSize: 12 }}>
              {data.tiktok_handle && <b>@{data.tiktok_handle}</b>}
              <span style={{ background: '#ffe9ef', color: '#9f1239', padding: '1px 8px', borderRadius: 99, fontWeight: 700 }}>{fmt(data.tt_followers)} urmăritori</span>
              <span style={{ background: '#eef2ff', color: '#3730a3', padding: '1px 8px', borderRadius: 99, fontWeight: 700 }}>{fmt(data.tt_likes)} aprecieri</span>
              <span style={{ background: '#dcf5ec', color: '#14532d', padding: '1px 8px', borderRadius: 99, fontWeight: 700 }}>TikTok verificat</span>
            </div>
          ) : (
            <p style={{ margin: '2px 0 0', fontSize: 12, color: '#6b6880' }}>Urmăritorii devin verificați și apari mai sus la branduri.</p>
          )}
        </div>
        {data.connected ? (
          <button type="button" onClick={disconnect} disabled={busy} style={{ minHeight: 40, padding: '0 14px', borderRadius: 10, border: '1px solid #e5e3f3', background: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>Deconectează</button>
        ) : (
          <button type="button" onClick={() => startTikTokConnect()} style={{ minHeight: 44, padding: '0 16px', borderRadius: 12, border: 'none', background: '#111', color: '#fff', fontWeight: 800, fontSize: 14, cursor: 'pointer' }}>Conectează TikTok</button>
        )}
      </div>
    </div>
  )
}

/** La dovada postării: creatorul alege clipul TikTok al campaniei (linkul se completează singur). */
export function TikTokVideos({ picked = [], onPick }: { picked?: string[]; onPick?: (url: string) => void }) {
  const { data, loading, load } = useTikTok(true)
  if (!data || !data.connected) return null
  const items = data.media.filter(m => m.share_url).slice(0, 12)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 700 }}>Alege clipul din TikTok{data.tiktok_handle ? ` · @${data.tiktok_handle}` : ''}</span>
        <button type="button" onClick={() => load(true)} disabled={loading} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, border: 0, background: 'none', color: '#5b2fd0', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Actualizează
        </button>
      </div>
      {data.syncError === 'token' && <p style={{ margin: 0, fontSize: 12, color: '#b91c1c' }}>Conexiunea TikTok a expirat. Reconectează-te din Profil.</p>}
      {!items.length ? <p style={{ margin: 0, fontSize: 12, color: '#6b6880' }}>Nu am găsit clipuri. Dacă abia ai publicat, apasă „Actualizează”.</p> : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 8 }}>
          {items.map(m => {
            const on = picked.some(u => u && same(u, m.share_url!))
            return (
              <button key={m.video_id} type="button" onClick={() => onPick?.(m.share_url!)} title={m.title || ''} style={{ textAlign: 'left', background: 'none', border: 0, padding: 0, cursor: 'pointer' }}>
                <div style={{ position: 'relative', aspectRatio: '9 / 16', borderRadius: 10, overflow: 'hidden', background: '#f1f0f9', border: on ? '2px solid #7c3aed' : '1px solid #e5e3f3' }}>
                  {m.cover_image_url && <img src={m.cover_image_url} alt={m.title?.slice(0, 60) || 'Clip TikTok'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />}
                  {on && <span style={{ position: 'absolute', top: 4, right: 4, background: '#7c3aed', color: '#fff', borderRadius: 999, width: 20, height: 20, display: 'grid', placeItems: 'center' }}><Check size={13} /></span>}
                </div>
                <span style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 3, fontSize: 11, color: '#6b6880' }}>
                  <Eye size={11} />{fmt(m.view_count)} <Heart size={11} />{fmt(m.like_count)}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
