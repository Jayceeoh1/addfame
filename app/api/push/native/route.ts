import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getSessionUser, unauthorized } from '@/lib/api-auth'
import { cleanApnsToken } from '@/lib/apns'
import { limitRequest, LIMITS } from '@/lib/rate-limit'
import { logDbError } from '@/lib/log-error'

// Salvează tokenul de notificări al aplicației de iPhone pentru utilizatorul logat.
// Același telefon (token) trece la contul nou dacă cineva se loghează cu alt cont.
export async function POST(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return unauthorized()
  { const limited = await limitRequest(req, 'push-native', LIMITS.api, user.id); if (limited) return limited }

  const body = await req.json().catch(() => null)
  const token = cleanApnsToken(body?.token)
  if (!token || body?.platform !== 'ios') return NextResponse.json({ error: 'Token invalid' }, { status: 400 })

  const admin = createAdminClient()
  const { error } = await admin.from('native_push_tokens').upsert({
    user_id: user.id, platform: 'ios', token, failure_count: 0, updated_at: new Date().toISOString(),
  }, { onConflict: 'token' })
  if (error) {
    await logDbError('push native subscribe', error, { userId: user.id })
    return NextResponse.json({ error: 'Nu am putut activa notificările.' }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}

// La delogare: telefonul nu mai primește notificările contului.
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return unauthorized()
  const body = await req.json().catch(() => null)
  const token = cleanApnsToken(body?.token)
  if (!token) return NextResponse.json({ error: 'Token invalid' }, { status: 400 })
  const admin = createAdminClient()
  await admin.from('native_push_tokens').delete().eq('token', token).eq('user_id', user.id)
  return NextResponse.json({ ok: true })
}
