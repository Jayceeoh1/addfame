import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * Ștergerea contului de brand (cerută de Apple și GDPR).
 *
 * NU ștergem rândul din `brands`: campaigns, collaborations și
 * brand_transactions au ON DELETE CASCADE pe brand, iar contracts are
 * NO ACTION. O ștergere fizică ar șterge istoricul și plățile
 * influencerilor și evidențele financiare (10 ani, obligație legală).
 *
 * În schimb: anonimizăm datele personale, păstrăm datele firmei pentru
 * facturi și contracte, ștergem contul de logare. Necesită SQL 79
 * (brands.user_id ON DELETE SET NULL + deleted_at), altfel ștergerea
 * contului de logare ar declanșa cascada pe brand.
 */

const ACTIVE_CAMPAIGN_STATUSES = ['ACTIVE', 'LIVE', 'PAUSED', 'PENDING_REVIEW']

export async function DELETE() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Neautentificat' }, { status: 401 })

    const admin = createAdminClient()

    const { data: brand, error: brandErr } = await admin
      .from('brands')
      .select('id, credits_balance, reserved_credits, credits_reserved')
      .eq('user_id', user.id)
      .maybeSingle()
    if (brandErr) throw brandErr

    if (brand) {
      const balance = Number(brand.credits_balance || 0)
      const reserved = Number(brand.reserved_credits || 0) + Number(brand.credits_reserved || 0)
      if (balance > 0 || reserved > 0) {
        return NextResponse.json({
          error: 'Ai încă credite în portofel. Scrie-ne la contact@addfame.ro ca să le returnăm înainte de ștergerea contului.',
          code: 'credits_left',
        }, { status: 409 })
      }

      const { count: active } = await admin
        .from('campaigns')
        .select('id', { count: 'exact', head: true })
        .eq('brand_id', brand.id)
        .in('status', ACTIVE_CAMPAIGN_STATUSES)
      if ((active || 0) > 0) {
        return NextResponse.json({
          error: 'Ai campanii active. Finalizează-le sau scrie-ne la contact@addfame.ro înainte de ștergerea contului.',
          code: 'active_campaigns',
        }, { status: 409 })
      }

      // Date personale și de cont care nu sunt necesare legal.
      await admin.from('brand_instagram_private').delete().eq('brand_id', brand.id)
      await admin.from('payment_methods').delete().eq('brand_id', brand.id)
      await admin.from('saved_influencers').delete().eq('brand_id', brand.id)

      // Anonimizare. Rămân: name, company_legal_name, cui, tax_id,
      // billing_* și company_address, pentru facturile și contractele emise.
      const { error: updErr } = await admin.from('brands').update({
        email: null,
        phone: null,
        logo: null,
        website: null,
        description: null,
        tagline: null,
        contact_info: null,
        social_media: null,
        settings: null,
        legal_representative: null,
        verification_linkedin: null,
        verification_document_url: null,
        verification_notes: null,
        stripe_customer_id: null,
        instagram_connected: false,
        instagram_handle: null,
        instagram_user_id: null,
        ig_bio: null,
        ig_avatar: null,
        unlocked_creators: [],
        saved_creators: [],
        show_in_showcase: false,
        influencers_access: false,
        deleted_at: new Date().toISOString(),
      }).eq('id', brand.id)
      if (updErr) throw updErr
    }

    await admin.from('notifications').delete().eq('user_id', user.id)

    // Cu SQL 79, brands.user_id devine NULL; fără el, cascada ar șterge brandul.
    const { error: authError } = await admin.auth.admin.deleteUser(user.id)
    if (authError) throw authError

    return NextResponse.json({ ok: true })
  } catch (e: any) {
    console.error('[Brand delete account]', e)
    return NextResponse.json({ error: e?.message || 'Eroare la ștergere' }, { status: 500 })
  }
}
