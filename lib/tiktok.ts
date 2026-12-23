// TikTok (Login Kit for Web + Display API): schimbul codului pe token, reînnoirea tokenului,
// sincronizarea profilului și a ultimelor clipuri. Doar pe server.
import type { SupabaseClient } from '@supabase/supabase-js'

const API = 'https://open.tiktokapis.com/v2'
export const TIKTOK_SCOPES = ['user.info.basic', 'user.info.profile', 'user.info.stats', 'video.list'].join(',')
const USER_FIELDS = 'open_id,union_id,avatar_url,display_name,username,profile_deep_link,profile_web_link,bio_description,is_verified,follower_count,following_count,likes_count,video_count'
const VIDEO_FIELDS = 'id,title,video_description,cover_image_url,share_url,view_count,like_count,comment_count,share_count,create_time'

export type TtResult = { ok: boolean; reason?: 'token' | 'api' | 'scope'; message?: string; followers?: number; videos?: number }

const clientKey = () => process.env.TIKTOK_CLIENT_KEY || ''
const clientSecret = () => process.env.TIKTOK_CLIENT_SECRET || ''

async function tokenRequest(params: Record<string, string>) {
  const r = await fetch(`${API}/oauth/token/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Cache-Control': 'no-cache' },
    body: new URLSearchParams({ client_key: clientKey(), client_secret: clientSecret(), ...params }).toString(),
  })
  const d = await r.json().catch(() => ({}))
  return { ok: r.ok && !!d.access_token, data: d as any }
}

export function tiktokExchangeCode(code: string, redirectUri: string) {
  return tokenRequest({ code, grant_type: 'authorization_code', redirect_uri: redirectUri })
}

/** Salvează tokenurile (access ~24h, refresh ~365 zile). */
export async function saveTiktokTokens(admin: SupabaseClient, influencerId: string, d: any) {
  const now = Date.now()
  await admin.from('tiktok_private').upsert({
    influencer_id: influencerId, open_id: d.open_id || null, access_token: d.access_token,
    refresh_token: d.refresh_token || null, scope: d.scope || null,
    token_expires: new Date(now + (Number(d.expires_in) || 86400) * 1000).toISOString(),
    refresh_expires: d.refresh_expires_in ? new Date(now + Number(d.refresh_expires_in) * 1000).toISOString() : null,
    updated_at: new Date().toISOString(),
  })
}

/** Un token valid pentru creator: îl reînnoiește dacă expiră în mai puțin de o oră. null = trebuie reconectat. */
export async function tiktokTokenFor(admin: SupabaseClient, influencerId: string): Promise<string | null> {
  const { data: p } = await admin.from('tiktok_private').select('access_token, refresh_token, token_expires').eq('influencer_id', influencerId).maybeSingle()
  if (!p?.access_token) return null
  const left = p.token_expires ? new Date(p.token_expires).getTime() - Date.now() : 0
  if (left > 60 * 60 * 1000) return p.access_token
  if (!p.refresh_token) return left > 0 ? p.access_token : null
  const r = await tokenRequest({ grant_type: 'refresh_token', refresh_token: p.refresh_token })
  if (!r.ok) return left > 0 ? p.access_token : null
  await saveTiktokTokens(admin, influencerId, r.data)
  return r.data.access_token
}

/** Profilul + ultimele 20 de clipuri publice, scrise în baza de date. */
export async function syncTiktok(admin: SupabaseClient, influencerId: string, token: string): Promise<TtResult> {
  const ur = await fetch(`${API}/user/info/?fields=${USER_FIELDS}`, { headers: { Authorization: `Bearer ${token}` } })
  const ud = await ur.json().catch(() => ({}))
  const code = ud?.error?.code
  if (!ur.ok || (code && code !== 'ok')) {
    return { ok: false, reason: code === 'access_token_invalid' ? 'token' : code === 'scope_not_authorized' ? 'scope' : 'api', message: ud?.error?.message }
  }
  const u = ud?.data?.user || {}

  let videos: any[] = []
  try {
    const vr = await fetch(`${API}/video/list/?fields=${VIDEO_FIELDS}`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ max_count: 20 }),
    })
    const vd = await vr.json().catch(() => ({}))
    videos = Array.isArray(vd?.data?.videos) ? vd.data.videos : []
  } catch { /* fără clipuri: profilul rămâne conectat */ }

  const now = new Date().toISOString()
  const profileUrl = u.profile_web_link || (u.username ? `https://www.tiktok.com/@${u.username}` : null)
  const { error } = await admin.from('influencers').update({
    tiktok_connected: true,
    tiktok_open_id: u.open_id || null,
    tiktok_handle: u.username || null,
    tt_followers: u.follower_count ?? null,
    tt_likes: u.likes_count ?? null,
    tt_videos_count: u.video_count ?? null,
    tt_avatar: u.avatar_url || null,
    tt_profile_url: profileUrl,
    tt_is_verified: typeof u.is_verified === 'boolean' ? u.is_verified : null,
    tt_last_sync: now,
  }).eq('id', influencerId)
  if (error) return { ok: false, reason: 'api', message: 'db: ' + error.message }

  if (videos.length) {
    await admin.from('tiktok_media').upsert(videos.map(v => ({
      influencer_id: influencerId, video_id: String(v.id),
      title: String(v.title || v.video_description || '').slice(0, 500) || null,
      cover_image_url: v.cover_image_url || null, share_url: v.share_url || null,
      view_count: v.view_count ?? null, like_count: v.like_count ?? null,
      comment_count: v.comment_count ?? null, share_count: v.share_count ?? null,
      posted_at: v.create_time ? new Date(Number(v.create_time) * 1000).toISOString() : null,
      synced_at: now,
    })), { onConflict: 'influencer_id,video_id' })
  }
  return { ok: true, followers: u.follower_count ?? 0, videos: videos.length }
}

/** Deconectare: revocă tokenul la TikTok (dacă se poate) și șterge tot ce am salvat. */
export async function wipeTiktok(admin: SupabaseClient, influencerId: string) {
  const { data: p } = await admin.from('tiktok_private').select('access_token').eq('influencer_id', influencerId).maybeSingle()
  if (p?.access_token) {
    try {
      await fetch(`${API}/oauth/revoke/`, {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_key: clientKey(), client_secret: clientSecret(), token: p.access_token }).toString(),
      })
    } catch { /* ștergem oricum */ }
  }
  await admin.from('tiktok_private').delete().eq('influencer_id', influencerId)
  await admin.from('tiktok_media').delete().eq('influencer_id', influencerId)
  await admin.from('influencers').update({
    tiktok_connected: false, tiktok_open_id: null, tiktok_handle: null, tt_likes: null, tt_videos_count: null,
    tt_avatar: null, tt_profile_url: null, tt_is_verified: null, tt_last_sync: null,
  }).eq('id', influencerId)
}

/** Cine vede butonul cât timp aplicația TikTok e în Sandbox (doar conturile de test). */
export function tiktokEnabledFor(email: string | null | undefined): boolean {
  // Aplicația TikTok e aprobată (Production, 23.12.2026): pornit pentru toți. TIKTOK_PUBLIC=0 o oprește din nou.
  if (process.env.TIKTOK_PUBLIC !== '0') return true
  const list = String(process.env.TIKTOK_TEST_EMAILS || 'test@addfame.ro').toLowerCase().split(/[\s,;]+/).filter(Boolean)
  return !!email && list.includes(email.toLowerCase())
}
