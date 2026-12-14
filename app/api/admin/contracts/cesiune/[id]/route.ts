import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'

const adminClient = () => createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(),
  process.env.SUPABASE_SERVICE_ROLE_KEY!.trim(),
  { auth: { autoRefreshToken: false, persistSession: false } }
)

async function getAdminUser() {
  const cookieStore = await cookies()
  const sb = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
  )
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return null
  const { data: adminRow } = await adminClient().from('admins').select('id').eq('user_id', user.id).single()
  return adminRow ? user : null
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAdminUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const { id } = await params
    const body = await req.json()
    const update: Record<string, any> = {}
    if (typeof body.status === 'string') update.status = body.status
    // Produsul (remunerația) și lunile de Ads se pot schimba doar până la semnare
    const terms: Record<string, any> = {}
    if ('product_name' in body) terms.product_name = String(body.product_name || '').trim() || null
    if ('product_value_lei' in body) terms.product_value_lei = Number(body.product_value_lei) > 0 ? Number(body.product_value_lei) : null
    if ('ads_months' in body) {
      const m = Math.round(Number(body.ads_months))
      if (!(m >= 1 && m <= 60)) return NextResponse.json({ error: 'Luni Ads invalide' }, { status: 400 })
      terms.ads_months = m
    }
    if (Object.keys(terms).length) {
      const { data: cur } = await adminClient().from('cesiune_contracts').select('status').eq('id', id).single()
      if (cur?.status === 'signed') return NextResponse.json({ error: 'Contractul e deja semnat — nu se mai poate modifica.' }, { status: 400 })
      Object.assign(update, terms)
    }
    if (!Object.keys(update).length) return NextResponse.json({ error: 'Nimic de modificat' }, { status: 400 })
    const { error } = await adminClient().from('cesiune_contracts').update({ ...update, updated_at: new Date().toISOString() }).eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }) }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAdminUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const { id } = await params
    const { error } = await adminClient().from('cesiune_contracts').update({ status: 'archived', updated_at: new Date().toISOString() }).eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }) }
}
