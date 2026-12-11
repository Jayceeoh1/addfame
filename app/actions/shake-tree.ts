'use server'

// „Scutură bradul”: starea pentru influencer, scuturarea zilnică (punctele le alege serverul) și comutatorul din Admin.
import { revalidatePath } from 'next/cache'
import { randomInt } from 'crypto'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/supabase/verify-admin'
import { logScore } from '@/lib/score-log'
import { TREE_SETTING, TREE_DEFAULT, TREE_STREAK_BONUS, roToday, eventDays, rollGift, isDay } from '@/lib/shake-tree'

const TABLE = 'tree_shakes'

async function settings(admin: ReturnType<typeof createAdminClient>) {
  const { data } = await admin.from('platform_settings').select('value').eq('key', TREE_SETTING).maybeSingle()
  const v = (data?.value as any) || {}
  return {
    enabled: v.enabled === true,
    start: isDay(v.start) ? v.start : TREE_DEFAULT.start,
    end: isDay(v.end) ? v.end : TREE_DEFAULT.end,
  }
}

async function me() {
  const sb = await createClient()
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return null
  const admin = createAdminClient()
  const { data: inf } = await admin.from('influencers').select('id, user_id, name, approval_status').eq('user_id', user.id).maybeSingle()
  return inf ? { admin, inf } : null
}

export async function getTreeState() {
  const ctx = await me()
  if (!ctx) return { enabled: false as const }
  const s = await settings(ctx.admin)
  if (!s.enabled) return { enabled: false as const }
  const today = roToday()
  const days = eventDays(s.start, s.end)
  if (today > s.end) return { enabled: false as const }
  const { data, error } = await ctx.admin.from(TABLE).select('day, points, bonus').eq('influencer_id', ctx.inf.id)
  if (error) return { enabled: false as const }
  const mine = new Map((data || []).map((r: any) => [String(r.day), { points: r.points as number, bonus: r.bonus as number }]))
  return {
    enabled: true as const,
    phase: (today < s.start ? 'soon' : 'live') as 'soon' | 'live',
    start: s.start, end: s.end, today,
    approved: ctx.inf.approval_status === 'approved',
    name: (ctx.inf.name as string) || '',
    days: days.map(d => ({ day: d, ...(mine.get(d) || { points: null as number | null, bonus: 0 }) })),
    shakenToday: mine.has(today),
    total: [...mine.values()].reduce((n, r) => n + (r.points || 0) + (r.bonus || 0), 0),
    streakBonus: TREE_STREAK_BONUS,
  }
}

export async function shakeTree() {
  const ctx = await me()
  if (!ctx) return { error: 'Intră în contul de creator ca să scuturi bradul.' }
  const { admin, inf } = ctx
  const s = await settings(admin)
  const today = roToday()
  if (!s.enabled || today < s.start || today > s.end) return { error: 'Bradul nu se poate scutura acum.' }
  if (inf.approval_status !== 'approved') return { error: 'Bradul îl pot scutura doar profilurile aprobate. Completează-ți profilul și revino!' }

  const points = rollGift(randomInt(0, 1_000_000) / 1_000_000)
  // bonus în ultima zi pentru cine a scuturat în toate zilele de dinainte
  let bonus = 0
  const days = eventDays(s.start, s.end)
  if (today === s.end && days.length > 1) {
    const { count } = await admin.from(TABLE).select('id', { count: 'exact', head: true })
      .eq('influencer_id', inf.id).gte('day', s.start).lt('day', s.end)
    if ((count || 0) >= days.length - 1) bonus = TREE_STREAK_BONUS
  }

  const { error } = await admin.from(TABLE).insert({ influencer_id: inf.id, day: today, points, bonus })
  if (error) {
    if (error.code === '23505') {
      const { data: r } = await admin.from(TABLE).select('points, bonus').eq('influencer_id', inf.id).eq('day', today).maybeSingle()
      return { success: true as const, already: true, points: r?.points ?? 0, bonus: r?.bonus ?? 0 }
    }
    return { error: 'Evenimentul nu e pornit încă (rulează SQL 86).' }
  }

  const won = points + bonus
  const { data: fresh } = await admin.from('influencers').select('creator_score').eq('id', inf.id).maybeSingle()
  await admin.from('influencers').update({ creator_score: (fresh?.creator_score ?? 0) + won }).eq('id', inf.id)
  await logScore(admin, [
    { influencerId: inf.id, points, kind: 'shake_tree', label: 'Scutură bradul 🎄' },
    ...(bonus ? [{ influencerId: inf.id, points: bonus, kind: 'shake_tree', label: 'Scutură bradul · 7 din 7' }] : []),
  ])
  return { success: true as const, already: false, points, bonus }
}

// ─── Admin ────────────────────────────────────────────────────────────────────
export async function adminGetTree() {
  const auth = await requireAdmin()
  if ('error' in auth) return auth
  const admin = createAdminClient()
  const s = await settings(admin)
  const { data, error } = await admin.from(TABLE).select('influencer_id, day, points, bonus').gte('day', s.start).lte('day', s.end).range(0, 9999)
  if (error) return { success: true as const, ...s, ready: false, shakes: 0, players: 0, points: 0, perDay: [] as { day: string; count: number; points: number }[], streaks: 0 }
  const rows = data || []
  return {
    success: true as const, ...s, ready: true,
    shakes: rows.length,
    players: new Set(rows.map((r: any) => r.influencer_id)).size,
    points: rows.reduce((n: number, r: any) => n + (r.points || 0) + (r.bonus || 0), 0),
    streaks: rows.filter((r: any) => r.bonus > 0).length,
    perDay: eventDays(s.start, s.end).map(d => {
      const day = rows.filter((r: any) => String(r.day) === d)
      return { day: d, count: day.length, points: day.reduce((n: number, r: any) => n + (r.points || 0) + (r.bonus || 0), 0) }
    }),
  }
}

export async function adminSetTree(input: { enabled: boolean; start: string; end: string }) {
  const auth = await requireAdmin()
  if ('error' in auth) return auth
  if (!isDay(input.start) || !isDay(input.end) || input.end < input.start) return { error: 'Datele nu sunt valide.' }
  const admin = createAdminClient()
  const { error } = await admin.from('platform_settings').upsert({
    key: TREE_SETTING, value: { enabled: !!input.enabled, start: input.start, end: input.end }, label: 'Scutură bradul',
    description: 'Eveniment de iarnă: o scuturare pe zi, cadou de 5–35 puncte, +25 pentru 7 din 7',
    updated_at: new Date().toISOString(),
  }, { onConflict: 'key' })
  if (error) return { error: error.message }
  revalidatePath('/influencer/dashboard')
  return { success: true as const }
}
