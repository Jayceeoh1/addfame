// Pornește conectarea TikTok (Login Kit for Web). Din aplicația de iPhone fluxul pornește în Safari,
// cu biletul semnat din lib/ig-handoff (același mecanism ca la Instagram).
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { verifyIgHandoff } from '@/lib/ig-handoff'
import { TIKTOK_SCOPES } from '@/lib/tiktok'

export async function GET(req: NextRequest) {
  const cookieStore = await cookies()
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} },
  })
  const { data: { user: sessionUser } } = await supabase.auth.getUser()
  const handoff = sessionUser ? null : verifyIgHandoff(req.nextUrl.searchParams.get('handoff'))
  const userId = sessionUser?.id ?? handoff?.userId
  if (!userId) return NextResponse.redirect(new URL('/auth/login?redirect=/influencer/profile', req.url))
  if (!process.env.TIKTOK_CLIENT_KEY) return NextResponse.redirect(new URL('/influencer/profile?tiktok=error&reason=config', req.url))

  const host = req.headers.get('host') || 'addfame.ro'
  const redirectUri = `https://${host}/api/auth/tiktok/callback`
  const state = crypto.randomUUID()
  const opts = { httpOnly: true, secure: true, sameSite: 'lax' as const, maxAge: 10 * 60, path: '/', domain: '.addfame.ro' }
  cookieStore.set('tt_oauth_state', state, opts)
  cookieStore.set('tt_oauth_redirect', redirectUri, opts)
  cookieStore.set('tt_oauth_user', userId, opts)
  if (handoff) cookieStore.set('tt_oauth_handoff', '1', opts)
  else cookieStore.delete({ name: 'tt_oauth_handoff', path: '/', domain: '.addfame.ro' })

  const url = new URL('https://www.tiktok.com/v2/auth/authorize/')
  url.searchParams.set('client_key', process.env.TIKTOK_CLIENT_KEY)
  url.searchParams.set('scope', TIKTOK_SCOPES)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('state', state)
  return NextResponse.redirect(url.toString())
}
