import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { FEATURED_KEY, postCode } from '@/lib/featured-clips'

// Postările alese de admin pentru dashboardul de branduri, în ordinea lor.
// Dacă postarea vine dintr-o colaborare AddFame, adăugăm poza, brandul și prenumele creatorului.
const shortName = (n?: string | null) => {
  const p = String(n || '').trim().split(/\s+/).filter(Boolean)
  return p.length ? p[0] + (p[1] ? ` ${p[1][0]}.` : '') : ''
}

export async function GET() {
  try {
    const admin = createAdminClient()
    const { data: s } = await admin.from('platform_settings').select('value').eq('key', FEATURED_KEY).maybeSingle()
    const urls: string[] = Array.isArray((s?.value as any)?.urls) ? (s!.value as any).urls.filter((u: any) => typeof u === 'string') : []
    // pozele încărcate de admin pentru postările care nu vin din colaborări AddFame
    const thumbs: Record<string, string> = ((s?.value as any)?.thumbs && typeof (s!.value as any).thumbs === 'object') ? (s!.value as any).thumbs : {}
    if (!urls.length) return NextResponse.json({ clips: [] })

    const clips = []
    for (const url of urls.slice(0, 12)) {
      const code = postCode(url)
      if (!code) continue
      const { data: c } = await admin.from('collaborations')
        .select('id, deliverable_url, thumbnail_url, influencers(name), campaigns(brand_name)')
        .ilike('deliverable_url', `%${code}%`)
        .order('deliverable_approved_at', { ascending: false, nullsFirst: false })
        .limit(1).maybeSingle()
      clips.push({
        id: c?.id || `f-${code}`,
        url,
        thumbnail_url: thumbs[code] || (c as any)?.thumbnail_url || null,
        influencer: { name: shortName((c as any)?.influencers?.name) },
        campaign: { brand_name: (c as any)?.campaigns?.brand_name || '' },
        featured: true,
      })
    }
    return NextResponse.json({ clips }, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=60' } })
  } catch {
    return NextResponse.json({ clips: [] })
  }
}
