import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const igCode = (u: string) => u.match(/instagram\.com\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i)?.[1] || null
const ttId = (u: string) => u.match(/tiktok\.com\/.*\/video\/(\d+)/i)?.[1] || null

/**
 * Thumbnail pentru un link de postare din portofoliu.
 * 1) Dacă știm creatorul (`inf`) și are Instagram / TikTok conectat prin API, luăm poza din postările sincronizate
 *    (instagram_media / tiktok_media) — merge și pentru Instagram, unde oEmbed-ul public nu mai dă thumbnail.
 * 2) Altfel, oEmbed (TikTok public; Instagram doar cu token).
 */
export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get('url')
  const inf = req.nextUrl.searchParams.get('inf') || ''
  if (!url) return NextResponse.json({ error: 'No URL' }, { status: 400 })

  try {
    if (UUID.test(inf)) {
      const admin = createAdminClient()
      const code = url.includes('instagram.com') ? igCode(url) : null
      const vid = url.includes('tiktok.com') ? ttId(url) : null
      if (code) {
        const { data } = await admin.from('instagram_media').select('thumbnail_url')
          .eq('influencer_id', inf).ilike('permalink', `%/${code}%`).not('thumbnail_url', 'is', null).limit(1).maybeSingle()
        if ((data as any)?.thumbnail_url) return NextResponse.json({ thumbnail_url: (data as any).thumbnail_url, source: 'api' })
      }
      if (vid) {
        const { data } = await admin.from('tiktok_media').select('cover_image_url')
          .eq('influencer_id', inf).eq('video_id', vid).not('cover_image_url', 'is', null).limit(1).maybeSingle()
        if ((data as any)?.cover_image_url) return NextResponse.json({ thumbnail_url: (data as any).cover_image_url, source: 'api' })
      }
    }
  } catch { /* trecem la oEmbed */ }

  try {
    let oembedUrl = ''

    if (url.includes('tiktok.com')) {
      oembedUrl = `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`
    } else if (url.includes('instagram.com')) {
      if (!process.env.INSTAGRAM_ACCESS_TOKEN) return NextResponse.json({ thumbnail_url: null })
      oembedUrl = `https://graph.facebook.com/v18.0/instagram_oembed?url=${encodeURIComponent(url)}&access_token=${process.env.INSTAGRAM_ACCESS_TOKEN}&fields=thumbnail_url,title`
    } else {
      return NextResponse.json({ error: 'Unsupported platform' }, { status: 400 })
    }

    const res = await fetch(oembedUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json',
      },
      next: { revalidate: 3600 }, // cache 1 ora
    })

    if (!res.ok) return NextResponse.json({ thumbnail_url: null }, { status: 200 })

    const data = await res.json()
    return NextResponse.json({
      thumbnail_url: data.thumbnail_url || null,
      title: data.title || null,
      author_name: data.author_name || null,
    })
  } catch {
    return NextResponse.json({ thumbnail_url: null })
  }
}
