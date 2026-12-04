'use server'

// Campanii cu produs digital (delivery_method = 'digital'): brandul sau adminul trimite influencerului
// voucherul / codul direct în platformă. Coloanele vin din SQL 74.

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function setCollabVoucher(collabId: string, code: string) {
  try {
    const value = String(code || '').trim().slice(0, 500)
    if (!collabId) return { error: 'Lipsește colaborarea.' }
    const sb = await createClient()
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return { error: 'Sesiune expirată.' }

    const admin = createAdminClient()
    const { data: col } = await admin.from('collaborations')
      .select('id, status, influencer_id, voucher_code, campaigns(id, title, brand_id, delivery_method)')
      .eq('id', collabId).maybeSingle()
    if (!col) return { error: 'Colaborarea nu există sau rulează întâi SQL 74.' }
    const camp: any = (col as any).campaigns
    if (camp?.delivery_method !== 'digital') return { error: 'Campania nu e cu produs digital.' }

    const { data: brand } = await admin.from('brands').select('id').eq('user_id', user.id).maybeSingle()
    let allowed = !!brand && brand.id === camp.brand_id
    if (!allowed) {
      const { requireAdmin } = await import('@/lib/supabase/verify-admin')
      allowed = !('error' in (await requireAdmin()))
    }
    if (!allowed) return { error: 'Nu ai acces la această colaborare.' }
    if (!['ACTIVE', 'COMPLETED'].includes(String((col as any).status).toUpperCase())) return { error: 'Voucherul se trimite după ce creatorul e acceptat.' }

    const { error } = await admin.from('collaborations')
      .update({ voucher_code: value || null, voucher_sent_at: value ? new Date().toISOString() : null })
      .eq('id', collabId)
    if (error) return { error: /voucher/.test(error.message) ? 'Rulează întâi SQL 74 în Supabase.' : error.message }

    // anunțăm creatorul doar când voucherul e nou sau schimbat
    if (value && value !== (col as any).voucher_code) {
      try {
        const { data: inf } = await admin.from('influencers').select('user_id').eq('id', (col as any).influencer_id).maybeSingle()
        if (inf?.user_id) await admin.from('notifications').insert({
          user_id: inf.user_id, title: '🎟️ Ai primit voucherul',
          body: `Voucherul pentru „${camp.title || 'campanie'}” e în colaborarea ta, în AddFame.`,
          link: '/influencer/collaborations', read: false,
        })
      } catch { /* notificarea e opțională */ }
    }
    revalidatePath('/influencer/collaborations')
    return { success: true as const, code: value || null }
  } catch (e: any) {
    return { error: e?.message || 'Eroare.' }
  }
}
