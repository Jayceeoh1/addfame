// Întoarcerea de la TikTok: schimbăm codul pe token, legăm contul de creator și sincronizăm profilul + clipurile.
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { tiktokExchangeCode, saveTiktokTokens, syncTiktok } from '@/lib/tiktok'

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  const host = req.headers.get('host') || 'addfame.ro'
  const store = await cookies()
  const savedState = store.get('tt_oauth_state')?.value
  const redirectUri = store.get('tt_oauth_redirect')?.value
  const userId = store.get('tt_oauth_user')?.value
  const handoff = store.get('tt_oauth_handoff')?.value === '1'
  const back = (q: string) => handoff
    ? `https://${host}/instagram-conectat?${q.replace(/^tiktok=/, 'instagram=')}&kind=influencer&platform=tiktok`
    : `https://${host}/influencer/profile?${q}`
  for (const n of ['tt_oauth_state', 'tt_oauth_redirect', 'tt_oauth_user', 'tt_oauth_handoff']) store.delete({ name: n, path: '/', domain: '.addfame.ro' })

  if (sp.get('error')) return NextResponse.redirect(back(`tiktok=error&reason=${sp.get('error') === 'access_denied' ? 'denied' : 'tiktok'}`))
  const code = sp.get('code')
  if (!code) return NextResponse.redirect(back('tiktok=error&reason=no_code'))
  if (!savedState || sp.get('state') !== savedState || !redirectUri || !userId) return NextResponse.redirect(back('tiktok=error&reason=session'))

  try {
    const admin = createAdminClient()
    const { data: inf } = await admin.from('influencers').select('id').eq('user_id', userId).maybeSingle()
    if (!inf) return NextResponse.redirect(back('tiktok=error&reason=no_profile'))

    const tok = await tiktokExchangeCode(code, redirectUri)
    if (!tok.ok) {
      // același cod trimis de două ori (dublu-tap): dacă prima cerere a conectat deja contul, e succes
      const { data: row } = await admin.from('influencers').select('tiktok_connected').eq('id', inf.id).maybeSingle()
      if (row?.tiktok_connected) return NextResponse.redirect(back('tiktok=success'))
      console.error('[TT callback] token', tok.data)
      return NextResponse.redirect(back('tiktok=error&reason=token_exchange'))
    }
    const openId = String(tok.data.open_id || '')
    if (openId) {
      const { data: taken } = await admin.from('influencers').select('id').eq('tiktok_open_id', openId).neq('id', inf.id).limit(1)
      if (taken?.length) return NextResponse.redirect(back('tiktok=error&reason=already_linked'))
    }
    await saveTiktokTokens(admin, inf.id, tok.data)
    const sync = await syncTiktok(admin, inf.id, tok.data.access_token)
    if (!sync.ok) return NextResponse.redirect(back(`tiktok=error&reason=${sync.reason || 'api'}`))
    return NextResponse.redirect(back('tiktok=success'))
  } catch (e: any) {
    console.error('[TT callback]', e)
    return NextResponse.redirect(back('tiktok=error&reason=exception'))
  }
}
