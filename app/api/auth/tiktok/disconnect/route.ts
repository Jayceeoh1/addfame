import { NextResponse } from 'next/server'
import { getSessionUser, unauthorized } from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { wipeTiktok } from '@/lib/tiktok'

// Creatorul își deconectează TikTok-ul: revocăm tokenul și ștergem datele salvate.
export async function POST() {
  const user = await getSessionUser()
  if (!user) return unauthorized()
  const admin = createAdminClient()
  const { data: inf } = await admin.from('influencers').select('id').eq('user_id', user.id).maybeSingle()
  if (!inf) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await wipeTiktok(admin, inf.id)
  return NextResponse.json({ ok: true })
}
