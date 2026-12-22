// Starea TikTok a creatorului logat + ultimele clipuri. GET ?refresh=1 → sincronizează întâi (o dată pe minut).
import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { syncTiktok, tiktokTokenFor, tiktokEnabledFor } from '@/lib/tiktok'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser()
    if (!user) return NextResponse.json({ enabled: false, connected: false, media: [] }, { status: 401 })
    const enabled = tiktokEnabledFor(user.email) && !!process.env.TIKTOK_CLIENT_KEY
    const admin = createAdminClient()
    const { data: inf, error } = await admin.from('influencers')
      .select('id, tiktok_connected, tiktok_handle, tt_followers, tt_likes, tt_videos_count, tt_profile_url, tt_last_sync')
      .eq('user_id', user.id).maybeSingle()
    if (error || !inf) return NextResponse.json({ enabled, connected: false, media: [] })
    if (!inf.tiktok_connected) return NextResponse.json({ enabled, connected: false, media: [] })

    let syncError: string | null = null
    const recent = inf.tt_last_sync && Date.now() - new Date(inf.tt_last_sync).getTime() < 60_000
    if (req.nextUrl.searchParams.get('refresh') === '1' && !recent) {
      const token = await tiktokTokenFor(admin, inf.id)
      if (!token) syncError = 'token'
      else { const r = await syncTiktok(admin, inf.id, token); if (!r.ok) syncError = r.reason || 'api' }
    }
    const { data: fresh } = await admin.from('influencers')
      .select('tiktok_handle, tt_followers, tt_likes, tt_videos_count, tt_profile_url, tt_last_sync').eq('id', inf.id).maybeSingle()
    const { data: media } = await admin.from('tiktok_media')
      .select('video_id, title, cover_image_url, share_url, view_count, like_count, comment_count, share_count, posted_at')
      .eq('influencer_id', inf.id).order('posted_at', { ascending: false, nullsFirst: false }).limit(20)
    return NextResponse.json({ enabled: true, connected: true, ...(fresh || {}), syncError, media: media ?? [] })
  } catch (e: any) {
    return NextResponse.json({ enabled: false, connected: false, media: [], error: String(e?.message || e) }, { status: 500 })
  }
}
