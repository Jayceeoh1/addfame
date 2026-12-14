// Concursuri — logica de server (fără 'use server': funcțiile NU sunt expuse ca endpoint-uri).
// Se apelează din app/actions/challenge.ts și din hook-urile existente (aprobări, colaborări finalizate).
import { createAdminClient } from '@/lib/supabase/admin'
import { type Challenge, type Mission, type MissionKey, roToday, themeOf } from '@/lib/challenge'

type Admin = ReturnType<typeof createAdminClient>

export const CHALLENGE_PAGE = '/influencer/concurs'

const asChallenge = (r: any): Challenge => ({
  id: r.id, slug: r.slug, name: r.name, theme: r.theme, starts_on: String(r.starts_on), ends_on: String(r.ends_on),
  enabled: !!r.enabled, top_n: Number(r.top_n) || 20, prizes: Array.isArray(r.prizes) ? r.prizes : [],
  rules_url: r.rules_url || null, intro: r.intro || null,
})

/** Concursul care rulează azi (pornit și în perioadă). */
const visible = (q: any, email?: string | null) => {
  const e = String(email || '').trim().toLowerCase()
  // conturile de test văd și concursurile oprite în care sunt trecute (pentru probe înainte de lansare)
  return e && /^[^\s,{}"]+@[^\s,{}"]+$/.test(e) ? q.or(`enabled.eq.true,test_emails.cs.{${e}}`) : q.eq('enabled', true)
}

export async function liveChallenge(admin: Admin, today = roToday(), email?: string | null): Promise<Challenge | null> {
  const { data, error } = await visible(admin.from('challenges').select('*'), email)
    .lte('starts_on', today).gte('ends_on', today)
    .order('starts_on', { ascending: false }).limit(1)
  if (error || !data?.length) return null
  return asChallenge(data[0])
}

/** Concursul de afișat: cel care rulează, următorul (până la 14 zile înainte) sau cel încheiat de curând (7 zile). */
export async function shownChallenge(admin: Admin, today = roToday(), email?: string | null): Promise<Challenge | null> {
  const live = await liveChallenge(admin, today, email)
  if (live) return live
  const { data } = await visible(admin.from('challenges').select('*'), email).order('starts_on', { ascending: true })
  const list = (data || []).map(asChallenge)
  const plus = (d: string, n: number) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
  return list.find(c => c.starts_on > today && plus(today, 14) >= c.starts_on)
    || [...list].reverse().find(c => c.ends_on < today && plus(c.ends_on, 7) >= today)
    || null
}

export async function missionsOf(admin: Admin, challengeId: string): Promise<Mission[]> {
  const { data } = await admin.from('challenge_missions').select('*').eq('challenge_id', challengeId).order('sort')
  return (data || []).map((m: any) => ({
    key: m.key, title: m.title, description: m.description, points: Number(m.points) || 0,
    points_max: m.points_max == null ? null : Number(m.points_max), daily_limit: m.daily_limit, total_limit: m.total_limit,
    enabled: !!m.enabled, sort: m.sort,
  }))
}

export async function isBanned(admin: Admin, challengeId: string, influencerId: string) {
  const { data } = await admin.from('challenge_bans').select('influencer_id').eq('challenge_id', challengeId).eq('influencer_id', influencerId).maybeSingle()
  return !!data
}

export type AwardResult = { ok: boolean; points: number; reason?: 'disabled' | 'limit' | 'duplicate' | 'banned' | 'not_approved' | 'error' }

/**
 * Acordă punctele unei misiuni, cu toate verificările: misiune pornită, participant aprobat și nedescalificat,
 * limită pe zi și pe concurs. `ref` face câștigul unic (ziua, colaborarea, brandul...).
 */
export async function award(admin: Admin, ch: Challenge, influencerId: string, key: MissionKey,
  opts: { ref: string; points?: number; mission?: Mission | null; day?: string; notify?: boolean } ): Promise<AwardResult> {
  try {
    const day = opts.day || roToday()
    const mission = opts.mission ?? (await missionsOf(admin, ch.id)).find(m => m.key === key)
    if (!mission || !mission.enabled) return { ok: false, points: 0, reason: 'disabled' }
    const { data: inf } = await admin.from('influencers').select('approval_status').eq('id', influencerId).maybeSingle()
    if (inf?.approval_status !== 'approved') return { ok: false, points: 0, reason: 'not_approved' }
    if (await isBanned(admin, ch.id, influencerId)) return { ok: false, points: 0, reason: 'banned' }

    if (mission.daily_limit) {
      const { count } = await admin.from('challenge_points').select('id', { count: 'exact', head: true })
        .eq('challenge_id', ch.id).eq('influencer_id', influencerId).eq('mission', key).eq('day', day)
      if ((count || 0) >= mission.daily_limit) return { ok: false, points: 0, reason: 'limit' }
    }
    if (mission.total_limit) {
      const { count } = await admin.from('challenge_points').select('id', { count: 'exact', head: true })
        .eq('challenge_id', ch.id).eq('influencer_id', influencerId).eq('mission', key)
      if ((count || 0) >= mission.total_limit) return { ok: false, points: 0, reason: 'limit' }
    }

    const points = Math.max(0, Math.round(opts.points ?? mission.points))
    const { error } = await admin.from('challenge_points').insert({ challenge_id: ch.id, influencer_id: influencerId, mission: key, points, day, ref: opts.ref })
    if (error) return { ok: false, points: 0, reason: error.code === '23505' ? 'duplicate' : 'error' }
    if (points > 0 && opts.notify !== false) await notifyOvertaken(admin, ch, influencerId, points).catch(() => {})
    return { ok: true, points }
  } catch (e) {
    console.error('[challenge award]', e)
    return { ok: false, points: 0, reason: 'error' }
  }
}

export async function rankOf(admin: Admin, challengeId: string, influencerId: string) {
  const { data } = await admin.rpc('challenge_rank', { p_challenge: challengeId, p_influencer: influencerId })
  const r: any = Array.isArray(data) ? data[0] : data
  return { points: Number(r?.points) || 0, rank: r?.rank == null ? null : Number(r.rank), players: Number(r?.players) || 0 }
}

export async function boardOf(admin: Admin, challengeId: string, limit: number) {
  const { data } = await admin.rpc('challenge_board', { p_challenge: challengeId, p_limit: limit })
  return ((data || []) as any[]).map((r, i) => ({ rank: i + 1, influencer_id: r.influencer_id as string, name: String(r.name || 'Creator'), avatar: r.avatar || null, points: Number(r.points) || 0 }))
}

async function notifyUser(admin: Admin, influencerId: string, title: string, body: string, link = CHALLENGE_PAGE) {
  const { data: inf } = await admin.from('influencers').select('user_id').eq('id', influencerId).maybeSingle()
  if (inf?.user_id) await admin.from('notifications').insert({ user_id: inf.user_id, title, body, link, read: false })
}

/** O singură notificare de un anumit fel pe zi, per creator. */
async function claimNotice(admin: Admin, challengeId: string, influencerId: string, kind: string, day = roToday()) {
  const { error } = await admin.from('challenge_notices').insert({ challenge_id: challengeId, influencer_id: influencerId, kind, day })
  return !error
}

/**
 * „Te-a depășit X”: după un câștig, cei din top care aveau între totalul vechi și cel nou au fost depășiți.
 * Maximum o notificare de acest fel pe zi pentru fiecare creator, doar pentru cei din clasament (top N).
 */
async function notifyOvertaken(admin: Admin, ch: Challenge, influencerId: string, gained: number) {
  const board = await boardOf(admin, ch.id, ch.top_n)
  const meRow = board.find(r => r.influencer_id === influencerId)
  if (!meRow) return
  const before = meRow.points - gained
  const passed = board.filter(r => r.influencer_id !== influencerId && r.points >= before && r.points < meRow.points)
  if (!passed.length) return
  const first = meRow.name.trim().split(/\s+/)[0] || 'Cineva'
  const t = themeOf(ch.theme)
  for (const r of passed) {
    if (!(await claimNotice(admin, ch.id, r.influencer_id, 'overtaken'))) continue
    await notifyUser(admin, r.influencer_id, `⚡ ${first} te-a depășit în ${ch.name}!`,
      `Acum ești pe locul ${r.rank}. Intră azi, adună puncte și recuperează-ți locul! ${t.emoji}`)
  }
}

export async function notifyOnce(admin: Admin, ch: Challenge, influencerId: string, kind: string, title: string, body: string) {
  if (await claimNotice(admin, ch.id, influencerId, kind)) await notifyUser(admin, influencerId, title, body)
}

// ─── Hook-uri apelate din fluxurile existente ───────────────────────────────────

/** Colaborare finalizată și aprobată de brand. */
export async function challengeOnCollabDone(influencerId: string, collabId: string) {
  try {
    const admin = createAdminClient()
    const ch = await liveChallenge(admin)
    if (!ch) return
    const r = await award(admin, ch, influencerId, 'collab_done', { ref: collabId })
    if (r.ok) await notifyUser(admin, influencerId, `🏁 +${r.points} puncte în ${ch.name}!`, 'Ai finalizat o colaborare. Bravo, urci în clasament!')
  } catch (e) { console.error('[challenge collab]', e) }
}

/** Brand verificat de admin: dacă a venit prin linkul de brand al unui creator, creatorul primește punctele. */
export async function challengeOnBrandVerified(brandId: string) {
  try {
    const admin = createAdminClient()
    const ch = await liveChallenge(admin)
    if (!ch) return
    const { data: b } = await admin.from('brands').select('id, name, created_at, referred_by_influencer').eq('id', brandId).maybeSingle()
    if (!b?.referred_by_influencer) return
    // doar brandurile înscrise în perioada concursului
    if (String(b.created_at).slice(0, 10) < ch.starts_on) return
    const { data: inf } = await admin.from('influencers').select('id').eq('brand_referral_code', String(b.referred_by_influencer).toUpperCase()).maybeSingle()
    if (!inf) return
    const r = await award(admin, ch, inf.id, 'ref_brand', { ref: b.id })
    if (r.ok) await notifyUser(admin, inf.id, `🏢 +${r.points} puncte în ${ch.name}!`, `Brandul ${b.name || 'invitat de tine'} a fost verificat. Când lansează o campanie, primești încă un bonus mare!`)
  } catch (e) { console.error('[challenge brand]', e) }
}

/** Campanie aprobată și activă (deci plătită): bonus pentru creatorul care a adus brandul. O dată pe brand. */
export async function challengeOnCampaignActive(campaignId: string) {
  try {
    const admin = createAdminClient()
    const ch = await liveChallenge(admin)
    if (!ch) return
    const { data: camp } = await admin.from('campaigns').select('id, brand_id').eq('id', campaignId).maybeSingle()
    if (!camp?.brand_id) return
    const { data: b } = await admin.from('brands').select('id, name, referred_by_influencer').eq('id', camp.brand_id).maybeSingle()
    if (!b?.referred_by_influencer) return
    const { data: inf } = await admin.from('influencers').select('id').eq('brand_referral_code', String(b.referred_by_influencer).toUpperCase()).maybeSingle()
    if (!inf) return
    const r = await award(admin, ch, inf.id, 'ref_brand_paid', { ref: b.id })
    if (r.ok) await notifyUser(admin, inf.id, `🚀 +${r.points} puncte în ${ch.name}!`, `Brandul ${b.name || 'adus de tine'} a lansat o campanie. Super treabă!`)
  } catch (e) { console.error('[challenge campaign]', e) }
}
