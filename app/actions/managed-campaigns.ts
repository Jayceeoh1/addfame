'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/supabase/verify-admin'
import { chargeCampaignFee } from '@/lib/campaign-fee'
import { saveReviewRequired } from '@/lib/review-required'

export interface CreateManagedCampaignInput {
  objective: string
  platforms: string[]
  product_name: string
  product_description: string
  product_url?: string
  product_image_url?: string
  target_niches: string[]
  budget: number
  payment_negotiable?: boolean
  influencer_count: number
  deadline_days: number
  key_messages?: string
  content_instructions?: string
  forbidden_content?: string
  // verificarea materialului înainte de postare (SQL 73)
  review_required?: boolean
}

export async function createManagedCampaign(data: CreateManagedCampaignInput) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) throw new Error('Sesiune expirată.')

    const { data: brand } = await supabase
      .from('brands').select('id, name').eq('user_id', user.id).single()
    if (!brand) throw new Error('Profilul brandului nu a fost găsit.')

    if (!data.product_name?.trim()) throw new Error('Numele produsului este obligatoriu.')
    if (!data.product_description?.trim()) throw new Error('Descrierea produsului este obligatorie.')
    if (!data.payment_negotiable && (!data.budget || data.budget < 100)) throw new Error('Bugetul minim este 100 RON.')
    if (!data.objective) throw new Error('Selectează un obiectiv.')
    if (!data.platforms?.length) throw new Error('Selectează cel puțin o platformă.')

    const deadline = new Date(Date.now() + data.deadline_days * 24 * 60 * 60 * 1000)
      .toISOString().split('T')[0]

    const keyMessagesList = data.key_messages
      ? data.key_messages.split('\n').filter(Boolean)
      : []

    const { data: campaign, error } = await supabase.from('campaigns').insert({
      brand_id: brand.id,
      brand_name: brand.name,
      title: `[Managed] ${data.product_name}`,
      description: data.product_description,
      budget: data.budget,
      budget_per_influencer: data.payment_negotiable ? 0 : Math.round(data.budget / Math.max(1, data.influencer_count)),
      payment_mode: data.payment_negotiable ? 'NEGOTIABLE' : 'FIXED',
      max_influencers: data.influencer_count,
      current_influencers: 0,
      platforms: data.platforms,
      deliverables: `Conținut organic pe ${data.platforms.join(', ')}`,
      deadline,
      countries: ['Romania'],
      niches: data.target_niches,
      status: 'DRAFT', // se trimite spre aprobare mai jos, după plata taxei
      campaign_type: 'MANAGED',
      // Brief
      product_name: data.product_name,
      offer_image_url: data.product_image_url || null,
      product_url: data.product_url || null,
      product_description: data.product_description,
      key_messages: keyMessagesList,
      content_tone: [],
      forbidden_content: data.forbidden_content || null,
      // Extra metadata
      managed_objective: data.objective,
      managed_instructions: data.content_instructions || null,
      invited_influencers: [],
      accepted_influencers: [],
      declined_influencers: [],
    }).select().single()

    if (error) throw new Error(`Eroare la salvare: ${error.message}`)
    await saveReviewRequired(supabase, campaign.id, data.review_required)

    // ── Taxa per influencer (nr. influenceri × preț) ─────────────────────────
    // Fără sold suficient, campania rămâne salvată ca draft.
    const charge = await chargeCampaignFee(campaign.id, brand.id, data.influencer_count)
    if (!charge.ok) {
      revalidatePath('/brand/campaigns')
      return {
        success: false,
        error: charge.error,
        insufficientFunds: !!charge.insufficientFunds,
        savedAsDraft: true,
        campaignId: campaign.id,
        required: charge.required,
        available: charge.available,
      }
    }

    // Notifică admins via email
    try {
      const { sendEmail } = await import('@/lib/email')
      await sendEmail(
        process.env.FROM_EMAIL || 'noreply@addfame.ro',
        `🆕 Campanie Managed nouă: ${data.product_name} — ${data.payment_negotiable ? 'preț de discutat' : data.budget + ' RON'}`,
        `<p>Brand: <strong>${brand.name}</strong></p>
         <p>Produs: ${data.product_name}</p>
         <p>Buget: ${data.payment_negotiable ? 'de discutat cu influencerii' : data.budget + ' RON'} | Influenceri: ${data.influencer_count}</p>
         <p>Obiectiv: ${data.objective}</p>
         <p>Platforme: ${data.platforms.join(', ')}</p>
         <p><a href="https://addfame.ro/admin/campaigns">Vezi în admin →</a></p>`
      )
    } catch (e) { console.error('[Managed email failed]', e) }

    revalidatePath('/brand/campaigns')
    return { success: true, campaign }
  } catch (err: any) {
    return { success: false, error: err.message || 'Eroare necunoscută.' }
  }
}

// ── Admin: obține campaniile MANAGED ──────────────────────────────────────
export async function getManagedCampaigns() {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error, data: [] }
    const admin = createAdminClient()
    const { data, error } = await admin
      .from('campaigns')
      .select('*')
      .eq('campaign_type', 'MANAGED')
      .order('created_at', { ascending: false })
    if (error) throw error
    return { success: true, data: data || [] }
  } catch (err: any) {
    return { success: false, error: err.message, data: [] }
  }
}

// ── Admin: asignează influenceri la o campanie Managed ────────────────────
export async function assignInfluencersToManaged(
  campaignId: string,
  influencerIds: string[],
  influencersWithAmounts?: { id: string; amount: number }[]
) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    const admin = createAdminClient()

    // Verifică că campania există
    const { data: campaign } = await admin
      .from('campaigns').select('id, brand_id, title, brand_name, max_influencers, budget, campaign_type, fee_per_influencer')
      .eq('id', campaignId).single()
    if (!campaign) throw new Error('Campania nu există.')

    // Modelul nou (taxă per influencer plătită la publicare): fără rezervare/deducere
    // de bani la asignare — plata influencerilor se face separat de echipa AddFame
    const feeModel = campaign.fee_per_influencer !== null && campaign.fee_per_influencer !== undefined
    if (feeModel) influencersWithAmounts = undefined

    // Construiește map de sume per influencer
    const amountMap: Record<string, number> = {}
    if (influencersWithAmounts) {
      influencersWithAmounts.forEach(({ id, amount }) => { amountMap[id] = amount })
    }

    // Creează colaborări pentru fiecare influencer cu suma rezervată
    const collaborations = influencerIds.map(infId => ({
      campaign_id: campaignId,
      influencer_id: infId,
      brand_id: campaign.brand_id,
      status: 'INVITED',
      payment_amount: amountMap[infId] || 0,
      reserved_amount: amountMap[infId] || 0,
    }))

    const { error: collabError } = await admin
      .from('collaborations')
      .upsert(collaborations, { onConflict: 'campaign_id,influencer_id' })
    if (collabError) throw new Error(collabError.message)

    // Activează campania și actualizează budget_per_influencer cu suma reală per influencer
    const actualPerInfluencer = influencersWithAmounts && influencersWithAmounts.length > 0
      ? Math.round(influencersWithAmounts.reduce((sum, { amount }) => sum + amount, 0) / influencersWithAmounts.length)
      : null

    await admin.from('campaigns')
      .update({
        status: 'ACTIVE',
        invited_influencers: influencerIds,
        ...(actualPerInfluencer ? { budget_per_influencer: actualPerInfluencer } : {}),
      })
      .eq('id', campaignId)

    // Rezervă creditele brandului (escrow)
    if (campaign.brand_id && influencersWithAmounts && influencersWithAmounts.length > 0) {
      const totalReserved = influencersWithAmounts.reduce((sum, { amount }) => sum + amount, 0)
      const commission = Math.round((campaign.budget || 0) * 0.25)
      const totalToDeduct = totalReserved + commission

      const { data: brand } = await admin.from('brands')
        .select('credits_balance').eq('id', campaign.brand_id).single()

      if (brand && brand.credits_balance >= totalToDeduct) {
        await admin.from('brands')
          .update({ credits_balance: brand.credits_balance - totalToDeduct })
          .eq('id', campaign.brand_id)

        // Log tranzacție
        await admin.from('brand_transactions').insert({
          brand_id: campaign.brand_id,
          type: 'SPEND',
          amount: -totalToDeduct,
          description: `Campanie Managed: ${campaign.title} — ${influencerIds.length} influenceri (${totalReserved} RON distribuit + ${commission} RON comision AddFame)`,
          status: 'completed',
        })
      }
    }

    // Notifică influencerii
    try {
      const { emailInfluencerInvited } = await import('@/lib/email')
      for (const infId of influencerIds) {
        const { data: inf } = await admin
          .from('influencers').select('user_id, name').eq('id', infId).single()
        if (!inf) continue
        const { data: authUser } = await admin.auth.admin.getUserById(inf.user_id)
        const email = authUser?.user?.email
        if (email) {
          await emailInfluencerInvited(email, inf.name, campaign.brand_name, campaign.title)
        }
      }
    } catch (e) { console.error('[Invite emails failed]', e) }

    revalidatePath('/admin/campaigns')
    return { success: true, count: influencerIds.length }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

// ── Admin: invită influenceri la campanie BARTER ──────────────────────────────
export async function inviteInfluencersToBarter(
  campaignId: string,
  influencerIds: string[]
) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    const admin = createAdminClient()

    const { data: campaign } = await admin
      .from('campaigns').select('id, brand_id, title, brand_name, campaign_type')
      .eq('id', campaignId).eq('campaign_type', 'BARTER').single()
    if (!campaign) throw new Error('Campania barter nu există.')

    // Verifică care influenceri NU au deja o colaborare activă
    const { data: existing } = await admin
      .from('collaborations')
      .select('influencer_id, status')
      .eq('campaign_id', campaignId)
      .in('influencer_id', influencerIds)

    const existingMap = new Map((existing || []).map((e: any) => [e.influencer_id, e.status]))

    // Includem DOAR influencerii care nu au deja o colaborare
    // (nu suprascriEM pe cei deja PENDING/ACTIVE/COMPLETED)
    const toInsert = influencerIds
      .filter(id => !existingMap.has(id))
      .map(infId => ({
        campaign_id: campaignId,
        influencer_id: infId,
        brand_id: campaign.brand_id,
        status: 'INVITED',
        message: 'Ai fost invitat să colaborezi la această campanie.',
        admin_invited: true,
      }))

    if (toInsert.length > 0) {
      const { error: collabError } = await admin
        .from('collaborations')
        .insert(toInsert)
      if (collabError) throw new Error(collabError.message)
    }

    const actualInvited = toInsert.length
    const skipped = influencerIds.length - actualInvited

    // Activează campania dacă e în pending review
    await admin.from('campaigns')
      .update({ status: 'ACTIVE' })
      .eq('id', campaignId)
      .eq('status', 'PENDING_REVIEW')
    try { const { challengeOnCampaignActive } = await import('@/lib/challenge-server'); await challengeOnCampaignActive(campaignId) } catch { }

    // Trimite emailuri DOAR celor nou invitați (nu celor care erau deja în campanie)
    try {
      const { emailInfluencerInvited } = await import('@/lib/email')
      for (const infId of toInsert.map((c: any) => c.influencer_id)) {
        const { data: inf } = await admin
          .from('influencers').select('user_id, name, email').eq('id', infId).single()
        if (!inf) continue
        const email = inf.email || (await admin.auth.admin.getUserById(inf.user_id))?.data?.user?.email
        if (email) {
          await emailInfluencerInvited(email, inf.name, campaign.brand_name, campaign.title)
        }
      }
    } catch (e) { console.error('[Barter invite emails failed]', e) }

    revalidatePath('/admin/campaigns')
    return { success: true, count: actualInvited, skipped }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

export async function inviteInfluencersToOpenCall(
  campaignId: string,
  influencerIds: string[]
) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    const admin = createAdminClient()

    const { data: campaign } = await admin
      .from('campaigns').select('id, brand_id, title, brand_name, campaign_type')
      .eq('id', campaignId).single()
    if (!campaign) throw new Error('Campania nu există.')

    // Activează campania dacă e în pending review
    await admin.from('campaigns')
      .update({ status: 'ACTIVE' })
      .eq('id', campaignId)
      .eq('status', 'PENDING_REVIEW')
    try { const { challengeOnCampaignActive } = await import('@/lib/challenge-server'); await challengeOnCampaignActive(campaignId) } catch { }

    // Trimite notificări influencerilor
    const notifLink = `/influencer/castinguri/${campaignId}`
    const notifications = []

    for (const infId of influencerIds) {
      const { data: inf } = await admin
        .from('influencers').select('user_id, name, email').eq('id', infId).single()
      if (!inf) continue

      notifications.push({
        user_id: inf.user_id,
        title: `🎪 Eveniment nou de la ${campaign.brand_name}!`,
        body: `"${campaign.title}" — înscrie-te acum!`,
        link: notifLink,
        read: false,
      })

      // Email
      try {
        const email = inf.email || (await admin.auth.admin.getUserById(inf.user_id))?.data?.user?.email
        if (email) {
          const { sendEmail } = await import('@/lib/email')
          const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://addfame.ro'
          await sendEmail(email, `🎪 Eveniment nou — ${campaign.title}`, `
            <div style='font-family:Arial,sans-serif;max-width:560px;margin:0 auto'>
              <h2>Salut ${inf.name || 'Influencer'} 👋</h2>
              <p><strong>${campaign.brand_name}</strong> te invită la evenimentul:</p>
              <h3 style='color:#f97316'>${campaign.title}</h3>
              <p>Intră pe platformă și înscrie-te acum!</p>
              <a href='${APP_URL}${notifLink}' style='display:inline-block;background:linear-gradient(135deg,#f97316,#ec4899);color:white;font-weight:900;text-decoration:none;padding:14px 32px;border-radius:50px;margin-top:12px'>
                🎤 Vezi evenimentul
              </a>
            </div>
          `)
        }
      } catch (e) { console.error('[OpenCall email failed]', e) }
    }

    if (notifications.length > 0) {
      await admin.from('notifications').insert(notifications)
    }

    return { success: true, count: influencerIds.length }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
}
