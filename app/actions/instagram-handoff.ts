'use server'
import { createClient } from '@/lib/supabase/server'
import { signIgHandoff } from '@/lib/ig-handoff'

/** Biletul pentru a porni conectarea Instagram în Safari (din aplicația de iPhone). */
export async function createInstagramHandoff(kind: 'influencer' | 'brand' = 'influencer') {
  const sb = await createClient()
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return { error: 'Nu ești autentificat.' }
  return { token: signIgHandoff(user.id, kind === 'brand' ? 'brand' : 'influencer') }
}
