// Postările Instagram ale creatorului logat, preluate prin Instagram API (instagram_business_basic).
// GET ?refresh=1 → sincronizează întâi din Instagram (ca o postare publicată acum să apară imediat).
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getSessionUser } from '@/lib/api-auth'
import { refreshTokenIfNeeded, syncInstagram } from '@/lib/instagram'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser()
    if (!user) return NextResponse.json({ connected: false, media: [] }, { status: 401 })
    const db = createAdminClient()
    const { data: inf } = await db.from('influencers')
      .select('id, instagram_connected, instagram_handle, ig_last_sync').eq('user_id', user.id).maybeSingle()
    if (!inf || !inf.instagram_connected) return NextResponse.json({ connected: false, media: [] })

    let syncError: string | null = null
    const recent = inf.ig_last_sync && Date.now() - new Date(inf.ig_last_sync).getTime() < 60_000
    if (req.nextUrl.searchParams.get('refresh') === '1' && !recent) {
      const { data: priv } = await db.from('instagram_private')
        .select('access_token, token_expires').eq('influencer_id', inf.id).maybeSingle()
      const token = priv?.access_token
        ? await refreshTokenIfNeeded(db, 'influencer', inf.id, priv.access_token, priv.token_expires)
        : null
      if (!token) syncError = 'token'
      else {
        const r = await syncInstagram(db, 'influencer', inf.id, token)
        if (!r.ok) syncError = r.reason || 'api'
      }
    }

    const { data: media } = await db.from('instagram_media')
      .select('media_id, media_type, permalink, thumbnail_url, caption, like_count, comments_count, posted_at')
      .eq('influencer_id', inf.id)
      .order('posted_at', { ascending: false, nullsFirst: false })
      .limit(24)
    return NextResponse.json({ connected: true, handle: inf.instagram_handle, syncError, media: media ?? [] })
  } catch (e: any) {
    return NextResponse.json({ connected: false, media: [], error: String(e?.message || e) }, { status: 500 })
  }
}
