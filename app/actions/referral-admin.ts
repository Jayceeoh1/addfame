'use server'

// Admin → Puncte: cine a câștigat Mystery Box-ul (50 de invitați activi) și cine e aproape.
import { requireAdmin } from '@/lib/supabase/verify-admin'
import { createAdminClient } from '@/lib/supabase/admin'
import { MYSTERY_BOX_AT, MYSTERY_BOX_KIND } from '@/lib/referral-rewards'

export type ReferrerRow = { id: string; name: string; email: string | null; phone: string | null; active: number; total: number; boxAt: string | null }

export async function adminGetReferrals() {
  const auth = await requireAdmin()
  if ('error' in auth) return auth
  const admin = createAdminClient()

  // toți influencerii veniți prin invitație (doar codul și dacă sunt activi)
  const refs: { referred_by: string; referral_bonus_paid: boolean | null }[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from('influencers').select('referred_by, referral_bonus_paid').not('referred_by', 'is', null).range(from, from + 999)
    if (error) return { error: error.message }
    refs.push(...((data ?? []) as any[]))
    if (!data || data.length < 1000) break
  }
  const by = new Map<string, { active: number; total: number }>()
  for (const r of refs) {
    const k = String(r.referred_by || '').toUpperCase()
    if (!k) continue
    const v = by.get(k) || { active: 0, total: 0 }
    v.total++; if (r.referral_bonus_paid) v.active++
    by.set(k, v)
  }
  const top = [...by.entries()].sort((a, b) => b[1].active - a[1].active || b[1].total - a[1].total).slice(0, 15)

  const { data: boxes } = await admin.from('creator_score_log').select('influencer_id, created_at').eq('kind', MYSTERY_BOX_KIND)
  const boxBy = new Map((boxes ?? []).map((b: any) => [b.influencer_id, b.created_at]))

  const codes = top.map(([k]) => k)
  const { data: infs } = codes.length ? await admin.from('influencers').select('id, name, email, phone, referral_code').in('referral_code', codes) : { data: [] as any[] }
  const infBy = new Map((infs ?? []).map((i: any) => [String(i.referral_code).toUpperCase(), i]))

  const rows: ReferrerRow[] = top.map(([code, v]) => {
    const i: any = infBy.get(code) || {}
    return { id: i.id || code, name: i.name || code, email: i.email || null, phone: i.phone || null, active: v.active, total: v.total, boxAt: i.id ? (boxBy.get(i.id) || null) : null }
  })
  // câștigătorii care nu mai sunt în top 15 (rar) rămân vizibili
  const missing = [...boxBy.keys()].filter(id => !rows.some(r => r.id === id))
  if (missing.length) {
    const { data: extra } = await admin.from('influencers').select('id, name, email, phone').in('id', missing)
    for (const i of extra ?? []) rows.push({ id: i.id, name: i.name, email: i.email, phone: i.phone, active: MYSTERY_BOX_AT, total: MYSTERY_BOX_AT, boxAt: boxBy.get(i.id) || null })
  }
  return { success: true as const, boxAt: MYSTERY_BOX_AT, rows }
}
