'use server'

// Dashboard brand: „Ce spun creatorii despre tine” — recenziile lăsate de creatori după colaborări
// (reviews.reviewer_role = 'influencer'), din toate campaniile brandului. Brandul vede doar propriile recenzii.

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { campaignName } from '@/lib/campaign-name'

export interface CreatorFeedbackItem {
  rating: number
  comment: string | null
  created_at: string
  creator: string
  avatar: string | null
  campaign: string
  campaign_id: string
}

export interface CreatorFeedback { avg: number; count: number; items: CreatorFeedbackItem[] }

export async function getBrandCreatorFeedback(limit = 5): Promise<{ success: true; data: CreatorFeedback } | { error: string }> {
  try {
    const sb = await createClient()
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return { error: 'Neautentificat' }
    const admin = createAdminClient()
    const { data: brand } = await admin.from('brands').select('id').eq('user_id', user.id).maybeSingle()
    if (!brand) return { error: 'Brand negăsit' }

    const { data: camps } = await admin.from('campaigns').select('id, title, offer_name, product_name').eq('brand_id', brand.id)
    const campMap = new Map((camps ?? []).map((c: any) => [c.id, c]))
    if (!campMap.size) return { success: true, data: { avg: 0, count: 0, items: [] } }

    const collabs: { id: string; campaign_id: string; influencer_id: string }[] = []
    const campIds = [...campMap.keys()]
    for (let i = 0; i < campIds.length; i += 150) {
      const { data } = await admin.from('collaborations').select('id, campaign_id, influencer_id').in('campaign_id', campIds.slice(i, i + 150))
      collabs.push(...((data ?? []) as any[]))
    }
    if (!collabs.length) return { success: true, data: { avg: 0, count: 0, items: [] } }
    const collabMap = new Map(collabs.map(c => [c.id, c]))

    const reviews: { collaboration_id: string; rating: number; comment: string | null; created_at: string }[] = []
    const collabIds = [...collabMap.keys()]
    for (let i = 0; i < collabIds.length; i += 150) {
      const { data } = await admin.from('reviews')
        .select('collaboration_id, rating, comment, created_at')
        .eq('reviewer_role', 'influencer')
        .in('collaboration_id', collabIds.slice(i, i + 150))
      reviews.push(...((data ?? []) as any[]))
    }
    const valid = reviews.filter(r => Number(r.rating) >= 1 && Number(r.rating) <= 5)
    if (!valid.length) return { success: true, data: { avg: 0, count: 0, items: [] } }

    const avg = Math.round((valid.reduce((s, r) => s + Number(r.rating), 0) / valid.length) * 10) / 10
    // cele mai noi întâi
    const latest = [...valid].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, Math.max(1, Math.min(10, limit)))

    const infIds = [...new Set(latest.map(r => collabMap.get(r.collaboration_id)?.influencer_id).filter(Boolean))] as string[]
    const { data: infs } = infIds.length ? await admin.from('influencers').select('id, name, avatar').in('id', infIds) : { data: [] as any[] }
    const infMap = new Map((infs ?? []).map((i: any) => [i.id, i]))

    const items: CreatorFeedbackItem[] = latest.map(r => {
      const col = collabMap.get(r.collaboration_id)!
      const inf: any = infMap.get(col.influencer_id) || {}
      const camp: any = campMap.get(col.campaign_id) || {}
      return {
        rating: Number(r.rating),
        comment: String(r.comment || '').trim() || null,
        created_at: r.created_at,
        creator: String(inf.name || 'Creator').trim().split(/\s+/)[0] || 'Creator',
        avatar: inf.avatar || null,
        campaign: campaignName(camp, camp.title || 'Campanie'),
        campaign_id: col.campaign_id,
      }
    })
    return { success: true, data: { avg, count: valid.length, items } }
  } catch (e: any) {
    return { error: e?.message || 'Eroare' }
  }
}
