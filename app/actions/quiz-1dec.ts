'use server'

// Quiz de 1 Decembrie: starea (pornit? a jucat?), trimiterea răspunsurilor (+25 puncte o singură dată) și comutatorul din Admin.

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/supabase/verify-admin'
import { scoreQuiz, QUIZ_POINTS, QUIZ_TYPES } from '@/lib/quiz-1dec'
import { logScore } from '@/lib/score-log'
import { igHandleOf } from '@/lib/dm-list'

const SETTING = 'quiz_1dec'
const TABLE = 'quiz_1dec_results'

async function quizEnabled(admin: ReturnType<typeof createAdminClient>) {
  const { data } = await admin.from('platform_settings').select('value').eq('key', SETTING).maybeSingle()
  return (data?.value as any)?.enabled === true
}

async function me() {
  const sb = await createClient()
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return null
  const admin = createAdminClient()
  const { data: inf } = await admin.from('influencers').select('id, user_id, name, instagram_handle, platforms, approval_status').eq('user_id', user.id).maybeSingle()
  return inf ? { admin, inf } : null
}

function handleOf(inf: any): string {
  const h = igHandleOf(inf)
  return h ? '@' + h : (inf?.name || '')
}

export async function getQuizState() {
  const ctx = await me()
  if (!ctx) return { enabled: false as const }
  if (!(await quizEnabled(ctx.admin))) return { enabled: false as const }
  const { data: r } = await ctx.admin.from(TABLE).select('result, points, created_at').eq('influencer_id', ctx.inf.id).maybeSingle()
  return {
    enabled: true as const,
    approved: ctx.inf.approval_status === 'approved',
    handle: handleOf(ctx.inf),
    result: r ? { typeId: r.result as string, points: r.points as number } : null,
  }
}

export async function submitQuiz(answers: number[]) {
  const ctx = await me()
  if (!ctx) return { error: 'Intră în contul de creator ca să joci.' }
  const { admin, inf } = ctx
  if (!(await quizEnabled(admin))) return { error: 'Quiz-ul nu mai e activ.' }
  const res = scoreQuiz(answers)
  if (!res) return { error: 'Răspunde la toate cele 8 întrebări.' }

  const points = inf.approval_status === 'approved' ? QUIZ_POINTS : 0
  const { error: insErr } = await admin.from(TABLE).insert({
    influencer_id: inf.id, answers, result: res.type.id, points,
  })
  if (insErr) {
    // a mai jucat: întoarcem rezultatul salvat, fără puncte noi
    if (insErr.code === '23505') {
      const { data: r } = await admin.from(TABLE).select('result').eq('influencer_id', inf.id).maybeSingle()
      return { success: true as const, alreadyPlayed: true, typeId: (r?.result as string) || res.type.id, points: 0 }
    }
    return { error: 'Quiz-ul nu e pornit încă (rulează SQL 70).' }
  }

  if (points > 0) {
    const { data: fresh } = await admin.from('influencers').select('creator_score').eq('id', inf.id).maybeSingle()
    await admin.from('influencers').update({ creator_score: (fresh?.creator_score ?? 0) + points }).eq('id', inf.id)
    await logScore(admin, { influencerId: inf.id, points, kind: 'quiz_1dec', label: 'Quiz 1 Decembrie' })
    try {
      await admin.from('notifications').insert({
        user_id: inf.user_id, title: `🇷🇴 +${points} puncte: ești ${res.type.name}!`,
        body: 'Ai terminat quiz-ul de 1 Decembrie. Postează-ți rezultatul pe Story și dă tag @addfame.ro!',
        link: '/influencer/quiz-1-decembrie', read: false,
      })
    } catch { /* opțional */ }
  }
  return { success: true as const, alreadyPlayed: false, typeId: res.type.id, points }
}

// ─── Admin ────────────────────────────────────────────────────────────────────
export async function adminGetQuiz() {
  const auth = await requireAdmin()
  if ('error' in auth) return auth
  const admin = createAdminClient()
  const enabled = await quizEnabled(admin)
  const { data, error } = await admin.from(TABLE).select('result, points')
  if (error) return { success: true as const, enabled, ready: false, total: 0, points: 0, byType: [] as any[] }
  const rows = data || []
  return {
    success: true as const, enabled, ready: true,
    total: rows.length,
    points: rows.reduce((s: number, r: any) => s + (r.points || 0), 0),
    byType: QUIZ_TYPES.map(t => ({ id: t.id, name: t.name, count: rows.filter((r: any) => r.result === t.id).length })),
  }
}

export async function adminSetQuizEnabled(enabled: boolean) {
  const auth = await requireAdmin()
  if ('error' in auth) return auth
  const admin = createAdminClient()
  const { error } = await admin.from('platform_settings').upsert({
    key: SETTING, value: { enabled: !!enabled }, label: 'Quiz 1 Decembrie',
    description: 'Quiz-ul „Ce fel de creator român ești?” în dashboardul influencerilor (+25 puncte o dată)',
    updated_at: new Date().toISOString(),
  }, { onConflict: 'key' })
  if (error) return { error: error.message }
  revalidatePath('/influencer/dashboard')
  return { success: true as const, enabled: !!enabled }
}
