'use server'
// Admin → Academie → Asistent AI: cine a trimis clipuri asistentului virtual, când și ce feedback a primit.
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/supabase/verify-admin'
import { monthStartISO, ASSISTANT_MONTHLY_CREDITS } from '@/lib/academy-assistant'

export type AdminAssistantRow = {
  id: string; created_at: string; goal: string | null; platform: string | null; script: string | null
  score: number | null; result: any; thumb: string | null
  influencer: { id: string; name: string; avatar: string | null; handle: string | null }
}

export async function adminAssistantUsage(): Promise<{ error: string } | { rows: AdminAssistantRow[]; monthStart: string; limit: number }> {
  const auth = await requireAdmin()
  if ('error' in auth) return { error: auth.error as string }
  const admin = createAdminClient()
  const { data, error } = await admin.from('academy_ai_feedback')
    .select('id, created_at, goal, platform, script, score, result, thumb, influencer_id, influencers(id, name, avatar, instagram_handle)')
    .order('created_at', { ascending: false }).limit(500)
  if (error) return { error: /academy_ai_feedback/.test(error.message) ? 'Tabelul asistentului nu există încă. Rulează SQL 83.' : error.message }
  const rows: AdminAssistantRow[] = (data || []).map((r: any) => {
    const inf = Array.isArray(r.influencers) ? r.influencers[0] : r.influencers
    return {
      id: r.id, created_at: r.created_at, goal: r.goal, platform: r.platform, script: r.script, score: r.score, result: r.result, thumb: r.thumb,
      influencer: { id: r.influencer_id, name: inf?.name || 'Creator', avatar: inf?.avatar || null, handle: inf?.instagram_handle || null },
    }
  })
  return { rows, monthStart: monthStartISO(), limit: ASSISTANT_MONTHLY_CREDITS }
}
