import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminSession } from '@/lib/supabase/verify-admin'
import { createAdminClient } from '@/lib/supabase/admin'

// POST (multipart, câmpul „file”) → încarcă o imagine pentru o lecție din Academie și întoarce linkul public.
const ACADEMY_BUCKET = 'academie'
const MAX_BYTES = 8 * 1024 * 1024
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

export async function POST(req: NextRequest) {
  if (!(await verifyAdminSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const form = await req.formData().catch(() => null)
  const file = form?.get('file')
  if (!(file instanceof File)) return NextResponse.json({ error: 'Alege o imagine.' }, { status: 400 })
  const ext = EXT[file.type]
  if (!ext) return NextResponse.json({ error: 'Doar imagini JPG, PNG sau WebP.' }, { status: 400 })
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'Imaginea are peste 8 MB.' }, { status: 400 })

  const admin = createAdminClient()
  const path = `lectii/${new Date().toISOString().slice(0, 10)}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await admin.storage.from(ACADEMY_BUCKET).upload(path, file, { contentType: file.type, upsert: false })
  if (error) {
    const hint = /bucket/i.test(error.message) ? ' (rulează SQL 68, care creează spațiul pentru imagini)' : ''
    return NextResponse.json({ error: 'Nu am putut încărca imaginea: ' + error.message + hint }, { status: 500 })
  }
  const { data } = admin.storage.from(ACADEMY_BUCKET).getPublicUrl(path)
  return NextResponse.json({ url: data.publicUrl })
}
