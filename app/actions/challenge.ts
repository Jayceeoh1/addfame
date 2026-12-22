'use server'

// Concursuri sezoniere (Christmas Race etc.): starea pentru creator, misiunile zilnice și Admin → Concursuri.
// Toate punctele le decide serverul; pagina doar afișează și trimite acțiunile.
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'crypto'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/supabase/verify-admin'
import { referralProfileReady, identityKeys, PROFILE_COLUMNS } from '@/lib/profile-complete'
import {
  type Challenge, type Mission, type MissionKey, MISSION_KEYS, THEMES,
  roToday, isDay, phaseOf, streakLength, hiddenSpot, goldenDay, rollGiftPoints,
  bucharestDayStart, referralAwardEligible,
} from '@/lib/challenge'
import { award, boardOf, rankOf, liveChallenge, shownChallenge, missionsOf, isBanned, notifyOnce } from '@/lib/challenge-server'

async function me() {
  const sb = await createClient()
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return null
  const admin = createAdminClient()
  const { data: inf } = await admin.from('influencers')
    .select(`id, user_id, approval_status, referred_by, referral_code, brand_referral_code, created_at, ${PROFILE_COLUMNS}`)
    .eq('user_id', user.id).maybeSingle()
  return inf ? { admin, inf: inf as any, user } : null
}

const SECRET = () => process.env.CHALLENGE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'addfame'
const sign = (payload: string) => createHmac('sha256', SECRET()).update(payload).digest('base64url')

// ─── Starea pentru creator ─────────────────────────────────────────────────────

export async function getChallengeState() {
  const ctx = await me()
  if (!ctx) return { active: false as const }
  const { admin, inf } = ctx
  const ch = await shownChallenge(admin, undefined, ctx.user.email)
  if (!ch) return { active: false as const }
  const today = roToday()
  const phase = phaseOf(ch, today)
  const missions = (await missionsOf(admin, ch.id)).filter(m => m.enabled)

  const { data: mine } = await admin.from('challenge_points').select('mission, points, day, ref').eq('challenge_id', ch.id).eq('influencer_id', inf.id).range(0, 4999)
  const rows = (mine || []) as { mission: MissionKey; points: number; day: string; ref: string }[]
  const todayRows = rows.filter(r => String(r.day) === today)
  const count = (k: MissionKey, onlyToday = false) => (onlyToday ? todayRows : rows).filter(r => r.mission === k).length
  const earned = (k: MissionKey) => rows.filter(r => r.mission === k).reduce((s, r) => s + (r.points || 0), 0)
  const openDays = rows.filter(r => r.mission === 'daily_open').map(r => String(r.day))

  const [me2, board] = await Promise.all([rankOf(admin, ch.id, inf.id), boardOf(admin, ch.id, ch.top_n)])

  let quiz: null | { question: string; options: string[]; answered: boolean; correct: boolean | null; correctIndex: number | null; explanation: string | null } = null
  if (phase === 'live' && missions.some(m => m.key === 'quiz')) {
    const { data: q } = await admin.from('challenge_quiz').select('question, options, correct, explanation').eq('challenge_id', ch.id).eq('day', today).maybeSingle()
    if (q) {
      const ans = todayRows.find(r => r.mission === 'quiz')
      quiz = {
        question: q.question, options: Array.isArray(q.options) ? q.options.map(String) : [],
        answered: !!ans, correct: ans ? ans.points > 0 : null,
        correctIndex: ans ? Number(q.correct) : null, explanation: ans ? (q.explanation || null) : null,
      }
    }
  }

  // invitațiile făcute în perioada concursului (câți s-au înscris cu codul tău și câți au adus deja puncte)
  // miezul nopții la București, nu un offset fix: iarna +02, vara +03
  const since = bucharestDayStart(ch.starts_on)
  const [{ count: infJoined }, { count: brJoined }] = await Promise.all([
    inf.referral_code
      ? admin.from('influencers').select('id', { count: 'exact', head: true }).eq('referred_by', String(inf.referral_code).toUpperCase()).gte('created_at', since)
      : Promise.resolve({ count: 0 } as any),
    inf.brand_referral_code
      ? admin.from('brands').select('id', { count: 'exact', head: true }).eq('referred_by_influencer', String(inf.brand_referral_code).toUpperCase()).gte('created_at', since)
      : Promise.resolve({ count: 0 } as any),
  ])
  const invites = {
    creators: infJoined || 0, creatorsCounted: count('ref_influencer'),
    brands: brJoined || 0, brandsVerified: count('ref_brand'), brandsLaunched: count('ref_brand_paid'),
  }

  const hiddenFound = count('hidden_item', true) > 0
  const spot = hiddenSpot(ch.id, inf.id, today)
  const banned = await isBanned(admin, ch.id, inf.id)

  return {
    active: true as const,
    challenge: { id: ch.id, name: ch.name, theme: ch.theme, starts_on: ch.starts_on, ends_on: ch.ends_on, top_n: ch.top_n, prizes: ch.prizes, rules_url: ch.rules_url, intro: ch.intro },
    phase, today,
    approved: inf.approval_status === 'approved',
    banned,
    me: { id: inf.id, ...me2 },
    board,
    missions: missions.map(m => ({
      ...m,
      today: count(m.key, true),
      total: count(m.key),
      earned: earned(m.key),
    })),
    streak: streakLength(openDays, today),
    giftOpened: count('daily_gift', true) > 0,
    giftPoints: todayRows.find(r => r.mission === 'daily_gift')?.points ?? null,
    quiz,
    hidden: phase === 'live' && !hiddenFound && missions.some(m => m.key === 'hidden_item') ? { path: spot.path, hint: spot.hint, x: spot.x, y: spot.y } : null,
    hiddenFound,
    referral: { influencer: inf.referral_code || null, brand: inf.brand_referral_code || null },
    invites,
  }
}

export async function getChallengeBoard() {
  const ctx = await me()
  if (!ctx) return { board: [] as any[] }
  const ch = await shownChallenge(ctx.admin, undefined, ctx.user.email)
  if (!ch) return { board: [] as any[] }
  const [board, mine] = await Promise.all([boardOf(ctx.admin, ch.id, ch.top_n), rankOf(ctx.admin, ch.id, ctx.inf.id)])
  return { board, me: mine }
}

/** Starea minimă pentru stratul global (spiriduș, globul ascuns, intrarea zilnică) — mai ușoară decât pagina concursului. */
export async function getChallengeLayer() {
  const ctx = await me()
  if (!ctx || ctx.inf.approval_status !== 'approved') return { live: false as const }
  const ch = await liveChallenge(ctx.admin, undefined, ctx.user.email)
  if (!ch) return { live: false as const }
  if (await isBanned(ctx.admin, ch.id, ctx.inf.id)) return { live: false as const }
  const today = roToday()
  const missions = (await missionsOf(ctx.admin, ch.id)).filter(m => m.enabled)
  const has = (k: MissionKey) => missions.some(m => m.key === k)
  let hidden: null | { path: string; x: number; y: number } = null
  if (has('hidden_item')) {
    const { count } = await ctx.admin.from('challenge_points').select('id', { count: 'exact', head: true })
      .eq('challenge_id', ch.id).eq('influencer_id', ctx.inf.id).eq('mission', 'hidden_item').eq('day', today)
    if (!count) { const s = hiddenSpot(ch.id, ctx.inf.id, today); hidden = { path: s.path, x: s.x, y: s.y } }
  }
  return { live: true as const, me: ctx.inf.id as string, name: ch.name, theme: ch.theme, today, hidden, runner: has('runner') || has('golden_runner'), referred: !!String(ctx.inf.referred_by || '').trim() }
}

/** Pentru cardul din dashboard: concursul afișat și locul creatorului. */
export async function getChallengeSummary() {
  const ctx = await me()
  if (!ctx) return { active: false as const }
  const ch = await shownChallenge(ctx.admin, undefined, ctx.user.email)
  if (!ch) return { active: false as const }
  const r = await rankOf(ctx.admin, ch.id, ctx.inf.id)
  return { active: true as const, name: ch.name, theme: ch.theme, phase: phaseOf(ch), starts_on: ch.starts_on, ends_on: ch.ends_on, prizes: ch.prizes.length, ...r }
}

// ─── Misiuni ───────────────────────────────────────────────────────────────────

async function liveCtx() {
  const ctx = await me()
  if (!ctx) return { error: 'Intră în contul de creator.' as const }
  const ch = await liveChallenge(ctx.admin, undefined, ctx.user.email)
  if (!ch) return { error: 'Concursul nu rulează acum.' as const }
  if (ctx.inf.approval_status !== 'approved') return { error: 'Participă doar profilurile aprobate.' as const }
  return { ...ctx, ch, missions: await missionsOf(ctx.admin, ch.id) }
}

const mission = (list: Mission[], k: MissionKey) => list.find(m => m.key === k && m.enabled) || null

/**
 * Punctele de invitație pentru creatorul care l-a adus pe `inf`.
 * O singură dată: `ref` este id-ul invitatului, iar în tabel există UNIQUE pe (concurs, influencer, misiune, ref).
 * Se apelează când invitatul intră în aplicație sau își salvează profilul; nu scanează înscrierile vechi.
 */
async function awardReferrerForInvitee(admin: ReturnType<typeof createAdminClient>, inf: any, user: { email?: string | null; email_confirmed_at?: string | null }, known?: Challenge | null) {
  try {
    // majoritatea creatorilor nu sunt invitați; nu citim concursul dacă profilul nici nu e gata
    if (!String(inf?.referred_by || '').trim() || inf?.approval_status !== 'approved' || !user?.email_confirmed_at || !referralProfileReady(inf)) return false
    const ch = known ?? (await liveChallenge(admin, undefined, user.email))
    if (!ch || !referralAwardEligible(inf, { emailConfirmed: true, startsOn: ch.starts_on })) return false
    if (await isBanned(admin, ch.id, inf.id)) return false
    const { data: referrer } = await admin.from('influencers').select('id, instagram_handle, platforms, phone').eq('referral_code', String(inf.referred_by).toUpperCase()).maybeSingle()
    if (!referrer || referrer.id === inf.id) return false
    if (await duplicatePerson(admin, ch.id, inf, referrer)) return false
    const missions = await missionsOf(admin, ch.id)
    const r = await award(admin, ch, referrer.id, 'ref_influencer', { ref: inf.id, mission: mission(missions, 'ref_influencer') })
    if (r.ok) await notifyOnce(admin, ch, referrer.id, `ref-${inf.id}`, `👥 +${r.points} puncte în ${ch.name}!`,
      `${String(inf.name || 'Prietenul tău').split(' ')[0]} s-a alăturat AddFame prin invitația ta. Mai invită și alți creatori!`)
    return r.ok
  } catch (e) {
    console.error('[challenge referral]', e)
    return false
  }
}

/**
 * Conturi duble: invitatul are același Instagram/TikTok sau telefon ca cel care l-a invitat
 * sau ca un alt invitat care a adus deja puncte în acest concurs → nu se mai dau puncte.
 */
async function duplicatePerson(admin: ReturnType<typeof createAdminClient>, challengeId: string, inf: any, referrer: any) {
  const mine = new Set(identityKeys(inf))
  if (!mine.size) return false
  if (identityKeys(referrer).some(k => mine.has(k))) return true
  const { data: rows } = await admin.from('challenge_points').select('ref').eq('challenge_id', challengeId).eq('mission', 'ref_influencer')
  const ids = [...new Set((rows || []).map(r => String(r.ref)).filter(id => id && id !== inf.id))]
  for (let i = 0; i < ids.length; i += 200) {
    const { data: others } = await admin.from('influencers').select('id, instagram_handle, platforms, phone').in('id', ids.slice(i, i + 200))
    if ((others || []).some(o => identityKeys(o).some(k => mine.has(k)))) return true
  }
  return false
}

/** Apelat după salvarea profilului (și la intrările următoare din aceeași zi): acordă invitația dacă tocmai s-au îndeplinit condițiile. */
export async function awardChallengeReferral() {
  const ctx = await me()
  if (!ctx) return { awarded: false as const }
  return { awarded: await awardReferrerForInvitee(ctx.admin, ctx.inf, ctx.user) }
}

/** Prima intrare din zi: +puncte, seria de 7 zile și (o singură dată) bonusul pentru cel care l-a invitat. */
export async function challengeCheckIn() {
  const c = await liveCtx()
  if ('error' in c) return { gained: [] as { key: MissionKey; points: number }[] }
  const { admin, inf, ch, missions, user } = c
  const today = roToday()
  const gained: { key: MissionKey; points: number }[] = []

  const open = await award(admin, ch, inf.id, 'daily_open', { ref: today, mission: mission(missions, 'daily_open') })
  if (open.ok) {
    gained.push({ key: 'daily_open', points: open.points })
    // seria: la fiecare 7 zile consecutive
    const { data: days } = await admin.from('challenge_points').select('day').eq('challenge_id', ch.id).eq('influencer_id', inf.id).eq('mission', 'daily_open')
    const n = streakLength((days || []).map((d: any) => String(d.day)), today)
    if (n > 0 && n % 7 === 0) {
      const s = await award(admin, ch, inf.id, 'streak7', { ref: `s-${today}`, mission: mission(missions, 'streak7') })
      if (s.ok) gained.push({ key: 'streak7', points: s.points })
    }
  }

  await awardReferrerForInvitee(admin, inf, user, ch)
  return { gained }
}

export async function openDailyGift() {
  const c = await liveCtx()
  if ('error' in c) return { error: c.error }
  const m = mission(c.missions, 'daily_gift')
  if (!m) return { error: 'Cadoul zilei nu e disponibil în acest concurs.' }
  const today = roToday()
  const points = rollGiftPoints(m.points, m.points_max, randomInt(0, 1_000_000) / 1_000_000)
  const r = await award(c.admin, c.ch, c.inf.id, 'daily_gift', { ref: today, points, mission: m })
  if (r.ok) return { success: true as const, points: r.points }
  if (r.reason === 'duplicate' || r.reason === 'limit') {
    const { data } = await c.admin.from('challenge_points').select('points').eq('challenge_id', c.ch.id).eq('influencer_id', c.inf.id).eq('mission', 'daily_gift').eq('day', today).maybeSingle()
    return { success: true as const, points: data?.points ?? 0, already: true }
  }
  return { error: r.reason === 'banned' ? 'Contul tău nu mai participă la acest concurs.' : 'Nu am putut deschide cadoul. Încearcă din nou.' }
}

export async function answerDailyQuiz(choice: number) {
  const c = await liveCtx()
  if ('error' in c) return { error: c.error }
  const m = mission(c.missions, 'quiz')
  if (!m) return { error: 'Întrebarea zilei nu e disponibilă.' }
  const today = roToday()
  const { data: q } = await c.admin.from('challenge_quiz').select('correct, explanation').eq('challenge_id', c.ch.id).eq('day', today).maybeSingle()
  if (!q) return { error: 'Azi nu avem întrebare.' }
  const correct = Number(choice) === Number(q.correct)
  const r = await award(c.admin, c.ch, c.inf.id, 'quiz', { ref: today, points: correct ? m.points : 0, mission: m })
  if (!r.ok && (r.reason === 'duplicate' || r.reason === 'limit')) return { error: 'Ai răspuns deja azi. Revino mâine!' }
  if (!r.ok) return { error: 'Nu am putut salva răspunsul.' }
  return { success: true as const, correct, points: r.points, correctIndex: Number(q.correct), explanation: q.explanation || null }
}

export async function claimHiddenItem(path: string) {
  const c = await liveCtx()
  if ('error' in c) return { error: c.error }
  const today = roToday()
  const spot = hiddenSpot(c.ch.id, c.inf.id, today)
  const at = String(path || '').split('?')[0]
  if (at !== spot.path && !at.startsWith(spot.path + '/')) return { error: 'Nu e aici.' }
  const r = await award(c.admin, c.ch, c.inf.id, 'hidden_item', { ref: today, mission: mission(c.missions, 'hidden_item') })
  if (r.ok) return { success: true as const, points: r.points }
  return { error: r.reason === 'duplicate' || r.reason === 'limit' ? 'L-ai găsit deja azi.' : 'Nu am putut salva.' }
}

/** Serverul decide dacă apare spiridușul și dacă e cel de aur; întoarce un bilet semnat, valabil câteva secunde. */
export async function spawnRunner() {
  const c = await liveCtx()
  if ('error' in c) return { show: false as const }
  const { admin, ch, inf, missions } = c
  const today = roToday()
  const gm = mission(missions, 'golden_runner')
  let golden = false
  if (gm && goldenDay(ch, inf.id) === today) {
    const { count } = await admin.from('challenge_points').select('id', { count: 'exact', head: true }).eq('challenge_id', ch.id).eq('influencer_id', inf.id).eq('mission', 'golden_runner')
    golden = (count || 0) === 0
  }
  const m = mission(missions, 'runner')
  if (!golden) {
    if (!m) return { show: false as const }
    const { count } = await admin.from('challenge_points').select('id', { count: 'exact', head: true })
      .eq('challenge_id', ch.id).eq('influencer_id', inf.id).eq('mission', 'runner').eq('day', today)
    if (m.daily_limit && (count || 0) >= m.daily_limit) return { show: false as const }
  }
  const nonce = randomBytes(9).toString('base64url')
  const payload = [ch.id, inf.id, Date.now(), golden ? 1 : 0, nonce].join('.')
  return { show: true as const, golden, token: `${payload}.${sign(payload)}`, fromLeft: randomInt(0, 2) === 0, top: randomInt(18, 78), seconds: golden ? 4 : 6 }
}

export async function catchRunner(token: string) {
  const c = await liveCtx()
  if ('error' in c) return { error: c.error }
  const parts = String(token || '').split('.')
  if (parts.length !== 6) return { error: 'Prea târziu!' }
  const payload = parts.slice(0, 5).join('.')
  const a = Buffer.from(sign(payload)), b = Buffer.from(parts[5])
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { error: 'Prea târziu!' }
  const [chId, infId, ts, gold, nonce] = parts
  const age = Date.now() - Number(ts)
  if (chId !== c.ch.id || infId !== c.inf.id || !(age >= 500 && age <= 30_000)) return { error: 'Prea târziu!' }
  const golden = gold === '1'
  const key: MissionKey = golden ? 'golden_runner' : 'runner'
  const r = await award(c.admin, c.ch, c.inf.id, key, { ref: golden ? 'golden' : nonce, mission: mission(c.missions, key) })
  if (r.ok) return { success: true as const, points: r.points, golden }
  return { error: r.reason === 'limit' || r.reason === 'duplicate' ? 'Ai prins deja destui azi!' : 'Nu am putut salva.' }
}

// ─── Admin → Concursuri ────────────────────────────────────────────────────────

export async function adminListChallenges() {
  const auth = await requireAdmin()
  if ('error' in auth) return auth
  const admin = createAdminClient()
  const { data, error } = await admin.from('challenges').select('*').order('starts_on', { ascending: false })
  if (error) return { error: error.message.includes('does not exist') ? 'Rulează întâi SQL 88 (concursuri).' : error.message }
  return { success: true as const, challenges: data || [], themes: Object.entries(THEMES).map(([k, t]) => ({ key: k, label: t.label, emoji: t.emoji })) }
}

export async function adminGetChallenge(id: string) {
  const auth = await requireAdmin()
  if ('error' in auth) return auth
  const admin = createAdminClient()
  const [{ data: ch }, missions, { data: quiz }, { data: bans }] = await Promise.all([
    admin.from('challenges').select('*').eq('id', id).maybeSingle(),
    missionsOf(admin, id),
    admin.from('challenge_quiz').select('day, question, options, correct, explanation').eq('challenge_id', id).order('day'),
    admin.from('challenge_bans').select('influencer_id, reason, created_at').eq('challenge_id', id),
  ])
  if (!ch) return { error: 'Concurs negăsit.' }
  const board = await boardOf(admin, id, 100)
  // câte invitații/branduri a adus fiecare din clasament (misiunile cu invitații)
  const refCounts = new Map<string, { creators: number; brands: number; launched: number }>()
  if (board.length) {
    const { data: refs } = await admin.from('challenge_points').select('influencer_id, mission').eq('challenge_id', id)
      .in('mission', ['ref_influencer', 'ref_brand', 'ref_brand_paid']).in('influencer_id', board.map(b => b.influencer_id))
    for (const r of refs || []) {
      const v = refCounts.get(r.influencer_id) || { creators: 0, brands: 0, launched: 0 }
      if (r.mission === 'ref_influencer') v.creators++; else if (r.mission === 'ref_brand') v.brands++; else v.launched++
      refCounts.set(r.influencer_id, v)
    }
  }
  const ids = [...new Set([...board.map(b => b.influencer_id), ...(bans || []).map((b: any) => b.influencer_id)])]
  const { data: infs } = ids.length ? await admin.from('influencers').select('id, name, email, phone, instagram_handle').in('id', ids) : { data: [] as any[] }
  const byId = new Map((infs || []).map((i: any) => [i.id, i]))
  const { count: players } = await admin.from('challenge_points').select('influencer_id', { count: 'exact', head: true }).eq('challenge_id', id).eq('mission', 'daily_open').eq('day', roToday())
  return {
    success: true as const, challenge: ch, missions, quiz: quiz || [],
    board: board.map(b => ({ ...b, refs: refCounts.get(b.influencer_id) || { creators: 0, brands: 0, launched: 0 }, ...(byId.get(b.influencer_id) ? { email: byId.get(b.influencer_id).email, phone: byId.get(b.influencer_id).phone, instagram: byId.get(b.influencer_id).instagram_handle } : {}) })),
    bans: (bans || []).map((b: any) => ({ ...b, name: byId.get(b.influencer_id)?.name || '—' })),
    todayPlayers: players || 0,
  }
}

export async function adminSaveChallenge(input: {
  id?: string; slug?: string; name: string; theme: string; starts_on: string; ends_on: string; enabled: boolean;
  top_n: number; intro?: string | null; rules_url?: string | null; test_emails?: string; prizes: { place: number; title: string; image?: string | null }[]
}) {
  const auth = await requireAdmin()
  if ('error' in auth) return auth
  if (!String(input.name || '').trim()) return { error: 'Lipsește numele concursului.' }
  if (!isDay(input.starts_on) || !isDay(input.ends_on) || input.ends_on < input.starts_on) return { error: 'Datele nu sunt valide.' }
  if (!(input.theme in THEMES)) return { error: 'Temă necunoscută.' }
  const admin = createAdminClient()
  const row = {
    name: String(input.name).trim().slice(0, 80), theme: input.theme, starts_on: input.starts_on, ends_on: input.ends_on,
    enabled: !!input.enabled, top_n: Math.max(3, Math.min(100, Math.round(Number(input.top_n) || 20))),
    intro: input.intro ? String(input.intro).slice(0, 400) : null,
    rules_url: input.rules_url ? String(input.rules_url).slice(0, 300) : null,
    test_emails: String(input.test_emails || '').split(/[\s,;]+/).map(e => e.trim().toLowerCase()).filter(e => /^[^\s@]+@[^\s@]+$/.test(e)).slice(0, 20),
    prizes: (input.prizes || []).filter(p => String(p.title || '').trim()).slice(0, 20)
      .map((p, i) => ({ place: Number(p.place) || i + 1, title: String(p.title).trim().slice(0, 120), image: p.image ? String(p.image).slice(0, 400) : null })),
    updated_at: new Date().toISOString(),
  }
  if (input.id) {
    const { error } = await admin.from('challenges').update(row).eq('id', input.id)
    if (error) return { error: error.message }
    revalidatePath('/admin/concursuri')
    return { success: true as const, id: input.id }
  }
  // concurs nou: copiază misiunile ultimului concurs (punctaje refolosibile)
  const slug = (input.slug || `${input.theme}-${input.starts_on}`).toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 60)
  const { data: created, error } = await admin.from('challenges').insert({ ...row, slug }).select('id').single()
  if (error || !created) return { error: error?.message || 'Nu am putut crea concursul.' }
  const { data: last } = await admin.from('challenges').select('id').neq('id', created.id).order('created_at', { ascending: false }).limit(1)
  if (last?.[0]) {
    const prev = await missionsOf(admin, last[0].id)
    if (prev.length) await admin.from('challenge_missions').insert(prev.map(m => ({ ...m, challenge_id: created.id })))
  }
  revalidatePath('/admin/concursuri')
  return { success: true as const, id: created.id }
}

export async function adminSaveMissions(challengeId: string, list: Mission[]) {
  const auth = await requireAdmin()
  if ('error' in auth) return auth
  const admin = createAdminClient()
  const num = (v: any, min: number, max: number) => (v === '' || v == null || isNaN(Number(v)) ? null : Math.max(min, Math.min(max, Math.round(Number(v)))))
  const rows = (list || []).filter(m => MISSION_KEYS.includes(m.key)).map((m, i) => ({
    challenge_id: challengeId, key: m.key,
    title: String(m.title || m.key).slice(0, 80), description: m.description ? String(m.description).slice(0, 300) : null,
    points: num(m.points, 0, 10000) ?? 0, points_max: num(m.points_max, 0, 10000),
    daily_limit: num(m.daily_limit, 1, 1000), total_limit: num(m.total_limit, 1, 100000),
    enabled: !!m.enabled, sort: Number(m.sort) || (i + 1) * 10,
  }))
  const { error } = await admin.from('challenge_missions').upsert(rows, { onConflict: 'challenge_id,key' })
  if (error) return { error: error.message }
  return { success: true as const }
}

export async function adminSaveQuiz(challengeId: string, items: { day: string; question: string; options: string[]; correct: number; explanation?: string | null }[]) {
  const auth = await requireAdmin()
  if ('error' in auth) return auth
  const admin = createAdminClient()
  const clean = (items || []).filter(q => isDay(q.day) && String(q.question || '').trim() && (q.options || []).filter(o => String(o).trim()).length >= 2)
  const rows = clean.map(q => {
    const options = q.options.map(o => String(o).trim()).filter(Boolean).slice(0, 4)
    return { challenge_id: challengeId, day: q.day, question: String(q.question).trim().slice(0, 300), options, correct: Math.max(0, Math.min(options.length - 1, Number(q.correct) || 0)), explanation: q.explanation ? String(q.explanation).slice(0, 400) : null }
  })
  const keep = rows.map(r => r.day)
  const del = admin.from('challenge_quiz').delete().eq('challenge_id', challengeId)
  const { error: dErr } = keep.length ? await del.not('day', 'in', `(${keep.join(',')})`) : await del
  if (dErr) return { error: dErr.message }
  if (rows.length) {
    const { error } = await admin.from('challenge_quiz').upsert(rows, { onConflict: 'challenge_id,day' })
    if (error) return { error: error.message }
  }
  return { success: true as const, saved: rows.length }
}

export async function adminSetBan(challengeId: string, influencerId: string, banned: boolean, reason?: string) {
  const auth = await requireAdmin()
  if ('error' in auth) return auth
  const admin = createAdminClient()
  const { error } = banned
    ? await admin.from('challenge_bans').upsert({ challenge_id: challengeId, influencer_id: influencerId, reason: reason || null })
    : await admin.from('challenge_bans').delete().eq('challenge_id', challengeId).eq('influencer_id', influencerId)
  if (error) return { error: error.message }
  return { success: true as const }
}
