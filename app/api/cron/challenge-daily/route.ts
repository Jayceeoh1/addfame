// Concursuri: notificarea de dimineață (o dată pe zi, ~09:30 ora României).
//  - în prima zi: anunț pentru toți creatorii aprobați („Christmas Race a început!”);
//  - în restul zilelor: „Cadoul de azi te așteaptă” doar pentru participanții care n-au intrat încă azi;
//  - în ultima zi: „Ultima zi!” pentru participanți.
// O singură dată pe zi per creator (challenge_notices). Notificările pleacă și ca push (trigger-ul existent).
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { liveChallenge } from '@/lib/challenge-server'
import { roToday, themeOf } from '@/lib/challenge'

export const maxDuration = 60

function authorized(req: NextRequest) {
  const s = process.env.CRON_SECRET
  if (!s) return false
  return req.headers.get('x-cron-secret') === s || req.headers.get('authorization') === `Bearer ${s}`
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const admin = createAdminClient()
  const today = roToday()
  const ch = await liveChallenge(admin, today)
  if (!ch) return NextResponse.json({ ok: true, skipped: 'no_live_challenge' })
  const t = themeOf(ch.theme)
  const first = today === ch.starts_on
  const last = today === ch.ends_on

  // cine primește
  let ids: string[] = []
  if (first) {
    for (let from = 0; from < 20000; from += 1000) {
      const { data } = await admin.from('influencers').select('id').eq('approval_status', 'approved').range(from, from + 999)
      ids.push(...(data || []).map((r: any) => r.id))
      if (!data || data.length < 1000) break
    }
  } else {
    const seen = new Set<string>(), todayIds = new Set<string>()
    for (let from = 0; from < 200000; from += 1000) {
      const { data } = await admin.from('challenge_points').select('influencer_id, day').eq('challenge_id', ch.id).eq('mission', 'daily_open').range(from, from + 999)
      for (const r of data || []) { seen.add(r.influencer_id); if (String(r.day) === today) todayIds.add(r.influencer_id) }
      if (!data || data.length < 1000) break
    }
    ids = [...seen].filter(id => !todayIds.has(id))
  }
  if (!ids.length) return NextResponse.json({ ok: true, sent: 0 })

  const title = first ? `${t.emoji} ${ch.name} a început!` : last ? `⏰ Ultima zi de ${ch.name}!` : '🎁 Cadoul de azi te așteaptă!'
  const body = first
    ? (ch.intro || 'Intră zilnic, adună puncte și urcă în clasament. Primii din top câștigă premii!')
    : last ? 'Azi se închide clasamentul. Deschide cadoul, răspunde la întrebare și prinde-l pe ' + t.runner.name + '!'
      : `Deschide cadoul zilei, răspunde la întrebare și caută ${t.hidden.name} ascuns. Fiecare punct contează în ${ch.name}!`

  let sent = 0
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200)
    // o dată pe zi per creator
    const { data: claimed } = await admin.from('challenge_notices')
      .upsert(chunk.map(id => ({ challenge_id: ch.id, influencer_id: id, kind: 'daily', day: today })), { onConflict: 'challenge_id,influencer_id,kind,day', ignoreDuplicates: true })
      .select('influencer_id')
    const ok = (claimed || []).map((r: any) => r.influencer_id)
    if (!ok.length) continue
    const { data: users } = await admin.from('influencers').select('user_id').in('id', ok)
    const rows = (users || []).filter((u: any) => u.user_id).map((u: any) => ({ user_id: u.user_id, title, body, link: '/influencer/concurs', read: false }))
    if (rows.length) {
      const { error } = await admin.from('notifications').insert(rows)
      if (!error) sent += rows.length
    }
  }
  return NextResponse.json({ ok: true, sent, first, last })
}
