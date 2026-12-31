import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET() {
  try {
    const admin = createAdminClient()

    const base = () => admin
      .from('platform_reviews')
      .select('rating, comment, user_id')
      .eq('role', 'influencer')
      .gte('rating', 4)
      .not('comment', 'is', null)
      .order('created_at', { ascending: false })
      .limit(30)
    // fără recenziile ascunse din admin (coloana vine din SQL 72; până atunci, ca înainte)
    let { data: reviews, error } = await base().eq('hidden', false)
    if (error) ({ data: reviews } = await base())

    if (!reviews?.length) return NextResponse.json({ reviews: [], summary: null })

    // media și numărul tuturor evaluărilor date de creatori (fără cele ascunse)
    let summary: { avg: number; count: number } | null = null
    try {
      const all = () => admin.from('platform_reviews').select('rating').eq('role', 'influencer').limit(5000)
      let { data: ratings, error: e2 } = await all().eq('hidden', false)
      if (e2) ({ data: ratings } = await all())
      const vals = (ratings || []).map((r: any) => Number(r.rating)).filter(n => n >= 1 && n <= 5)
      if (vals.length) summary = { avg: Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10, count: vals.length }
    } catch { /* fără sumar */ }

    const userIds = reviews.map(r => r.user_id)
    const { data: influencers } = await admin
      .from('influencers')
      .select('user_id, name, avatar, niches')
      .in('user_id', userIds)
      .eq('approval_status', 'approved')

    const infMap = Object.fromEntries((influencers || []).map(i => [i.user_id, i]))

    const result = reviews
      .map(r => ({ ...r, influencer: infMap[r.user_id] || null }))
      .filter(r => r.influencer) // doar cei aprobați
      .slice(0, 12)

    return NextResponse.json({ reviews: result, summary })
  } catch (e: any) {
    return NextResponse.json({ reviews: [], summary: null })
  }
}
