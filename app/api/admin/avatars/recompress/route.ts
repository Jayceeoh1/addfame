// Admin → Optimizare poze: avatarele vechi (urcate la dimensiunea originală, ~1 MB în medie) sunt
// micșorate în browserul adminului și puse înapoi pe ACEEAȘI cale, ca linkurile din profiluri să rămână valabile.
// GET: lista avatarelor din bucket folosite în profiluri. POST: înlocuiește un avatar cu varianta micșorată.
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyAdminSession } from '@/lib/supabase/verify-admin'

const BUCKET = 'influencer-avatars'
const MARK = `/storage/v1/object/public/${BUCKET}/`

function pathOf(url: string): string | null {
  const i = url.indexOf(MARK)
  if (i < 0) return null
  try {
    const p = decodeURIComponent(url.slice(i + MARK.length).split(/[?#]/)[0])
    return /^[\w\-./]+$/.test(p) && !p.includes('..') ? p : null
  } catch { return null }
}

export async function GET() {
  if (!(await verifyAdminSession())) return NextResponse.json({ error: 'Doar adminul.' }, { status: 403 })
  const admin = createAdminClient()
  const out: { path: string; url: string }[] = []
  const seen = new Set<string>()
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from('influencers').select('avatar').ilike('avatar', `%${MARK}%`).range(from, from + 999)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    for (const r of data || []) {
      const url = String((r as any).avatar || '')
      const path = pathOf(url)
      if (path && !seen.has(path)) { seen.add(path); out.push({ path, url: admin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl }) }
    }
    if (!data || data.length < 1000) break
  }
  return NextResponse.json({ items: out })
}

export async function POST(req: NextRequest) {
  if (!(await verifyAdminSession())) return NextResponse.json({ error: 'Doar adminul.' }, { status: 403 })
  const form = await req.formData()
  const path = String(form.get('path') || '')
  const file = form.get('file') as File | null
  if (!file || !/^[\w\-./]+$/.test(path) || path.includes('..')) return NextResponse.json({ error: 'Cerere invalidă.' }, { status: 400 })
  if (file.type !== 'image/jpeg' || file.size <= 0 || file.size > 600 * 1024) return NextResponse.json({ error: 'Poza micșorată trebuie să fie JPG sub 600 KB.' }, { status: 400 })
  const admin = createAdminClient()
  const { error } = await admin.storage.from(BUCKET)
    .upload(path, Buffer.from(await file.arrayBuffer()), { contentType: 'image/jpeg', upsert: true })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
