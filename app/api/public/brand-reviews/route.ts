import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

// Homepage: recenziile brandurilor despre AddFame. Doar cele reale, cu acordul brandului (public_ok),
// cu comentariu, 4–5 stele, neascunse din admin și doar de la branduri verificate.
export async function GET() {
  try {
    const admin = createAdminClient()
    const { data: reviews, error } = await admin
      .from('platform_reviews')
      .select('rating, comment, user_id, updated_at')
      .eq('role', 'brand')
      .eq('public_ok', true)
      .eq('hidden', false)
      .gte('rating', 4)
      .not('comment', 'is', null)
      .order('updated_at', { ascending: false })
      .limit(12)
    if (error || !reviews?.length) return NextResponse.json({ reviews: [] })

    const { data: brands } = await admin
      .from('brands')
      .select('user_id, name, logo, industry, verification_status')
      .in('user_id', reviews.map(r => r.user_id))
    const byUser = Object.fromEntries((brands || []).map((b: any) => [b.user_id, b]))

    const result = reviews
      .map(r => ({ rating: r.rating, comment: String(r.comment || '').trim(), brand: byUser[r.user_id] || null }))
      .filter(r => r.comment && r.brand && r.brand.verification_status === 'verified' && r.brand.name)
      .slice(0, 6)
      .map(r => ({ rating: r.rating, comment: r.comment, brand: { name: r.brand.name, logo: r.brand.logo || null, industry: r.brand.industry || null } }))

    return NextResponse.json({ reviews: result }, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=120' } })
  } catch {
    return NextResponse.json({ reviews: [] })
  }
}
