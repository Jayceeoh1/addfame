'use server'
import { campaignName } from '@/lib/campaign-name'

import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin, requireSuperAdmin } from '@/lib/supabase/verify-admin'
import { refundRejectedCampaign, refundUnusedSlots } from '@/lib/campaign-fee'
import { revalidatePath } from 'next/cache'
import { emailInfluencerApproved, emailInfluencerRejected, emailBrandVerified, emailBrandVerificationRejected, emailTopupConfirmed, emailWithdrawalApproved, emailWithdrawalRejected } from '@/lib/email'
import { checkSmartBill } from '@/lib/smartbill'
import { finalizeTopup, issueTopupInvoice, isRealInvoiceNumber } from '@/lib/topup'
import { parseSmartBillNumber } from '@/lib/smartbill'
import { after } from 'next/server'
import { awardScore } from '@/lib/score-log'

// Helper: Generate URL-friendly slug
function generateSlugFromName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-+/g, '-')
}

// Validation helper for slug
function validateSlug(slug: string): { valid: boolean; error?: string } {
  if (!slug || slug.trim().length === 0) {
    return { valid: false, error: 'Slug is required and cannot be empty' }
  }
  if (slug.length < 3) {
    return { valid: false, error: 'Slug must be at least 3 characters long' }
  }
  if (!/^[a-z0-9-]+$/.test(slug)) {
    return { valid: false, error: 'Slug must contain only lowercase letters, numbers, and hyphens' }
  }
  return { valid: true }
}

// Create new influencer profile
export async function createInfluencer(data: {
  name: string
  email: string
  slug?: string
  bio?: string
  phone?: string
  country?: string
  niches?: string[]
  platforms?: Record<string, string>
  price_from?: number
  price_to?: number
}) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    // Validate required fields
    if (!data.name?.trim()) {
      return { error: 'Name is required' }
    }
    if (!data.email?.trim()) {
      return { error: 'Email is required' }
    }

    // Handle slug - auto-generate from name if not provided or invalid
    let finalSlug = data.slug?.trim().toLowerCase() || ''

    if (!finalSlug) {
      console.log('[v0] Slug not provided, generating from name:', data.name)
      finalSlug = generateSlugFromName(data.name)
    }

    // Validate slug (final check)
    const slugValidation = validateSlug(finalSlug)
    if (!slugValidation.valid) {
      console.error('[v0] Slug validation failed:', slugValidation.error)
      return { error: `Invalid slug: ${slugValidation.error}. Please provide a valid slug.` }
    }

    console.log('[v0] Using slug:', finalSlug)

    const adminClient = createAdminClient()

    // Check if slug already exists
    const { data: existingInfluencer, error: slugCheckError } = await adminClient
      .from('influencers')
      .select('id')
      .eq('slug', finalSlug)
      .single()

    if (existingInfluencer) {
      console.log('[v0] Slug already exists:', finalSlug)
      return { error: `Slug "${finalSlug}" is already taken. Please choose a different one.` }
    }

    // Check if email already exists
    const { data: existingEmail } = await adminClient
      .from('influencers')
      .select('id')
      .eq('email', data.email.trim().toLowerCase())
      .single()

    if (existingEmail) {
      return { error: 'Email already exists' }
    }

    // Ensure slug is not null before inserting
    if (!finalSlug || finalSlug.length === 0) {
      console.error('[v0] CRITICAL: Slug is empty before insert')
      return { error: 'Critical error: Slug validation failed. Please contact support.' }
    }

    // Create influencer record with non-null slug
    const { data: newInfluencer, error: createError } = await adminClient
      .from('influencers')
      .insert({
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        slug: finalSlug, // Guaranteed non-null at this point
        bio: data.bio?.trim() || null,
        phone: data.phone?.trim() || null,
        country: data.country?.trim() || null,
        niches: data.niches || [],
        platforms: data.platforms || null,
        price_from: data.price_from || null,
        price_to: data.price_to || null,
        approval_status: 'approved',
        approved_at: new Date().toISOString(),
        approved_by: null,
      })
      .select()
      .single()

    if (createError) {
      console.error('[v0] Database error creating influencer:', createError)
      return { error: `Failed to create influencer: ${createError.message}` }
    }

    console.log('[v0] Influencer created successfully:', newInfluencer.id)
    revalidatePath('/admin/influencers')
    return { success: true, data: newInfluencer }
  } catch (err: any) {
    console.error('[v0] Error in createInfluencer:', err)
    return { error: err.message || 'Failed to create influencer' }
  }
}

// Update influencer profile
export async function updateInfluencer(
  id: string,
  data: {
    name?: string
    email?: string
    slug?: string
    bio?: string
    phone?: string
    country?: string
    niches?: string[]
    platforms?: Record<string, string>
    price_from?: number
    price_to?: number
  }
) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth

    const adminClient = createAdminClient()

    // If slug is being updated, validate it
    if (data.slug) {
      const slugValidation = validateSlug(data.slug)
      if (!slugValidation.valid) {
        return { error: slugValidation.error }
      }

      // Check if new slug is already taken by another influencer
      const { data: existingSlug } = await adminClient
        .from('influencers')
        .select('id')
        .eq('slug', data.slug.toLowerCase())
        .neq('id', id)
        .single()

      if (existingSlug) {
        return { error: `Slug "${data.slug}" is already taken` }
      }
    }

    // If name is being updated but slug is not, auto-generate slug from new name
    if (data.name && !data.slug) {
      const generatedSlug = generateSlugFromName(data.name)
      const slugValidation = validateSlug(generatedSlug)
      if (slugValidation.valid) {
        // Check if auto-generated slug is available
        const { data: existingAutoSlug } = await adminClient
          .from('influencers')
          .select('id')
          .eq('slug', generatedSlug)
          .neq('id', id)
          .single()

        if (!existingAutoSlug) {
          console.log('[v0] Auto-generating slug from updated name:', generatedSlug)
          data.slug = generatedSlug
        }
      }
    }

    const updateData: any = {}
    if (data.name !== undefined) updateData.name = data.name.trim()
    if (data.email !== undefined) updateData.email = data.email.trim().toLowerCase()
    if (data.slug !== undefined) updateData.slug = data.slug.trim().toLowerCase()
    if (data.bio !== undefined) updateData.bio = data.bio?.trim() || null
    if (data.phone !== undefined) updateData.phone = data.phone?.trim() || null
    if (data.country !== undefined) updateData.country = data.country?.trim() || null
    if (data.niches !== undefined) updateData.niches = data.niches
    if (data.platforms !== undefined) updateData.platforms = data.platforms
    if (data.price_from !== undefined) updateData.price_from = data.price_from
    if (data.price_to !== undefined) updateData.price_to = data.price_to
    updateData.updated_at = new Date().toISOString()

    const { data: updatedInfluencer, error: updateError } = await adminClient
      .from('influencers')
      .update(updateData)
      .eq('id', id)
      .select()
      .single()

    if (updateError) {
      console.error('[v0] Database error updating influencer:', updateError)
      return { error: `Failed to update influencer: ${updateError.message}` }
    }

    console.log('[v0] Influencer updated successfully:', id)
    revalidatePath('/admin/influencers')
    revalidatePath(`/admin/influencers/${id}`)
    return { success: true, data: updatedInfluencer }
  } catch (err: any) {
    console.error('[v0] Error in updateInfluencer:', err)
    return { error: err.message || 'Failed to update influencer' }
  }
}

// Delete influencer
export async function deleteInfluencer(id: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const adminClient = createAdminClient()

    const { error: deleteError } = await adminClient
      .from('influencers')
      .delete()
      .eq('id', id)

    if (deleteError) {
      return { error: `Failed to delete influencer: ${deleteError.message}` }
    }

    revalidatePath('/admin/influencers')
    return { success: true }
  } catch (err: any) {
    return { error: err.message || 'Failed to delete influencer' }
  }
}

// Get all influencers
export async function getAllInfluencers(options?: { search?: string; limit?: number; offset?: number; scoreLevel?: 'starter' | 'rising' | 'pro' | 'elite' | 'all' }) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const adminClient = createAdminClient()
    let query = adminClient.from('influencers').select(
      'id, name, email, avatar, bio, niches, platforms, country, market, city, approval_status, rejection_reason, created_at, is_verified, badge_expires_at, wallet_balance, total_earned, avg_rating, review_count, instagram_followers, ig_followers, tt_followers, verification_status, identity_verified, strikes, blacklisted, blacklisted_reason, user_id, slug, creator_score',
      { count: 'exact' }
    )

    if (options?.search) {
      query = query.or(
        `name.ilike.%${options.search}%,email.ilike.%${options.search}%,slug.ilike.%${options.search}%`
      )
    }

    // Filter după nivel Creator Score
    if (options?.scoreLevel && options.scoreLevel !== 'all') {
      const ranges: Record<string, [number, number]> = {
        starter: [0, 299],
        rising:  [300, 899],
        pro:     [900, 2499],
        elite:   [2500, 999999],
      }
      const [min, max] = ranges[options.scoreLevel] || [0, 999999]
      query = query.gte('creator_score', min).lte('creator_score', max)
    }

    const { data, count, error } = await query
      .order('creator_score', { ascending: false })
      // ordine unică: mulți au același scor (ex. 375) → fără id, paginile se suprapun (dubluri) și unii lipsesc
      .order('id', { ascending: true })
      .range(options?.offset || 0, (options?.offset || 0) + (options?.limit || 50) - 1)

    if (error) {
      return { error: `Failed to fetch influencers: ${error.message}` }
    }

    return { success: true, data, total: count }
  } catch (err: any) {
    return { error: err.message || 'Failed to fetch influencers' }
  }
}

// Get single influencer
export async function getInfluencer(id: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const adminClient = createAdminClient()

    const { data, error } = await adminClient
      .from('influencers')
      .select('*')
      .eq('id', id)
      .single()

    if (error) {
      return { error: `Influencer not found: ${error.message}` }
    }

    return { success: true, data }
  } catch (err: any) {
    return { error: err.message || 'Failed to fetch influencer' }
  }
}

// ─── BRANDS ───────────────────────────────────────────────────────────────────

export async function getAllBrands() {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const { data, count, error } = await sb
      .from('brands')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
    if (error) return { error: error.message }
    return { success: true, data, total: count }
  } catch (e: any) { return { error: e.message } }
}

export async function adminAdjustCredits(
  brandId: string,
  amount: number,
  type: 'add' | 'subtract',
  reason: string
) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()

    const { data: brand } = await sb.from('brands')
      .select('credits_balance, user_id').eq('id', brandId).single()
    if (!brand) return { error: 'Brand negăsit.' }

    const currentBalance = brand.credits_balance || 0
    const newBalance = type === 'add'
      ? currentBalance + amount
      : Math.max(0, currentBalance - amount)

    await sb.from('brands').update({ credits_balance: newBalance }).eq('id', brandId)

    await sb.from('brand_transactions').insert({
      brand_id: brandId,
      type: type === 'add' ? 'TOPUP' : 'SPEND',
      amount: type === 'add' ? amount : -amount,
      description: `Ajustare manuală admin: ${reason}`,
      status: 'completed',
    })

    // Notifică brandul
    if (brand.user_id) {
      await sb.from('notifications').insert({
        user_id: brand.user_id,
        title: type === 'add' ? '💰 Credite adăugate' : '💸 Credite ajustate',
        body: `${amount.toLocaleString('ro-RO')} RON ${type === 'add' ? 'au fost adăugate în' : 'au fost scăzute din'} wallet-ul tău. Motiv: ${reason}`,
        link: '/brand/wallet',
        read: false,
      })
    }

    revalidatePath('/admin/brands')
    return { success: true, newBalance }
  } catch (e: any) { return { error: e.message } }
}

export async function updateBrandStatus(id: string, status: 'active' | 'suspended') {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const { error } = await sb.from('brands').update({ status }).eq('id', id)
    if (error) return { error: error.message }
    revalidatePath('/admin/brands')
    return { success: true }
  } catch (e: any) { return { error: e.message } }
}

export async function deleteBrand(id: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const { error } = await sb.from('brands').delete().eq('id', id)
    if (error) return { error: error.message }
    revalidatePath('/admin/brands')
    return { success: true }
  } catch (e: any) { return { error: e.message } }
}

// ─── CAMPAIGNS ────────────────────────────────────────────────────────────────

export async function getAllCampaigns() {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const { data, count, error } = await sb
      .from('campaigns')
      .select('*, brands(id, name, website, user_id)', { count: 'exact' })
      .order('created_at', { ascending: false })
    if (error) return { error: error.message }
    // Attach brand_website at top level for easy access
    const enriched = (data || []).map((c: any) => ({
      ...c,
      brand_website: c.brands?.website || null,
      display_name: campaignName(c, c.title),
    }))
    return { success: true, data: enriched, total: count }
  } catch (e: any) { return { error: e.message } }
}

export async function adminUpdateCampaignStatus(id: string, status: string, shouldNotify = false) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()

    // ── Aprobare campanie: PENDING_REVIEW → ACTIVE cu blocare escrow ──────────
    if (status === 'ACTIVE') {
      const { data: camp } = await sb.from('campaigns')
        .select('id, status, budget, brand_id, title, escrow_amount, fee_per_influencer, fee_settled_at')
        .eq('id', id).single()

      // Modelul cu taxă: o campanie a cărei taxă a fost deja returnată nu poate fi
      // reactivată de aici — brandul o republică (și plătește din nou)
      const isFeeCampaign = !!camp && camp.fee_per_influencer !== null && camp.fee_per_influencer !== undefined
      if (isFeeCampaign && camp.fee_settled_at) {
        return { success: false, error: 'Taxa acestei campanii a fost deja returnată brandului. Brandul trebuie să o republice (din Draft/Respinse) pentru a o activa.' }
      }
      // Campanii cu taxă: aprobare doar din PENDING_REVIEW, sau reluare din PAUSED (atomic, fără curse cu retragerea brandului)
      if (isFeeCampaign) {
        const { data: approved, error: apprErr } = await sb.from('campaigns')
          .update({ status: 'ACTIVE' })
          .eq('id', id).in('status', ['PENDING_REVIEW', 'PAUSED'])
          .is('fee_settled_at', null)
          .select('id')
        if (apprErr) return { error: apprErr.message }
        if (!approved || approved.length === 0) {
          return { success: false, error: 'Campania nu mai este în așteptare (poate a fost retrasă de brand). Reîncarcă pagina.' }
        }
        if (camp.status === 'PENDING_REVIEW') {
          const { data: brandRow } = await sb.from('brands').select('user_id').eq('id', camp.brand_id).maybeSingle()
          if (brandRow?.user_id) {
            await sb.from('notifications').insert({
              user_id: brandRow.user_id,
              title: '✅ Campania ta a fost aprobată!',
              body: `"${camp.title}" este acum live și vizibilă pentru influenceri.`,
              link: '/brand/campaigns',
              read: false,
            })
          }
        }
      } else

      if (camp && camp.status === 'PENDING_REVIEW' && (camp.budget || 0) > 0) {
        // Blochează escrow atomic via RPC
        const { data: lockResult } = await sb.rpc('lock_campaign_escrow', {
          p_brand_id: camp.brand_id,
          p_amount: camp.budget,
        })

        if (!lockResult?.ok) {
          return {
            success: false,
            error: `Brandul nu are suficiente credite. Disponibil: ${(lockResult?.available || 0).toFixed(2)} RON, necesar: ${camp.budget.toFixed(2)} RON.`,
            insufficientFunds: true,
          }
        }

        await sb.from('campaigns').update({
          status: 'ACTIVE',
          escrow_amount: camp.budget,
          escrow_reserved_at: new Date().toISOString(),
        }).eq('id', id)

        await sb.from('brand_transactions').insert({
          brand_id: camp.brand_id,
          type: 'ESCROW_LOCK',
          amount: camp.budget,
          description: `Escrow blocat la aprobare campanie: "${camp.title}" (${camp.budget.toFixed(2)} RON)`,
          status: 'completed',
          campaign_id: id,
        })

        // Notifică brandul că campania a fost aprobată
        const { data: brand } = await sb.from('brands').select('user_id').eq('id', camp.brand_id).single()
        if (brand) {
          await sb.from('notifications').insert({
            user_id: brand.user_id,
            title: '✅ Campania ta a fost aprobată!',
            body: `"${camp.title}" este acum live și vizibilă pentru influenceri.`,
            link: '/brand/campaigns',
            read: false,
          })
        }
      } else {
        // Orice alt status → actualizare directă
        const { error } = await sb.from('campaigns').update({ status }).eq('id', id)
        if (error) return { error: error.message }
      }
    } else {
      const { data: before } = await sb.from('campaigns').select('status').eq('id', id).maybeSingle()

      // Modelul cu taxă per influencer: la închidere, decontare finală (o singură dată)
      // — returnează taxa pentru locurile nefolosite
      if (status === 'COMPLETED') {
        try { await refundUnusedSlots(id) } catch (e) { console.error('[refundUnusedSlots]', e) }
      }

      const { error } = await sb.from('campaigns').update({ status }).eq('id', id)
      if (error) return { error: error.message }

      if (status === 'REJECTED') {
        try {
          if (before?.status === 'PENDING_REVIEW') {
            // Respinsă la aprobare: taxa se returnează integral (brandul poate modifica și retrimite)
            await refundRejectedCampaign(id)
          } else {
            // Oprită după ce a rulat: se păstrează taxa pentru influencerii deja selectați
            await refundUnusedSlots(id)
          }
        } catch (e) { console.error('[REJECTED refund]', e) }
      }
    }

    // Când campania devine ACTIVE: anunță creatorii potriviți (o singură dată, după răspuns),
    // sau, dacă adminul a ales să nu notifice, o marchează ca anunțată ca să nu plece alerte mai târziu.
    if (status === 'ACTIVE') {
      // Concurs: bonus pentru creatorul care a adus brandul (o dată pe brand)
      after(async () => { const { challengeOnCampaignActive } = await import('@/lib/challenge-server'); await challengeOnCampaignActive(id) })
      if (shouldNotify) {
        const { announceCampaign } = await import('@/lib/campaign-alerts')
        after(() => announceCampaign(createAdminClient(), id).then(() => undefined))
      } else {
        const { error: supErr } = await sb.from('campaigns').update({ alerts_sent_at: new Date().toISOString() }).eq('id', id).is('alerts_sent_at', null)
        if (supErr && supErr.code !== '42703') console.error('[adminUpdateCampaignStatus] alerts_sent_at', supErr.message)
      }
    }

    // La completare — restituie creditele neutilizate brandului
    if (status === 'COMPLETED') {
      try {
        const { data: camp } = await sb.from('campaigns')
          .select('brand_id, budget, max_influencers, current_influencers, campaign_type')
          .eq('id', id).single()

        if (camp && camp.brand_id && camp.budget > 0 && camp.max_influencers > 0) {
          const actualInfluencers = camp.current_influencers || 0
          const plannedInfluencers = camp.max_influencers

          if (actualInfluencers < plannedInfluencers) {
            // Calculează credite de restituit
            const perInfluencer = Math.round(camp.budget / plannedInfluencers)
            const unusedSlots = plannedInfluencers - actualInfluencers
            const refundAmount = perInfluencer * unusedSlots

            if (refundAmount > 0) {
              // Adaugă creditele înapoi în wallet
              const { data: brand } = await sb.from('brands')
                .select('credits_balance').eq('id', camp.brand_id).single()

              if (brand) {
                const newBalance = (brand.credits_balance || 0) + refundAmount
                await sb.from('brands').update({ credits_balance: newBalance }).eq('id', camp.brand_id)

                // Log tranzacție restituire
                await sb.from('brand_transactions').insert({
                  brand_id: camp.brand_id,
                  type: 'REFUND',
                  amount: refundAmount,
                  description: `Restituire credite — campanie completată cu ${actualInfluencers}/${plannedInfluencers} influenceri (${refundAmount.toLocaleString('ro-RO')} RON înapoiați)`,
                  status: 'completed',
                })

                // Notifică brandul
                const { data: brandUser } = await sb.from('brands').select('user_id').eq('id', camp.brand_id).single()
                if (brandUser) {
                  await sb.from('notifications').insert({
                    user_id: brandUser.user_id,
                    title: '💰 Credite restituite',
                    body: `Campania a fost completată cu ${actualInfluencers} din ${plannedInfluencers} influenceri. ${refundAmount.toLocaleString('ro-RO')} RON au fost returnați în wallet-ul tău.`,
                    link: '/brand/wallet',
                    read: false,
                  })
                }
              }
            }
          }
        }
      } catch (refundErr) {
        console.error('[Credit refund failed]', refundErr)
        // Nu blocăm completarea campaniei dacă restituirea eșuează
      }

      // Închide automat toate colaborările rămase ACTIVE sau PENDING
      // când campania devine COMPLETED
      try {
        const { data: openCollabs } = await sb
          .from('collaborations')
          .select('id, influencer_id')
          .eq('campaign_id', id)
          .in('status', ['ACTIVE', 'PENDING', 'INVITED'])

        if (openCollabs && openCollabs.length > 0) {
          // Marchează-le REJECTED
          await sb
            .from('collaborations')
            .update({
              status: 'REJECTED',
              rejection_reason: 'Campania a fost finalizată. Locurile disponibile au fost ocupate. Te ținem la curent cu campaniile viitoare! 🙌',
            })
            .eq('campaign_id', id)
            .in('status', ['ACTIVE', 'PENDING', 'INVITED'])

          // Notifică influencerii afectați
          const notifications = openCollabs.map((col: any) => ({
            user_id: col.influencer_id,
            title: '📢 Campanie finalizată',
            body: 'O campanie la care ai aplicat a fost finalizată. Locurile disponibile au fost ocupate — te ținem la curent cu campaniile noi!',
            link: '/influencer/campaigns',
            read: false,
          }))

          if (notifications.length > 0) {
            // Obținem user_id din influencers
            const influencerIds = openCollabs.map((col: any) => col.influencer_id)
            const { data: infls } = await sb
              .from('influencers')
              .select('id, user_id')
              .in('id', influencerIds)

            if (infls && infls.length > 0) {
              const userNotifications = infls.map((inf: any) => ({
                user_id: inf.user_id,
                title: '📢 Campanie finalizată',
                body: 'O campanie la care ai aplicat a fost finalizată. Locurile disponibile au fost ocupate — te ținem la curent cu campaniile noi!',
                link: '/influencer/campaigns',
                read: false,
              }))
              await sb.from('notifications').insert(userNotifications)
            }
          }
        }
      } catch (cascadeErr) {
        console.error('[Cascade close collaborations failed]', cascadeErr)
        // Nu blocăm completarea campaniei dacă cascada eșuează
      }
    }

    revalidatePath('/admin/campaigns')
    return { success: true }
  } catch (e: any) { return { error: e.message } }
}

export async function deleteCampaign(id: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    // Modelul cu taxă: returnează taxa pentru locurile neocupate înainte de ștergere
    try { await refundUnusedSlots(id) } catch (e) { console.error('[deleteCampaign refund]', e) }
    const { error } = await sb.from('campaigns').delete().eq('id', id)
    if (error) return { error: error.message }
    revalidatePath('/admin/campaigns')
    return { success: true }
  } catch (e: any) { return { error: e.message } }
}

// ─── PAYMENTS ─────────────────────────────────────────────────────────────────

export async function getAllPayments() {
  try {
    const auth = await requireSuperAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const { data: txs, error } = await sb
      .from('brand_transactions')
      .select('*')
      .eq('type', 'TOPUP')
      .order('created_at', { ascending: false })
    if (error) return { error: error.message }
    if (!txs?.length) return { success: true, data: [], total: 0 }

    // Fetch brand names separately (no FK dependency)
    const brandIds = [...new Set(txs.map((t: any) => t.brand_id))]
    const { data: brands } = await sb
      .from('brands')
      .select('id, name, email, industry, user_id')
      .in('id', brandIds)
    const brandMap: Record<string, any> = Object.fromEntries((brands ?? []).map((b: any) => [b.id, b]))
    const data = txs.map((tx: any) => ({ ...tx, brand: brandMap[tx.brand_id] ?? null }))
    return { success: true, data, total: data.length }
  } catch (e: any) { return { error: e.message } }
}

export async function confirmPayment(transactionId: string) {
  try {
    const auth = await requireSuperAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    // Confirmare + credite (atomic, o singură dată) + notificare + email + factură SmartBill seria ADDF
    const r = await finalizeTopup(sb, transactionId)
    if (!r.ok) {
      const msg: Record<string, string> = {
        already_completed: 'Plata a fost deja confirmată.',
        rejected: 'Plata a fost deja respinsă.',
        not_found: 'Plata nu a fost găsită.',
      }
      return { error: msg[r.error || ''] || r.error || 'Eroare' }
    }
    revalidatePath('/admin/payments')
    return { success: true, invoice: r.invoice, invoiceError: r.invoiceError, newBalance: r.newBalance }
  } catch (e: any) { return { error: e.message } }
}

/**
 * Emite factura SmartBill pentru o plată confirmată care nu are factură.
 * `confirmedMissing`: adminul a verificat în SmartBill că factura nu există (plată marcată „de verificat”).
 */
export async function retryTopupInvoice(transactionId: string, confirmedMissing = false) {
  try {
    const auth = await requireSuperAdmin()
    if ('error' in auth) return auth
    const r = await issueTopupInvoice(createAdminClient(), transactionId, { confirmedMissing })
    if (!r.ok) return { error: r.error }
    revalidatePath('/admin/payments')
    return { success: true, invoice: r.number }
  } catch (e: any) { return { error: e.message } }
}

/** Leagă de plată o factură care există deja în SmartBill (ex. ADDF-0012), fără să emită alta. */
export async function linkTopupInvoice(transactionId: string, invoiceNumber: string) {
  try {
    const auth = await requireSuperAdmin()
    if ('error' in auth) return auth
    const parsed = parseSmartBillNumber(invoiceNumber)
    if (!parsed) return { error: 'Scrie numărul ca în SmartBill, ex. ADDF-0012.' }
    const number = `${parsed.series}-${parsed.number}`
    const sb = createAdminClient()
    const { data: tx } = await sb.from('brand_transactions').select('id, type, status, smartbill_invoice_number').eq('id', transactionId).maybeSingle()
    if (!tx || tx.type !== 'TOPUP' || tx.status !== 'completed') return { error: 'Plata nu există sau nu e confirmată.' }
    if (isRealInvoiceNumber(tx.smartbill_invoice_number)) return { error: `Plata are deja factura ${tx.smartbill_invoice_number}.` }
    const { data: taken } = await sb.from('brand_transactions').select('id').eq('smartbill_invoice_number', number).neq('id', transactionId).limit(1)
    if (taken?.length) return { error: `Factura ${number} este deja legată de altă plată.` }
    const q = sb.from('brand_transactions').update({ smartbill_invoice_number: number }).eq('id', transactionId)
    const { data: done } = await (tx.smartbill_invoice_number === null
      ? q.is('smartbill_invoice_number', null) : q.eq('smartbill_invoice_number', tx.smartbill_invoice_number)).select('id')
    if (!done?.length) return { error: 'Plata s-a schimbat între timp. Reîncarcă pagina.' }
    revalidatePath('/admin/payments')
    return { success: true, invoice: number }
  } catch (e: any) { return { error: e.message } }
}

/** Starea legăturii cu SmartBill (credențiale, seria ADDF, următorul număr). */
export async function getSmartBillStatus() {
  const auth = await requireSuperAdmin()
  if ('error' in auth) return { ok: false, series: 'ADDF', error: auth.error }
  return checkSmartBill()
}

export async function rejectPayment(transactionId: string) {
  try {
    const auth = await requireSuperAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const { data: tx, error: txErr } = await sb
      .from('brand_transactions')
      .select('status')
      .eq('id', transactionId)
      .single()
    if (txErr || !tx) return { error: 'Transaction not found' }
    if (tx.status === 'completed') return { error: 'Plata a fost deja confirmată.' }
    if (tx.status === 'failed') return { error: 'Plata a fost deja respinsă.' }
    const { error } = await sb
      .from('brand_transactions')
      .update({ status: 'failed' })
      .eq('id', transactionId)
    if (error) return { error: error.message }
    revalidatePath('/admin/payments')
    return { success: true }
  } catch (e: any) { return { error: e.message } }
}

// ─── INFLUENCER APPROVAL ──────────────────────────────────────────────────────

export async function approveInfluencer(id: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const { error } = await sb
      .from('influencers')
      .update({ approval_status: 'approved', approved_at: new Date().toISOString() })
      .eq('id', id)
    if (error) return { error: error.message }
    revalidatePath('/admin/influencers')
    return { success: true }
  } catch (e: any) { return { error: e.message } }
}

export async function rejectInfluencer(id: string, reason?: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const { data: inf } = await sb.from('influencers').select('email, name').eq('id', id).single()
    const update: any = { approval_status: 'rejected' }
    if (reason) update.rejection_reason = reason
    const { error } = await sb.from('influencers').update(update).eq('id', id)
    if (error) return { error: error.message }
    if (inf?.email && reason) emailInfluencerRejected(inf.email, inf.name || 'Influencer', reason).catch(() => { })
    // Creator Score: penalizare raportare/respingere cont
    try {
      await awardScore(createAdminClient(), { influencerId: id, points: -80, kind: 'account_rejected', label: 'Cont respins / raportat de admin' })
    } catch (_) {}
    revalidatePath('/admin/influencers')
    return { success: true }
  } catch (e: any) { return { error: e.message } }
}

// ─── STATS ────────────────────────────────────────────────────────────────────

export async function getAdminStats() {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const [infRes, brandRes, campRes, payRes] = await Promise.all([
      sb.from('influencers').select('id, approval_status, created_at', { count: 'exact' }),
      sb.from('brands').select('id, created_at', { count: 'exact' }),
      sb.from('campaigns').select('id, status, created_at', { count: 'exact' }),
      sb.from('brand_transactions').select('amount, status, created_at'),
    ])
    const totalRevenue = (payRes.data ?? []).filter(t => t.status === 'completed').reduce((s, t) => s + (t.amount || 0), 0)
    const pendingRevenue = (payRes.data ?? []).filter(t => t.status === 'pending').reduce((s, t) => s + (t.amount || 0), 0)
    return {
      success: true,
      influencers: { total: infRes.count ?? 0, approved: (infRes.data ?? []).filter(i => i.approval_status === 'approved').length, pending: (infRes.data ?? []).filter(i => i.approval_status === 'pending').length },
      brands: { total: brandRes.count ?? 0 },
      campaigns: { total: campRes.count ?? 0, active: (campRes.data ?? []).filter(c => c.status === 'ACTIVE').length, completed: (campRes.data ?? []).filter(c => c.status === 'COMPLETED').length },
      revenue: { total: totalRevenue, pending: pendingRevenue },
    }
  } catch (e: any) { return { error: e.message } }
}

export async function approveBrandVerification(brandId: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const { data: brand } = await sb.from('brands').select('email, name').eq('id', brandId).single()
    const { error } = await sb.from('brands').update({
      verification_status: 'verified',
      approval_status: 'approved',
      verification_reviewed_at: new Date().toISOString(),
      verification_rejection_reason: null,
    }).eq('id', brandId)
    if (error) return { error: error.message }
    if (brand?.email) emailBrandVerified(brand.email, brand.name || 'Brand').catch(() => { })
    try { const { challengeOnBrandVerified } = await import('@/lib/challenge-server'); await challengeOnBrandVerified(brandId) } catch { }
    revalidatePath('/admin/brands')
    return { success: true }
  } catch (e: any) { return { error: e.message } }
}

export async function rejectBrandVerification(brandId: string, reason: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const { data: brand } = await sb.from('brands').select('email, name').eq('id', brandId).single()
    const { error } = await sb.from('brands').update({
      verification_status: 'rejected',
      verification_reviewed_at: new Date().toISOString(),
      verification_rejection_reason: reason,
    }).eq('id', brandId)
    if (error) return { error: error.message }
    if (brand?.email) emailBrandVerificationRejected(brand.email, brand.name || 'Brand', reason).catch(() => { })
    revalidatePath('/admin/brands')
    return { success: true }
  } catch (e: any) { return { error: e.message } }
}

export async function getBrandVerificationDetails(brandId: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const { data, error } = await sb.from('brands').select('*').eq('id', brandId).single()
    if (error) return { error: error.message }
    return { success: true, data }
  } catch (e: any) { return { error: e.message } }
}

export async function getDocumentSignedUrl(documentPath: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    // Normalize path — handle both stored paths and legacy full URLs
    let path = documentPath
    if (documentPath.startsWith('http')) {
      // Legacy: was stored as full public URL — extract path after bucket name
      const match = documentPath.match(/brand-documents\/(.+?)(?:\?|$)/)
      if (match) path = decodeURIComponent(match[1])
      else return { error: 'Could not parse document path from URL' }
    }
    // path should now be like: "user-uuid/verification-timestamp.pdf"
    const { data, error } = await sb.storage
      .from('brand-documents')
      .createSignedUrl(path, 60 * 60) // 1 hour expiry
    if (error) return { error: error.message }
    return { success: true, url: data.signedUrl }
  } catch (e: any) { return { error: e.message } }
}

export async function getAdminChartData() {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const now = new Date()
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1)

    const [infRes, brandRes, campRes, txRes, collabRes] = await Promise.all([
      sb.from('influencers').select('created_at').gte('created_at', sixMonthsAgo.toISOString()),
      sb.from('brands').select('created_at').gte('created_at', sixMonthsAgo.toISOString()),
      sb.from('campaigns').select('id, title, status, budget, created_at'),
      sb.from('brand_transactions').select('amount, status, created_at').gte('created_at', sixMonthsAgo.toISOString()),
      sb.from('collaborations').select('campaign_id, status, payment_amount, created_at'),
    ])

    // Build monthly buckets for last 6 months
    const months: string[] = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
    }

    function bucketByMonth(rows: any[], dateField = 'created_at') {
      const map: Record<string, number> = {}
      months.forEach(m => { map[m] = 0 })
        ; (rows ?? []).forEach(r => {
          const m = r[dateField]?.slice(0, 7)
          if (m && map[m] !== undefined) map[m]++
        })
      return months.map(m => map[m])
    }

    function revenueByMonth(rows: any[]) {
      const map: Record<string, number> = {}
      months.forEach(m => { map[m] = 0 })
        ; (rows ?? []).filter(r => r.status === 'completed').forEach(r => {
          const m = r.created_at?.slice(0, 7)
          if (m && map[m] !== undefined) map[m] += (r.amount || 0)
        })
      return months.map(m => map[m])
    }

    // Top performing campaigns (most collaborations)
    const collabsByCampaign: Record<string, number> = {}
    const completedByCampaign: Record<string, number> = {}
      ; (collabRes.data ?? []).forEach(c => {
        collabsByCampaign[c.campaign_id] = (collabsByCampaign[c.campaign_id] || 0) + 1
        if (c.status === 'COMPLETED') completedByCampaign[c.campaign_id] = (completedByCampaign[c.campaign_id] || 0) + 1
      })

    const topCampaigns = (campRes.data ?? [])
      .map(c => ({
        id: c.id, title: c.title, status: c.status, budget: c.budget,
        collabs: collabsByCampaign[c.id] || 0,
        completed: completedByCampaign[c.id] || 0,
      }))
      .sort((a, b) => b.collabs - a.collabs)
      .slice(0, 5)

    const monthLabels = months.map(m => {
      const [y, mo] = m.split('-')
      return new Date(+y, +mo - 1, 1).toLocaleString('en', { month: 'short' })
    })

    return {
      success: true,
      monthLabels,
      influencerGrowth: bucketByMonth(infRes.data ?? []),
      brandGrowth: bucketByMonth(brandRes.data ?? []),
      revenue: revenueByMonth(txRes.data ?? []),
      topCampaigns,
    }
  } catch (e: any) { return { error: e.message } }
}

// ─── WITHDRAWALS (influencer payouts) ────────────────────────────────────────
export async function getAllWithdrawals() {
  try {
    const auth = await requireSuperAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    // Step 1: get all PAYOUT transactions
    const { data: txs, error } = await sb
      .from('transactions')
      .select('*')
      .eq('type', 'PAYOUT')
      .order('created_at', { ascending: false })
    if (error) return { error: error.message }
    if (!txs?.length) return { success: true, data: [] }
    // Step 2: get influencer info + payment methods
    const userIds = [...new Set(txs.map((t: any) => t.user_id))]
    const { data: influencers } = await sb
      .from('influencers')
      .select('user_id, name, email, id')
      .in('user_id', userIds)
    const { data: paymentMethods } = await sb
      .from('influencer_payment_methods')
      .select('*')
      .in('user_id', userIds)
    const infMap: Record<string, any> = Object.fromEntries((influencers ?? []).map((i: any) => [i.user_id, i]))
    const pmMap: Record<string, any[]> = {}
    for (const pm of paymentMethods ?? []) {
      if (!pmMap[pm.user_id]) pmMap[pm.user_id] = []
      pmMap[pm.user_id].push(pm)
    }
    const data = txs.map((tx: any) => ({
      ...tx,
      influencer: infMap[tx.user_id] ?? null,
      payment_methods: pmMap[tx.user_id] ?? [],
      default_method: (pmMap[tx.user_id] ?? []).find((m: any) => m.is_default) ?? (pmMap[tx.user_id]?.[0] ?? null),
    }))
    return { success: true, data }
  } catch (e: any) { return { error: e.message } }
}

export async function approveWithdrawal(txId: string) {
  try {
    const auth = await requireSuperAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const { data: txCheck } = await sb.from('transactions').select('status').eq('id', txId).single()
    if (!txCheck) return { error: 'Transaction not found' }
    if (txCheck.status === 'completed') return { error: 'Retragerea a fost deja aprobată.' }
    if (txCheck.status === 'failed') return { error: 'Retragerea a fost deja respinsă.' }
    const { error } = await sb.from('transactions').update({ status: 'completed' }).eq('id', txId)
    if (error) return { error: error.message }
    // Also update pending_payout on influencer
    const { data: tx } = await sb.from('transactions').select('amount, user_id').eq('id', txId).single()
    if (tx) {
      const { data: inf } = await sb.from('influencers').select('id, pending_payout, name, email').eq('user_id', tx.user_id).single()
      if (inf) {
        await sb.from('influencers').update({
          pending_payout: Math.max(0, (inf.pending_payout || 0) - Math.abs(tx.amount))
        }).eq('id', inf.id)
      }
      await sb.from('notifications').insert({
        user_id: tx.user_id,
        title: '✅ Retragere procesată!',
        body: `Retragerea ta de ${Math.abs(tx.amount).toFixed(2)} RON a fost procesată cu succes.`,
        link: '/influencer/wallet',
        read: false,
      })
      // Email retragere aprobată
      if (inf?.email) {
        const netAmount = Math.round(Math.abs(tx.amount) * 0.95 * 100) / 100
        emailWithdrawalApproved(inf.email, inf.name || 'Influencer', Math.abs(tx.amount), netAmount, 'contul tău bancar').catch(() => {})
      }
    }
    return { success: true }
  } catch (e: any) { return { error: e.message } }
}

export async function rejectWithdrawal(txId: string, reason: string) {
  try {
    const auth = await requireSuperAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const { data: tx } = await sb.from('transactions').select('amount, user_id, status').eq('id', txId).single()
    if (!tx) return { error: 'Transaction not found' }
    if (tx.status === 'completed') return { error: 'Retragerea a fost deja aprobată.' }
    if (tx.status === 'failed') return { error: 'Retragerea a fost deja respinsă.' }
    // Mark as failed — atomic: doar un singur apel poate respinge (evită dubla returnare)
    const { data: claimed, error: claimErr } = await sb.from('transactions')
      .update({ status: 'failed' })
      .eq('id', txId)
      .or('status.is.null,status.not.in.(completed,failed)')
      .select('id')
    if (claimErr) return { error: claimErr.message }
    if (!claimed || claimed.length === 0) return { error: 'Retragerea a fost deja procesată.' }
    // Refund wallet
    const { data: inf } = await sb.from('influencers').select('id, wallet_balance, pending_payout, name, email').eq('user_id', tx.user_id).single()
    if (inf) {
      await sb.from('influencers').update({
        wallet_balance: (inf.wallet_balance || 0) + Math.abs(tx.amount),
        pending_payout: Math.max(0, (inf.pending_payout || 0) - Math.abs(tx.amount))
      }).eq('id', inf.id)
    }
    await sb.from('notifications').insert({
      user_id: tx.user_id,
      title: '❌ Retragere respinsă',
      body: `Retragerea ta a fost respinsă. Motiv: ${reason}. Suma a fost returnată în wallet.`,
      link: '/influencer/wallet',
      read: false,
    })
    // Email retragere respinsă
    if (inf?.email) {
      emailWithdrawalRejected(inf.email, inf.name || 'Influencer', Math.abs(tx.amount), reason).catch(() => {})
    }
    return { success: true }
  } catch (e: any) { return { error: e.message } }
}

// ─── REVENUE OVERVIEW ────────────────────────────────────────────────────────
export async function getRevenueStats() {
  try {
    const auth = await requireSuperAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const [collabRes, txRes, withdrawRes] = await Promise.all([
      sb.from('collaborations').select('platform_fee, completed_at, payment_amount').eq('status', 'COMPLETED'),
      sb.from('brand_transactions').select('amount, status, created_at, type'),
      sb.from('transactions').select('amount, status, created_at, type').eq('type', 'PAYOUT'),
    ])
    const completedCollabs = collabRes.data ?? []
    const totalCommission = completedCollabs.reduce((s, c) => s + (c.platform_fee || 0), 0)
    const totalPaidOut = completedCollabs.reduce((s, c) => s + (c.payment_amount || 0), 0)
    const totalBrandTopups = (txRes.data ?? []).filter(t => t.type === 'TOPUP' && t.status === 'completed').reduce((s, t) => s + (t.amount || 0), 0)
    const pendingTopups = (txRes.data ?? []).filter(t => t.type === 'TOPUP' && t.status === 'pending').reduce((s, t) => s + (t.amount || 0), 0)
    const pendingWithdrawals = (withdrawRes.data ?? []).filter(t => t.status === 'pending').reduce((s, t) => s + Math.abs(t.amount || 0), 0)
    const completedWithdrawals = (withdrawRes.data ?? []).filter(t => t.status === 'completed').reduce((s, t) => s + Math.abs(t.amount || 0), 0)
    // Monthly breakdown (last 6 months)
    const now = new Date()
    const monthly = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1)
      const label = d.toLocaleDateString('ro-RO', { month: 'short' })
      const commission = completedCollabs.filter(c => {
        if (!c.completed_at) return false
        const cd = new Date(c.completed_at)
        return cd.getFullYear() === d.getFullYear() && cd.getMonth() === d.getMonth()
      }).reduce((s, c) => s + (c.platform_fee || 0), 0)
      return { label, commission }
    })
    return { success: true, totalCommission, totalPaidOut, totalBrandTopups, pendingTopups, pendingWithdrawals, completedWithdrawals, monthly, totalCollabs: completedCollabs.length }
  } catch (e: any) { return { error: e.message } }
}

// ─── ALL COLLABORATIONS ───────────────────────────────────────────────────────
export async function getAllCollaborations(limit = 200) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const { data, error } = await sb
      .from('collaborations')
      .select('*, campaigns(title, offer_name, product_name, budget, budget_per_influencer, max_influencers, deliverables, platforms, brand_name), influencers(name, email, avatar), delivery_name, delivery_phone, delivery_address, delivery_city, delivery_county, delivery_postal_code')
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) {
      console.error('getAllCollaborations error:', error)
      return { error: error.message }
    }
    return { success: true, data }
  } catch (e: any) { return { error: e.message } }
}

// ─── CSV EXPORTS ─────────────────────────────────────────────────────────────
export async function exportInfluencersCSV() {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const { data } = await sb.from('influencers')
      .select('name, email, country, niches, approval_status, wallet_balance, total_earned, created_at')
      .order('created_at', { ascending: false })
    if (!data) return { error: 'No data' }
    const headers = ['Nume', 'Email', 'Țară', 'Nișe', 'Status', 'Wallet', 'Total Câștigat', 'Data înregistrării']
    const rows = data.map(r => [
      r.name, r.email, r.country || '',
      (r.niches || []).join('; '), r.approval_status,
      (r.wallet_balance || 0).toFixed(2),
      (r.total_earned || 0).toFixed(2),
      new Date(r.created_at).toLocaleDateString('ro-RO'),
    ])
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
    return { success: true, csv, filename: `influencers-${new Date().toISOString().split('T')[0]}.csv` }
  } catch (e: any) { return { error: e.message } }
}

export async function exportCollaborationsCSV() {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const { data } = await sb.from('collaborations')
      .select('status, payment_amount, platform_fee, created_at, completed_at, campaigns(title, offer_name, product_name, budget), influencers(name, email), brands(name)')
      .order('created_at', { ascending: false })
    if (!data) return { error: 'No data' }
    const headers = ['Status', 'Brand', 'Influencer', 'Email', 'Campanie', 'Buget', 'Plată influencer', 'Comision platformă', 'Dată creare', 'Dată finalizare']
    const rows = data.map((r: any) => [
      r.status, r.brands?.name || '', r.influencers?.name || '', r.influencers?.email || '',
      r.campaigns?.title || '', (r.campaigns?.budget || 0).toFixed(2),
      (r.payment_amount || 0).toFixed(2), (r.platform_fee || 0).toFixed(2),
      new Date(r.created_at).toLocaleDateString('ro-RO'),
      r.completed_at ? new Date(r.completed_at).toLocaleDateString('ro-RO') : '',
    ])
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
    return { success: true, csv, filename: `colaborari-${new Date().toISOString().split('T')[0]}.csv` }
  } catch (e: any) { return { error: e.message } }
}
export async function approveIdentityManual(influencerId: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    const adminClient = createAdminClient()

    const { error } = await adminClient
      .from('influencers')
      .update({
        identity_verified: true,
        verification_status: 'verified',
        verified_at: new Date().toISOString(),
      })
      .eq('id', influencerId)

    if (error) return { success: false, error: error.message }
    revalidatePath('/admin/influencers')
    return { success: true }
  } catch (e: any) {
    return { success: false, error: e.message }
  }
}

export async function adminApproveApplication(collabId: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { error: 'Unauthorized' }

    const admin = createAdminClient()

    const { data: collab } = await admin
      .from('collaborations')
      .select('*, campaigns(id, title, offer_name, product_name, max_influencers, current_influencers, budget_per_influencer, budget), influencers(id, user_id, name, email)')
      .eq('id', collabId).single()

    if (!collab) return { error: 'Collaboration not found' }
    if (collab.status !== 'PENDING' && collab.status !== 'INVITED') return { error: 'Status invalid' }

    const maxInf = collab.campaigns?.max_influencers || 1
    const currentInf = collab.campaigns?.current_influencers || 0

    if (currentInf >= maxInf) return { error: `Campania a atins numărul maxim de ${maxInf} influenceri.` }

    const now = new Date().toISOString()
    const { error: updateErr } = await admin
      .from('collaborations')
      .update({ status: 'ACTIVE', approved_at: now })
      .eq('id', collabId)

    if (updateErr) return { error: updateErr.message }

    // Update current_influencers
    await admin.from('campaigns')
      .update({ current_influencers: currentInf + 1 })
      .eq('id', collab.campaign_id)

    // Notificare influencer
    const inf = collab.influencers as any
    if (inf?.user_id) {
      await admin.from('notifications').insert({
        user_id: inf.user_id,
        title: '🎉 Aplicația ta a fost aprobată!',
        body: `Ai fost acceptat în campania "${collab.campaigns?.title}". Verifică detaliile în Colaborări.`,
        link: '/influencer/collaborations',
        read: false,
      })
    }

    revalidatePath('/admin/campaigns')
    return { success: true, newCount: currentInf + 1 }
  } catch (e: any) {
    return { error: e.message }
  }
}

export async function adminUpdateDeliveryAddress(
  collabId: string,
  data: {
    delivery_name: string
    delivery_phone: string
    delivery_address: string
    delivery_city: string
    delivery_county: string
    delivery_postal_code: string
  }
) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const admin = await createAdminClient()
    const { error } = await admin
      .from('collaborations')
      .update({
        delivery_name: data.delivery_name,
        delivery_phone: data.delivery_phone,
        delivery_address: data.delivery_address,
        delivery_city: data.delivery_city,
        delivery_county: data.delivery_county,
        delivery_postal_code: data.delivery_postal_code,
      })
      .eq('id', collabId)
    if (error) return { error: error.message }
    revalidatePath('/admin/campaigns')
    return { success: true }
  } catch (e: any) {
    return { error: e.message }
  }
}

// ─── Admin: actualizează orice câmp al unei campanii ────────────
export async function adminUpdateCampaign(
  campaignId: string,
  data: Record<string, any>
) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const admin = await createAdminClient()

    // Allowlist explicit cu toate coloanele care există în tabela `campaigns`
    // Asta previne erori "Could not find the X column" pentru câmpuri inexistente
    const allowed = new Set([
      'title', 'description', 'budget', 'budget_per_influencer',
      'max_influencers', 'current_influencers', 'deadline',
      'platforms', 'deliverables', 'countries', 'niches', 'status',
      'campaign_type', 'offer_type', 'offer_name', 'offer_value', 'work_days', 'enroll_days',
      'offer_description', 'offer_image_url', 'offer_image_urls', 'offer_count',
      'delivery_method', 'pickup_location_name', 'pickup_location_address',
      'reservation_required', 'auto_accept_influencers', 'require_ig_connected',
      'ads_contract', 'ads_months', 'review_required',
      'story_include_instagram', 'story_include_atmosphere',
      'story_include_product', 'story_instructions',
      'min_followers_target',
      'tasks_stories_count', 'tasks_include_post',
      'tasks_ig_reel', 'tasks_ig_reel_duration', 'tasks_ig_post',
      'tasks_ig_live', 'tasks_ig_days_online',
      'tasks_tt_video', 'tasks_tt_video_duration', 'tasks_tt_live',
      'tasks_tt_duet', 'tasks_tt_days_online',
      'tasks_yt_short', 'tasks_yt_short_duration', 'tasks_yt_video',
      'tasks_yt_video_duration', 'tasks_yt_mention', 'tasks_yt_link_in_desc',
      'tasks_fb_post', 'tasks_fb_story', 'tasks_fb_reel', 'tasks_fb_share',
      'promotion_link', 'promotion_link_placement', 'required_hashtags',
      'required_caption', 'content_tone', 'key_messages',
      'forbidden_mentions', 'forbidden_content', 'min_days_online',
      'city', 'latitude', 'longitude', 'brand_name',
    ])

    // Filtrează doar câmpurile valide
    const safeData: Record<string, any> = {}
    for (const [key, value] of Object.entries(data)) {
      if (!allowed.has(key)) continue
      if (value === undefined) continue
      safeData[key] = value
    }

    if (Object.keys(safeData).length === 0) {
      return { error: 'Nicio modificare validă de salvat.' }
    }

    let { error } = await admin
      .from('campaigns')
      .update({ ...safeData, updated_at: new Date().toISOString() })
      .eq('id', campaignId)
    if (error && /work_days|enroll_days/i.test(error.message || '')) {
      // SQL 77 nerulat încă: salvăm restul câmpurilor
      delete safeData.work_days; delete safeData.enroll_days
      ;({ error } = await admin.from('campaigns').update({ ...safeData, updated_at: new Date().toISOString() }).eq('id', campaignId))
    }

    if (error) return { error: error.message }

    revalidatePath('/admin/campaigns')
    return { success: true }
  } catch (e: any) {
    return { error: e.message }
  }
}

// ─── Admin: generează magic link ca să te loghezi ca alt user ───
export async function adminImpersonateUser(targetUserId: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const admin = await createAdminClient()

    // Un admin obișnuit nu poate intra în contul altui admin
    if (!auth.isSuperAdmin) {
      const { data: targetAdmin } = await admin
        .from('admins').select('user_id').eq('user_id', targetUserId).maybeSingle()
      if (targetAdmin) return { error: 'Nu poți accesa contul unui alt administrator.' }
    }

    // Obține email-ul user-ului țintă
    const { data: userData, error: userErr } = await admin.auth.admin.getUserById(targetUserId)
    if (userErr || !userData?.user?.email) return { error: 'User-ul nu a fost găsit.' }

    const email = userData.user.email
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.addfame.ro'

    // Generează magic link
    const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email,
      options: { redirectTo: `${appUrl}/auth/impersonate-callback` },
    })

    if (linkErr || !linkData?.properties?.action_link) {
      return { error: linkErr?.message || 'Nu s-a putut genera link-ul de acces.' }
    }

    return { success: true, magicLink: linkData.properties.action_link, email }
  } catch (e: any) {
    return { error: e.message }
  }
}

// ─── Platform Settings ──────────────────────────────────────────
// Setări pe care le pot citi și brandurile (restul doar adminii)
const PUBLIC_SETTING_KEYS = new Set(['agency_comparison', 'influencer_fee'])

export async function getPlatformSettings(key: string) {
  try {
    if (!PUBLIC_SETTING_KEYS.has(key)) {
      const auth = await requireAdmin()
      if ('error' in auth) return auth
    }
    const admin = createAdminClient()
    const { data, error } = await admin
      .from('platform_settings')
      .select('value, label, description')
      .eq('key', key)
      .single()
    if (error) return { error: error.message }
    return { success: true, data }
  } catch (e: any) {
    return { error: e.message }
  }
}

export async function updatePlatformSettings(key: string, value: Record<string, any>) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const admin = createAdminClient()
    const { error } = await admin
      .from('platform_settings')
      .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' })
    if (error) return { error: error.message }
    revalidatePath('/admin/settings')
    revalidatePath('/brand')
    return { success: true }
  } catch (e: any) {
    return { error: e.message }
  }
}

export async function getAllPlatformSettings() {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const admin = createAdminClient()
    const { data, error } = await admin
      .from('platform_settings')
      .select('*')
      .order('key')
    if (error) return { error: error.message }
    return { success: true, data }
  } catch (e: any) {
    return { error: e.message }
  }
}

// ─── Update campaign images (admin only) ─────────────────────────────────
export async function updateCampaignImages(campaignId: string, imageUrl: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const admin = createAdminClient()

    const { data: existing } = await admin
      .from('campaigns')
      .select('offer_images')
      .eq('id', campaignId)
      .single()

    const currentImages = existing?.offer_images || []
    const updated = [imageUrl, ...currentImages.filter((u: string) => u !== imageUrl)]

    const { error } = await admin
      .from('campaigns')
      .update({ offer_image_url: imageUrl, offer_images: updated })
      .eq('id', campaignId)

    if (error) return { error: error.message }

    revalidatePath('/admin/campaigns')
    return { success: true, offer_image_url: imageUrl, offer_images: updated }
  } catch (e: any) {
    return { error: e.message }
  }
}

/** Schimbă piața (România / Republica Moldova) unui brand sau creator. La brand se mută și campaniile lui. */
export async function setAccountMarket(kind: 'brand' | 'influencer', id: string, market: 'RO' | 'MD') {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    if (market !== 'RO' && market !== 'MD') return { error: 'Piață invalidă' }
    const sb = createAdminClient()
    const table = kind === 'brand' ? 'brands' : 'influencers'
    const { error } = await sb.from(table).update({ market }).eq('id', id)
    if (error) return { error: error.message }
    if (kind === 'brand') {
      const { error: cErr } = await sb.from('campaigns').update({ market }).eq('brand_id', id)
      if (cErr) return { error: 'Brandul a fost mutat, dar campaniile nu: ' + cErr.message }
      revalidatePath('/admin/brands')
    } else {
      revalidatePath('/admin/influencers')
    }
    return { success: true }
  } catch (e: any) {
    return { error: e.message }
  }
}

export async function toggleBrandInfluencersAccess(brandId: string, value: boolean) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return auth
    const sb = createAdminClient()
    const { error } = await sb
      .from('brands')
      .update({ influencers_access: value })
      .eq('id', brandId)
    if (error) return { error: error.message }
    revalidatePath('/admin/brands')
    return { success: true }
  } catch (e: any) {
    return { error: e.message }
  }
}
