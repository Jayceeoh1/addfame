import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyAdminSession } from '@/lib/supabase/verify-admin'
import { FEATURED_KEY, postCode } from '@/lib/featured-clips'

// Admin → Setări: poza (screenshot) pentru o postare aleasă care nu vine dintr-o colaborare AddFame.
// Se salvează în storage (campaign-images/featured/…) și în platform_settings.brand_featured_clips.thumbs[cod].
const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

export async function POST(req: NextRequest) {
  try {
    if (!(await verifyAdminSession())) return NextResponse.json({ error: 'Doar adminul poate încărca.' }, { status: 403 })
    const form = await req.formData()
    const file = form.get('file') as File | null
    const code = postCode(String(form.get('url') || ''))
    if (!file || !code) return NextResponse.json({ error: 'Lipsește poza sau linkul.' }, { status: 400 })
    const ext = TYPES[file.type]
    if (!ext) return NextResponse.json({ error: 'Poza trebuie să fie JPG, PNG sau WEBP.' }, { status: 400 })
    if (file.size > 5 * 1024 * 1024) return NextResponse.json({ error: 'Poza trebuie să fie sub 5 MB.' }, { status: 400 })

    const admin = createAdminClient()
    const path = `featured/${code}-${Date.now()}.${ext}`
    const { error: upErr } = await admin.storage.from('campaign-images')
      .upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: true })
    if (upErr) return NextResponse.json({ error: upErr.message }, { status: 500 })
    const url = admin.storage.from('campaign-images').getPublicUrl(path).data.publicUrl

    const { data: s } = await admin.from('platform_settings').select('value').eq('key', FEATURED_KEY).maybeSingle()
    const value: any = { ...((s?.value as any) || {}) }
    value.thumbs = { ...(value.thumbs || {}), [code]: url }
    if (!Array.isArray(value.urls)) value.urls = []
    const { error } = await admin.from('platform_settings')
      .upsert({ key: FEATURED_KEY, value, updated_at: new Date().toISOString() }, { onConflict: 'key' })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true, url })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Eroare server' }, { status: 500 })
  }
}
