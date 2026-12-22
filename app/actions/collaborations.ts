'use server'

// ── Creator Score — puncte acordate ─────────────────────────────
const SCORE = {
  COLLAB_COMPLETED:     100,
  PROOF_24H_BONUS:       75,
  PROOF_48H_BONUS:       40,
  APPROVED_FIRST_TRY:    50,
  ER_ABOVE_15:           60,
  ER_ABOVE_10:           30,
  REJECTED:             -60,
  REJECTED_CONSECUTIVE: -120,
  CANCELLED_ABANDONED: -200,  // + 1 strike automat
}
import { notifyCollabApproved, notifyCollabRejected, notifyPaymentReceived, notifyNewCampaign } from '@/lib/telegram'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isFeeModelCampaign, countSelectedInfluencers } from '@/lib/campaign-fee'
import { eligibility, hasTargeting, ELIG_MESSAGE } from '@/lib/eligibility'
import { isOfferCampaign, parseOfferPrice } from '@/lib/offer'
import { limitAction, LIMITS } from '@/lib/rate-limit'
import { awardScore } from '@/lib/score-log'
import { WITHDRAWALS_PAUSED, WITHDRAWALS_PAUSED_MESSAGE } from '@/lib/withdrawals-config'
import { PROFILE_COLUMNS } from '@/lib/profile-complete'
import {
  emailCollaborationApproved,
  emailPaymentReleased,
  emailInfluencerInvited,
} from '@/lib/email'

const PLATFORM_COMMISSION = 0 // fără comision AddFame din banii influencerului (din 16.11.2026)
const WITHDRAWAL_FEE = 0 // fără taxă la retragere: creatorul primește toată suma

async function notify(admin: any, userId: string, title: string, body: string, link?: string) {
  try {
    await admin.from('notifications').insert({ user_id: userId, title, body, link, read: false })
  } catch (e) { console.error('notify error', e) }
}

// ─── 1. Brand approves influencer application → ESCROW ────────────────────────
// Blochează suma din credite ca rezervă → influencerul vede plata garantată
export async function approveApplication(collabId: string) {
  try {
    const sb = await createClient()
    const admin = createAdminClient()
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return { error: 'Not authenticated' }

    const { data: brand } = await admin
      .from('brands')
      .select('id, name, credits_balance, credits_reserved')
      .eq('user_id', user.id).single()
    if (!brand) return { error: 'Brand not found' }

    const { data: collab } = await admin
      .from('collaborations')
      .select('*, campaigns(id, title, budget, budget_per_influencer, max_influencers, current_influencers, brand_id, campaign_type, fee_per_influencer, payment_mode), influencers(id, user_id, name, email, telegram_chat_id)')
      .eq('id', collabId).single()

    if (!collab) return { error: 'Collaboration not found' }
    if (collab.campaigns?.brand_id !== brand.id) return { error: 'Not authorized' }
    if (collab.status !== 'PENDING') return { error: 'Status invalid' }

    // „Influencerii propun prețul”: selecția blochează prețul cerut din wallet și activează colaborarea (SQL 31, atomic)
    if (isOfferCampaign(collab.campaigns as any)) {
      const { data: sel, error: selErr } = await admin.rpc('select_offer_influencer', { p_collab_id: collabId, p_brand_id: brand.id })
      const r = sel as any
      if (selErr || !r?.ok) {
        if (selErr) console.error('[approveApplication] select_offer_influencer', selErr.message)
        const price = Number(collab.offer_price) || 0
        if (r?.error === 'insufficient_funds') {
          const available = Number(r.available) || 0
          return {
            error: `Sold insuficient pentru a-l selecta pe ${collab.influencers?.name || 'influencer'}: prețul cerut e ${price.toFixed(2)} RON, ai disponibili ${available.toFixed(2)} RON. Adaugă ${Math.max(0, price - available).toFixed(2)} RON în wallet.`,
            insufficientFunds: true, available, required: price,
          }
        }
        const msg: Record<string, string> = {
          blocked: r?.message || 'Nu se poate selecta acum.',
          no_offer: 'Influencerul nu a propus încă un preț.',
          invalid_status: 'Cererea a fost deja procesată. Reîncarcă pagina.',
          already_reserved: 'Prețul acestui influencer este deja blocat.',
        }
        return { error: msg[r?.error] || 'Selecția nu a putut fi procesată. Încearcă din nou.', slotsFull: r?.error === 'blocked' }
      }
      const price = Number(r.price) || 0
      if (collab.influencers?.user_id) {
        await notify(admin, collab.influencers.user_id,
          '🔒 Ai fost selectat! Plata e garantată.',
          `${brand.name} te-a selectat pentru "${collab.campaigns?.title}" la prețul tău de ${price.toFixed(2)} RON. Suma e blocată la AddFame și o primești după ce postarea e aprobată.`,
          '/influencer/collaborations')
        if (collab.influencers?.email) {
          emailCollaborationApproved(collab.influencers.email, collab.influencers.name || 'Influencer', brand.name, collab.campaigns?.title || 'Campaign').catch(() => { })
        }
      }
      return { success: true, reservedAmount: price }
    }

    // Budget per influencer: folosim budget_per_influencer dacă există
    // Dacă nu, împărțim budget total la max_influencers
    // Niciodată nu rezervăm întregul budget total pentru un singur influencer
    const maxInf = collab.campaigns?.max_influencers || 1
    // Modelul nou (taxă per influencer plătită la publicare): fără escrow la selecție,
    // plata influencerilor se face separat de echipa AddFame
    const feeModel = isFeeModelCampaign(collab.campaigns as any)
    const budget = feeModel ? 0 : (collab.campaigns?.budget_per_influencer
      || (collab.campaigns?.budget ? Math.round((collab.campaigns.budget / maxInf) * 100) / 100 : 0))
    // La modelul nou, locurile plătite se numără din colaborările reale (nu din contor)
    const currentInf = feeModel
      ? await countSelectedInfluencers(collab.campaign_id)
      : (collab.campaigns?.current_influencers || 0)

    // Verifică dacă mai sunt locuri disponibile
    if (currentInf >= maxInf) {
      return {
        error: feeModel
          ? `Ai selectat deja toți cei ${maxInf} influenceri plătiți pentru această campanie. Pentru mai mulți, contactează echipa AddFame.`
          : `Campania a atins numărul maxim de ${maxInf} influenceri.`,
        slotsFull: true,
      }
    }

    // Campaniile MANAGED nu necesită rezervare de fonduri la aprobare
    // Plata se face manual după livrarea conținutului
    const isManaged = (collab.campaigns as any)?.campaign_type === 'MANAGED'
    // Fără sumă de plătit (ex. barter: influencerul primește produs, nu bani)
    // → nu e nimic de blocat în escrow, deci selecția nu depinde de sold.
    const needsEscrow = !isManaged && budget > 0

    if (needsEscrow) {
      // Rezervă fonduri atomic via RPC (fix race condition)
      const { data: reserveResult } = await admin.rpc('reserve_collab_funds', {
        p_brand_id: brand.id,
        p_amount: budget,
      })
      if (!reserveResult?.ok) {
        return {
          error: `Sold insuficient pentru a garanta plata. Disponibil: ${(reserveResult?.available || 0).toFixed(2)} RON, necesar: ${budget.toFixed(2)} RON.`,
          insufficientFunds: true,
          available: reserveResult?.available || 0,
          required: budget,
        }
      }
    }

    // 1. Marchează colaborarea ACTIVE + salvează suma rezervată
    //    (la campaniile cu taxă, baza de date refuză dacă locurile plătite sunt ocupate)
    const { error: activateErr } = await admin.from('collaborations').update({
      status: 'ACTIVE',
      reserved_amount: isManaged ? null : budget, // barter: 0, ca înainte
    }).eq('id', collabId)
    if (activateErr) {
      // Dacă s-au blocat bani în escrow mai sus, îi eliberăm
      if (needsEscrow) {
        await admin.rpc('cancel_collab_escrow', { p_brand_id: brand.id, p_reserved_amount: budget })
      }
      return { error: activateErr.message, slotsFull: feeModel }
    }

    // 2. credits_reserved actualizat deja atomic de RPC de mai sus (doar Barter/Paid cu wallet)

    // 3. Incrementează current_influencers pe campanie
    await admin.from('campaigns').update({
      current_influencers: currentInf + 1,
    }).eq('id', collab.campaign_id)

    // 4. Log RESERVE în brand_transactions (doar când s-au blocat bani)
    if (needsEscrow) {
      await admin.from('brand_transactions').insert({
        brand_id: brand.id,
        type: 'RESERVE',
        amount: budget,
        description: `Fonduri rezervate escrow: "${collab.campaigns?.title}" → ${collab.influencers?.name}`,
        status: 'completed',
        collab_id: collabId,
      })
    }

    // 5. Notifică influencer — IMPORTANT: arată suma garantată
    if (collab.influencers?.user_id) {
      await notify(admin, collab.influencers.user_id,
        needsEscrow ? '🔒 Plată garantată! Aplicația aprobată.' : '🎉 Aplicația ta a fost aprobată!',
        needsEscrow
          ? `${brand.name} a aprobat colaborarea și a blocat ${budget.toFixed(2)} RON escrow pentru tine. Publică postul și trimiți dovada pentru a primi plata.`
          : `${brand.name} te-a selectat pentru campania "${collab.campaigns?.title}". Vezi detaliile în colaborări.`,
        '/influencer/collaborations'
      )
      if (collab.influencers?.email) {
        emailCollaborationApproved(
          collab.influencers.email,
          collab.influencers.name || 'Influencer',
          brand.name,
          collab.campaigns?.title || 'Campaign'
        ).catch(() => { })
      }
    }

    // FIX Bug #1: folosim `budget` calculat mai sus, NU redeclaram o noua variabila
    // care ar citi collab.reserved_amount (null in acest moment, inainte de re-fetch)
    if (needsEscrow && collab.influencers?.telegram_chat_id) {
      notifyCollabApproved(
        collab.influencers.telegram_chat_id,
        collab.campaigns?.title || 'campanie',
        Math.round(budget)
      ).catch(() => {})
    }

    return { success: true, reservedAmount: needsEscrow ? budget : 0 }
  } catch (e: any) { return { error: e.message } }
}

// ─── 2. Brand approves post → release escrow to influencer ───────────────────
export async function approveDeliverable(collabId: string) {
  try {
    const sb = await createClient()
    const admin = createAdminClient()
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return { error: 'Not authenticated' }

    const { data: collab } = await admin
      .from('collaborations')
      .select('*, campaigns(title, budget, budget_per_influencer, max_influencers, brand_id, fee_per_influencer), influencers(id, user_id, name, email, wallet_balance, total_earned, telegram_chat_id)')
      .eq('id', collabId).single()

    if (!collab) return { error: 'Collaboration not found' }

    // Poate aproba brandul care deține campania SAU un admin activ
    const { data: ownBrand } = await admin
      .from('brands')
      .select('id')
      .eq('user_id', user.id).maybeSingle()
    let brand: { id: string }
    if (ownBrand && collab.campaigns?.brand_id === ownBrand.id) {
      brand = ownBrand
    } else {
      const { requireAdmin } = await import('@/lib/supabase/verify-admin')
      const auth = await requireAdmin()
      if ('error' in auth || !collab.campaigns?.brand_id) return { error: 'Not authorized' }
      brand = { id: collab.campaigns.brand_id }
    }

    if (!collab.deliverable_submitted_at) return { error: 'No deliverable submitted' }
    if (collab.status === 'COMPLETED') return { error: 'Already completed' }

    // Prioritate: reserved_amount (suma rezervata la aprobare) > budget_per_influencer > budget/max_influencers
    // NICIODATA nu folosim budget total al campaniei direct
    const maxInf = collab.campaigns?.max_influencers || 1
    // Modelul nou: influencerul e plătit din bugetul blocat la publicare (release_campaign_pay)
    const feeModel = isFeeModelCampaign(collab.campaigns as any)
    const budgetPerInf = feeModel ? 0 : (collab.campaigns?.budget_per_influencer
      || (collab.campaigns?.budget ? Math.round((collab.campaigns.budget / maxInf) * 100) / 100 : 0))
    const totalBudget = feeModel ? 0 : ((collab.reserved_amount && collab.reserved_amount > 0)
      ? collab.reserved_amount
      : budgetPerInf)
    const platformFee = Math.round(totalBudget * PLATFORM_COMMISSION * 100) / 100
    // Modelul cu taxă: suma se află din bugetul blocat la publicare (release_campaign_pay), fără comision
    let influencerAmount = Math.round((totalBudget - platformFee) * 100) / 100

    const now = new Date().toISOString()

    // 1. Mark collab COMPLETED — atomic: doar un singur apel poate trece
    //    (protejează la dublu-click / două tab-uri / brand + admin simultan)
    const { data: claimed, error: claimErr } = await admin.from('collaborations').update({
      status: 'COMPLETED',
      deliverable_approved_at: now,
      completed_at: now,
      payment_amount: feeModel ? null : influencerAmount,
      platform_fee: feeModel ? 0 : platformFee,
    }).eq('id', collabId).neq('status', 'COMPLETED').select('id')

    if (claimErr) return { error: claimErr.message }
    if (!claimed || claimed.length === 0) return { error: 'Already completed' }

    const revertClaim = () => admin.from('collaborations').update({
      status: collab.status,
      deliverable_approved_at: collab.deliverable_approved_at ?? null,
      completed_at: collab.completed_at ?? null,
      payment_amount: collab.payment_amount ?? null,
      platform_fee: collab.platform_fee ?? null,
    }).eq('id', collabId)

    if (feeModel) {
      // Bugetul blocat la publicare → wallet-ul influencerului (suma întreagă, o singură dată)
      const { data: pay, error: payErr } = await admin.rpc('release_campaign_pay', { p_collab_id: collabId })
      const r = pay as any
      if (payErr || !r?.ok) {
        await revertClaim()
        console.error('[approveDeliverable] release_campaign_pay', payErr?.message || r?.error)
        return {
          error: r?.error === 'insufficient_escrow'
            ? 'Bugetul pentru influenceri al acestei campanii a fost deja folosit sau returnat. Contactează echipa AddFame.'
            : 'Plata nu a putut fi procesată. Încearcă din nou sau contactează suportul.',
        }
      }
      influencerAmount = Number(r.amount) || 0
    }

    // 2+4. Deduct from brand + credit influencer atomic via RPC (doar modelul vechi, cu escrow per colaborare)
    const { error: releaseErr } = feeModel ? { error: null } : await admin.rpc('release_collab_escrow', {
      p_brand_id: brand.id,
      p_influencer_id: collab.influencers.id,
      p_total: totalBudget,
      p_influencer_amount: influencerAmount,
      p_platform_fee: platformFee,
    })

    if (releaseErr) {
      // Plata a eșuat → readucem colaborarea la starea anterioară, ca să poată fi reîncercată
      await admin.from('collaborations').update({
        status: collab.status,
        deliverable_approved_at: collab.deliverable_approved_at ?? null,
        completed_at: collab.completed_at ?? null,
        payment_amount: collab.payment_amount ?? null,
        platform_fee: collab.platform_fee ?? null,
      }).eq('id', collabId)
      console.error('[approveDeliverable] release_collab_escrow failed:', releaseErr.message)
      return { error: 'Plata nu a putut fi procesată. Încearcă din nou sau contactează suportul.' }
    }

    // 3. Log brand SPEND (înlocuiește RESERVE) — la modelul cu taxă bugetul a fost deja retras la publicare
    if (!feeModel) await admin.from('brand_transactions').insert({
      brand_id: brand.id,
      type: 'SPEND',
      amount: totalBudget,
      description: `Plată finalizată: "${collab.campaigns?.title}" → ${collab.influencers?.name}`,
      status: 'completed',
      platform_fee: platformFee,
      collab_id: collabId,
    })

    // 4. Log influencer transaction (wallet actualizat deja de RPC)
    if (collab.influencers?.id && influencerAmount > 0) {

      await admin.from('transactions').insert({
        user_id: collab.influencers.user_id,
        type: 'EARN',
        amount: influencerAmount,
        description: `Plată campanie: "${collab.campaigns?.title}"`,
        status: 'completed',
        collab_id: collabId,
      })
    }

    // 5. Log platform revenue (modelul vechi: comision 15%; la modelul cu taxă venitul e taxa de la publicare)
    if (!feeModel && platformFee > 0) try {
      await admin.from('platform_revenue').insert({
        collab_id: collabId,
        amount: platformFee,
        type: 'commission',
        description: `15% comision: "${collab.campaigns?.title}"`,
      })
    } catch (_) { }

    // 6. Notify influencer
    if (collab.influencers?.user_id) {
      await notify(admin, collab.influencers.user_id,
        influencerAmount > 0 ? '💸 Plata eliberată din escrow!' : '✅ Postarea ta a fost aprobată!',
        influencerAmount > 0
          ? `Ai primit ${influencerAmount.toFixed(2)} RON în wallet pentru "${collab.campaigns?.title}". Poți retrage oricând.`
          : `Brandul a aprobat postarea pentru "${collab.campaigns?.title}". Colaborarea este finalizată.`,
        influencerAmount > 0 ? '/influencer/wallet' : '/influencer/collaborations'
      )
      // emailul de plată doar când chiar s-au plătit bani (la barter suma e 0 → fără „Ai primit 0 RON”)
      if (collab.influencers?.email && influencerAmount > 0) {
        emailPaymentReleased(
          collab.influencers.email,
          collab.influencers.name || 'Influencer',
          influencerAmount,
          collab.campaigns?.title || 'Campaign'
        ).catch(() => { })
      }
    }

    // 7. Notify brand (dacă a aprobat un admin, notificarea merge tot la brand)
    const { data: brandOwner } = await admin.from('brands').select('user_id').eq('id', brand.id).maybeSingle()
    await notify(admin, brandOwner?.user_id || user.id,
      influencerAmount > 0 ? '✅ Post aprobat! Escrow eliberat.' : '✅ Post aprobat!',
      influencerAmount > 0
        ? `Colaborare finalizată cu ${collab.influencers?.name}. ${influencerAmount.toFixed(2)} RON trimiși influencerului.`
        : `Colaborare finalizată cu ${collab.influencers?.name}.`,
      '/brand/collaborations'
    )

    // Telegram notification - plată primită
    if (collab.influencers?.telegram_chat_id) {
      notifyPaymentReceived(
        collab.influencers.telegram_chat_id,
        influencerAmount,
        collab.campaigns?.title || 'campanie'
      ).catch(() => {})
    }

    // 8. Referral — 15 puncte Creator Score pentru ambii la PRIMA colaborare finalizată a celui invitat
    //    („invitat activ”). La 50 de invitați activi, cel care invită câștigă un Mystery Box (îl trimite echipa).
    try {
      const { REFERRAL_POINTS, MYSTERY_BOX_AT, MYSTERY_BOX_KIND } = await import('@/lib/referral-rewards')

      const { data: infFull } = await admin
        .from('influencers')
        .select('id, user_id, name, referred_by, referral_bonus_paid')
        .eq('id', collab.influencers.id)
        .single()

      if (infFull?.referred_by && !infFull?.referral_bonus_paid) {
        const { data: referrer } = await admin
          .from('influencers')
          .select('id, user_id, name, referral_code, total_referrals')
          .eq('referral_code', infFull.referred_by)
          .maybeSingle()

        if (referrer && referrer.id !== infFull.id) {
          // Revendicare atomică: o singură dată per invitat, chiar dacă finalizarea rulează de două ori
          const { data: claimed } = await admin.from('influencers')
            .update({ referral_bonus_paid: true })
            .eq('id', infFull.id).or('referral_bonus_paid.is.null,referral_bonus_paid.eq.false')
            .select('id')
          if (claimed?.length) {
            const first = String(infFull.name || 'Creatorul invitat').trim().split(/\s+/)[0]
            await awardScore(admin, { influencerId: infFull.id, points: REFERRAL_POINTS, kind: 'referral', label: 'Bonus invitație — prima colaborare finalizată' })
            await awardScore(admin, { influencerId: referrer.id, points: REFERRAL_POINTS, kind: 'referral', label: `Bonus invitație — ${first} a devenit creator activ` })
            await admin.from('influencers').update({ total_referrals: Number(referrer.total_referrals || 0) + 1 }).eq('id', referrer.id)

            await notify(admin, infFull.user_id,
              `🎁 +${REFERRAL_POINTS} puncte bonus!`,
              `Ai finalizat prima colaborare pe AddFame și ai primit ${REFERRAL_POINTS} puncte pentru că ai venit prin invitația unui prieten.`,
              '/influencer/rewards'
            )

            // Câți invitați activi are acum cel care invită
            const { count: active } = await admin.from('influencers')
              .select('id', { count: 'exact', head: true })
              .eq('referred_by', referrer.referral_code).eq('referral_bonus_paid', true)
            const n = active || 0
            const left = Math.max(0, MYSTERY_BOX_AT - n)
            await notify(admin, referrer.user_id,
              `🎁 +${REFERRAL_POINTS} puncte: ${first} e acum creator activ!`,
              left > 0
                ? `Ai ${n} ${n === 1 ? 'invitat activ' : 'invitați activi'}. Încă ${left} până la Mystery Box! 📦`
                : `Ai ${n} invitați activi. Mulțumim că aduci creatori pe AddFame!`,
              '/influencer/dashboard'
            )

            // Mystery Box la 50 de invitați activi — o singură dată (marcat în istoricul de puncte)
            if (n >= MYSTERY_BOX_AT) {
              const { data: had } = await admin.from('creator_score_log').select('id').eq('influencer_id', referrer.id).eq('kind', MYSTERY_BOX_KIND).limit(1)
              if (!had?.length) {
                await admin.from('creator_score_log').insert({ influencer_id: referrer.id, points: 0, kind: MYSTERY_BOX_KIND, label: `📦 Mystery Box câștigat — ${MYSTERY_BOX_AT} invitați activi` })
                await notify(admin, referrer.user_id,
                  '📦 Ai câștigat Mystery Box-ul AddFame!',
                  `Ai adus ${MYSTERY_BOX_AT} de creatori activi pe AddFame. Echipa te contactează în curând ca să-ți trimită surpriza! 🎉`,
                  '/influencer/dashboard'
                )
              }
            }
          }
        }
      }
    } catch (e) { console.error('[referral bonus]', e) }

    // Concurs sezonier (Christmas Race etc.): puncte pentru colaborarea finalizată
    try { const { challengeOnCollabDone } = await import('@/lib/challenge-server'); await challengeOnCollabDone(collab.influencers.id, collabId) } catch { }

    // ── Brand Referral Bonus2 (100 RON la prima campanie finalizată) ──────────
    try {
      if (collab.brand_id) {
        const { handleBrandReferralFirstCampaign } = await import('@/lib/brand-referrals-internal')
        await handleBrandReferralFirstCampaign(collab.brand_id)
      }
    } catch (e) { /* brand referral bonus2 fail silently */ }

    // ── Creator Score: colaborare finalizată ─────────────────────────────────
    try {
      if (collab.influencers?.id) {
        let scorePoints = SCORE.COLLAB_COMPLETED
        const scoreLog: { points: number; kind: string; label: string }[] = [
          { points: SCORE.COLLAB_COMPLETED, kind: 'collab_completed', label: 'Colaborare finalizată' },
        ]

        // Bonus viteză: cât timp a trecut de la acceptare până la submitere
        const acceptedAt = collab.created_at ? new Date(collab.created_at) : null
        const submittedAt = collab.deliverable_submitted_at ? new Date(collab.deliverable_submitted_at) : null
        if (acceptedAt && submittedAt) {
          const hoursElapsed = (submittedAt.getTime() - acceptedAt.getTime()) / 3_600_000
          if (hoursElapsed <= 24) { scorePoints += SCORE.PROOF_24H_BONUS; scoreLog.push({ points: SCORE.PROOF_24H_BONUS, kind: 'proof_24h', label: 'Dovadă trimisă în 24h' }) }
          else if (hoursElapsed <= 48) { scorePoints += SCORE.PROOF_48H_BONUS; scoreLog.push({ points: SCORE.PROOF_48H_BONUS, kind: 'proof_48h', label: 'Dovadă trimisă în 48h' }) }
        }

        // Bonus aprobare prima oară (fără respingeri anterioare)
        if (!collab.deliverable_rejected_at) { scorePoints += SCORE.APPROVED_FIRST_TRY; scoreLog.push({ points: SCORE.APPROVED_FIRST_TRY, kind: 'approved_first_try', label: 'Aprobată din prima' }) }

        await awardScore(admin, scoreLog.map(e => ({ ...e, influencerId: collab.influencers.id, collabId: collab.id, campaignId: collab.campaign_id, campaignTitle: collab.campaigns?.title })))

        // Notifică influencerul despre puncte câștigate
        await notify(admin, collab.influencers.user_id,
          `⭐ +${scorePoints} puncte Creator Score!`,
          `Ai câștigat ${scorePoints} puncte pentru colaborarea finalizată cu "${collab.campaigns?.title}".`,
          '/influencer/dashboard'
        )
      }
    } catch (_) { /* score fail silently */ }

    return { success: true, influencerAmount, platformFee }
  } catch (e: any) { return { error: e.message } }
}

// ─── 3. Brand rejects deliverable → KEEP escrow (poate retrimite) ─────────────
export async function rejectDeliverable(collabId: string, reason: string) {
  try {
    const sb = await createClient()
    const admin = createAdminClient()
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return { error: 'Not authenticated' }

    const { data: brand } = await admin.from('brands').select('id, name').eq('user_id', user.id).single()
    if (!brand) return { error: 'Brand not found' }

    const { data: collab } = await admin
      .from('collaborations')
      .select('*, campaigns(title, brand_id), influencers(id, user_id, name, telegram_chat_id)')
      .eq('id', collabId).single()

    if (!collab || collab.campaigns?.brand_id !== brand.id) return { error: 'Not authorized' }

    // Resetează deliverable dar PĂSTREAZĂ escrow-ul activ
    await admin.from('collaborations').update({
      deliverable_rejected_at: new Date().toISOString(),
      deliverable_rejection_reason: reason,
      deliverable_submitted_at: null,
      deliverable_url: null,
    }).eq('id', collabId)

    if (collab.influencers?.user_id) {
      await notify(admin, collab.influencers.user_id,
        '⚠️ Revizuire necesară',
        `${brand.name} a cerut modificări la "${collab.campaigns?.title}". Motiv: ${reason}. Plata (${(collab.reserved_amount || 0).toFixed(2)} RON) rămâne rezervată — retrimite dovada.`,
        '/influencer/collaborations'
      )
    }

    // Telegram notification - respins
    if (collab.influencers?.telegram_chat_id) {
      notifyCollabRejected(
        collab.influencers.telegram_chat_id,
        collab.campaigns?.title || 'campanie',
        reason
      ).catch(() => {})
    }

    // ── Creator Score: penalizare respingere ─────────────────────────────────
    try {
      if (collab.influencers?.id) {
        // Verifică dacă a mai fost respins înainte (respingere consecutivă)
        const wasRejectedBefore = !!collab.deliverable_rejected_at
        const penalty = wasRejectedBefore ? SCORE.REJECTED_CONSECUTIVE : SCORE.REJECTED
        await awardScore(admin, {
          influencerId: collab.influencers.id, points: penalty,
          kind: wasRejectedBefore ? 'rejected_consecutive' : 'rejected',
          label: wasRejectedBefore ? 'A doua respingere consecutivă' : 'Dovadă respinsă',
          collabId: collab.id, campaignId: collab.campaign_id, campaignTitle: collab.campaigns?.title,
        })
      }
    } catch (_) { /* score fail silently */ }

    return { success: true }
  } catch (e: any) { return { error: e.message } }
}

// ─── 4. Brand cancels collaboration → refund escrow ──────────────────────────
export async function cancelCollaboration(collabId: string) {
  try {
    const sb = await createClient()
    const admin = createAdminClient()
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return { error: 'Not authenticated' }

    const { data: brand } = await admin
      .from('brands')
      .select('id, name, credits_reserved')
      .eq('user_id', user.id).single()
    if (!brand) return { error: 'Brand not found' }

    const { data: collab } = await admin
      .from('collaborations')
      .select('*, campaigns(id, title, brand_id, current_influencers, fee_per_influencer), influencers(id, user_id, name, telegram_chat_id)')
      .eq('id', collabId).single()

    if (!collab || collab.campaigns?.brand_id !== brand.id) return { error: 'Not authorized' }
    if (collab.status === 'COMPLETED') return { error: 'Cannot cancel a completed collaboration' }

    // Campaniile cu taxă nu au escrow per influencer → nimic de eliberat
    const reservedAmount = isFeeModelCampaign(collab.campaigns as any) ? 0 : (collab.reserved_amount || 0)
    const wasActive = collab.status === 'ACTIVE'

    // 1. Mark cancelled — atomic: un singur apel poate anula (evită dublă returnare escrow)
    const { data: claimed, error: claimErr } = await admin.from('collaborations').update({
      status: 'CANCELLED',
      reserved_amount: 0,
    }).eq('id', collabId).eq('status', collab.status).select('id')

    if (claimErr) return { error: claimErr.message }
    if (!claimed || claimed.length === 0) return { error: 'Colaborarea a fost deja modificată. Reîncarcă pagina.' }

    // Prețul propus de influencer, blocat la selecție (SQL 31) → înapoi în wallet-ul brandului
    if (Number(collab.pay_reserved) > 0) {
      const { error: rfErr } = await admin.rpc('refund_collab_pay', {
        p_collab_id: collabId,
        p_reason: `Preț influencer returnat (anulare): "${collab.campaigns?.title}" → ${collab.influencers?.name || 'influencer'}`,
      })
      if (rfErr) console.error('[cancelCollaboration] refund_collab_pay', rfErr.message)
    }

    // 2. Eliberează escrow-ul înapoi la brand atomic via RPC (fix race condition)
    if (reservedAmount > 0) {
      await admin.rpc('cancel_collab_escrow', {
        p_brand_id: brand.id,
        p_reserved_amount: reservedAmount,
      })

      await admin.from('brand_transactions').insert({
        brand_id: brand.id,
        type: 'REFUND',
        amount: reservedAmount,
        description: `Escrow eliberat (anulare): "${collab.campaigns?.title}"`,
        status: 'completed',
        collab_id: collabId,
      })
    }

    // FIX Bug #2: decrementează current_influencers dacă colaborarea era ACTIVE
    if (wasActive && collab.campaigns?.id) {
      const currentInf = collab.campaigns?.current_influencers || 0
      await admin.from('campaigns').update({
        current_influencers: Math.max(0, currentInf - 1),
      }).eq('id', collab.campaigns.id)
    }

    // 3. Notify influencer
    if (collab.influencers?.user_id) {
      await notify(admin, collab.influencers.user_id,
        '❌ Colaborare anulată',
        `${brand.name} a anulat colaborarea pentru "${collab.campaigns?.title}". Ne pare rău.`,
        '/influencer/collaborations'
      )
    }

    return { success: true }
  } catch (e: any) { return { error: e.message } }
}

// ─── 5. Brand invites influencer ─────────────────────────────────────────────
export async function inviteInfluencer(influencerId: string, campaignId: string, message?: string) {
  try {
    const sb = await createClient()
    const admin = createAdminClient()
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return { error: 'Not authenticated' }

    const { data: brand } = await admin.from('brands').select('id, name').eq('user_id', user.id).single()
    if (!brand) return { error: 'Brand not found' }

    const { data: campaign } = await admin.from('campaigns').select('id, title, brand_id, budget_per_influencer').eq('id', campaignId).single()
    if (!campaign || campaign.brand_id !== brand.id) return { error: 'Campaign not found' }

    // Piața (România / Republica Moldova): invitațiile nu trec dintr-o piață în alta
    {
      const [{ data: cm }, { data: im }] = await Promise.all([
        admin.from('campaigns').select('market').eq('id', campaignId).maybeSingle(),
        admin.from('influencers').select('market').eq('id', influencerId).maybeSingle(),
      ])
      if (((cm as any)?.market === 'MD' ? 'MD' : 'RO') !== ((im as any)?.market === 'MD' ? 'MD' : 'RO')) {
        return { error: 'Creatorul nu este din aceeași țară cu campania.' }
      }
    }

    const { data: existing } = await admin.from('collaborations')
      .select('id').eq('influencer_id', influencerId).eq('campaign_id', campaignId).maybeSingle()
    if (existing) return { error: 'Already invited or applied' }

    const { data: inf } = await admin.from('influencers').select('id, user_id, name, email').eq('id', influencerId).single()
    if (!inf) return { error: 'Influencer not found' }

    await admin.from('collaborations').insert({
      influencer_id: influencerId,
      campaign_id: campaignId,
      status: 'INVITED',
      message: message || `${brand.name} te-a invitat să colaborezi pe campania "${campaign.title}".`,
    })

    await notify(admin, inf.user_id,
      `🎯 Invitație de la ${brand.name}`,
      `Ai primit o invitație pentru campania "${campaign.title}". Acceptă sau refuză din Colaborări.`,
      '/influencer/collaborations'
    )

    if (inf.email) {
      try { await emailInfluencerInvited(inf.email, inf.name || 'Influencer', brand.name, campaign.title, campaign.budget_per_influencer || undefined) }
      catch (e) { console.error('[Invite email failed]', e) }
    }

    return { success: true }
  } catch (e: any) { return { error: e.message } }
}

// ─── 6. Influencer requests withdrawal ───────────────────────────────────────
export async function requestWithdrawal(amount: number, methodId: string) {
  try {
    const sb = await createClient()
    const admin = createAdminClient()
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return { error: 'Not authenticated' }

    if (WITHDRAWALS_PAUSED) return { error: WITHDRAWALS_PAUSED_MESSAGE }
    if (!amount || amount < 200) return { error: 'Suma minimă de retragere este 200 RON.' }

    const { data: inf } = await admin.from('influencers')
      .select('id, wallet_balance, pending_payout, name, last_payout_at')
      .eq('user_id', user.id).single()
    if (!inf) return { error: 'Influencer not found' }

    // Verificare ciclu 15 zile
    if (inf.last_payout_at) {
      const lastPayout = new Date(inf.last_payout_at)
      const daysSince = Math.floor((Date.now() - lastPayout.getTime()) / (1000 * 60 * 60 * 24))
      if (daysSince < 15) {
        const nextAvailable = new Date(lastPayout.getTime() + 15 * 24 * 60 * 60 * 1000)
        const nextDate = nextAvailable.toLocaleDateString('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' })
        return { error: `Poți retrage o dată la 15 zile. Următoarea retragere disponibilă: ${nextDate}.`, nextAvailableAt: nextAvailable.toISOString() }
      }
    }

    if (amount > (inf.wallet_balance || 0)) {
      return { error: `Sold insuficient. Disponibil: ${(inf.wallet_balance || 0).toLocaleString('ro-RO')} RON` }
    }

    // Fără o metodă de plată completă nu avem unde trimite banii
    const { data: method } = await admin.from('influencer_payment_methods')
      .select('id, type, label, details').eq('id', methodId).eq('user_id', user.id).maybeSingle()
    if (!method) return { error: 'Adaugă o metodă de plată în wallet înainte să retragi banii.' }
    const { methodProblem } = await import('@/lib/payment-methods')
    const problem = methodProblem(method.type, method.details as any)
    if (problem) return { error: `${problem} Completează metoda de plată în wallet, apoi încearcă din nou.` }

    const fee = Math.round(amount * WITHDRAWAL_FEE * 100) / 100
    const netAmount = Math.round((amount - fee) * 100) / 100

    // Debitează wallet atomic via RPC (fix B2 race condition)
    const { data: deductResult } = await admin.rpc('deduct_influencer_wallet', {
      p_influencer_id: inf.id,
      p_amount: amount,
    })
    if (!deductResult?.ok) {
      return { error: `Sold insuficient. Disponibil: ${(deductResult?.available || 0).toLocaleString('ro-RO')} RON` }
    }

    await admin.from('transactions').insert({
      user_id: user.id,
      type: 'PAYOUT',
      amount: -amount,
      description: `Retragere via ${method.label || method.type}${fee > 0 ? ` (net: ${netAmount.toFixed(2)} RON)` : ''}`,
      status: 'pending',
      fee,
      payment_method_id: methodId,
    })

    if (fee > 0) try {
      await admin.from('platform_revenue').insert({
        amount: fee,
        type: 'withdrawal_fee',
        description: `Taxă retragere: ${inf.name}`,
      })
    } catch (_) { }

    await notify(admin, user.id,
      '📤 Cerere de retragere trimisă',
      `Cererea de ${amount.toFixed(2)} RON${fee > 0 ? ` (net: ${netAmount.toFixed(2)} RON)` : ''} a fost înregistrată. Primești banii în cel mult 15 zile lucrătoare.`,
      '/influencer/wallet'
    )

    return { success: true, amount, fee, netAmount }
  } catch (e: any) { return { error: e.message } }
}


export async function applyToCampaign(campaignId: string, message?: string, deliveryAddress?: { name: string; phone: string; address: string; city: string; county: string; postal: string }, offerPrice?: number | string) {
  try {
    const sb = await createClient()
    const admin = createAdminClient()
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return { error: 'Nu ești autentificat. Te rog să te loghezi din nou.' }
    { const limited = await limitAction('apply', user.id, LIMITS.apply); if (limited) return { error: limited } }

    const { data: infRow, error: infErr } = await admin
      .from('influencers')
      .select('id, ' + PROFILE_COLUMNS)
      .eq('user_id', user.id)
      .single()
    const inf = infRow as any

    if (infErr) {
      console.error('[applyToCampaign] influencer fetch error:', infErr)
      return { error: 'Eroare la încărcarea profilului tău: ' + infErr.message }
    }
    if (!inf) return { error: 'Profilul tău de influencer nu a fost găsit. Contactează suportul.' }

    // Profilul complet nu mai e obligatoriu pentru aplicare (17.11.2026)
    // Verificarea identității dezactivată temporar
    // if (!inf.identity_verified) {
    //   return { error: 'Trebuie să îți verifici identitatea înainte de a aplica.', requiresVerification: true }
    // }

    const { data: campaign, error: campErr } = await admin
      .from('campaigns').select('id, status, brand_id, registrations_open, registration_opened_at, registration_deadline_days, auto_accept_influencers, budget_per_influencer, budget, max_influencers, current_influencers, campaign_type, fee_per_influencer, payment_mode').eq('id', campaignId).single()

    if (campErr) {
      console.error('[applyToCampaign] campaign fetch error:', campErr)
      return { error: 'Eroare la încărcarea campaniei: ' + campErr.message }
    }
    if (!campaign) return { error: 'Campania nu a fost găsită' }
    if (campaign.status !== 'ACTIVE') return { error: 'Campania nu mai este activă (status: ' + campaign.status + ')' }

    // Piața (România / Republica Moldova): creatorii aplică doar la campaniile pieței lor.
    // Citire separată și tolerantă: dacă SQL 92 nu a rulat, totul rămâne ca înainte.
    {
      const [{ data: im }, { data: cm }] = await Promise.all([
        admin.from('influencers').select('market').eq('id', inf.id).maybeSingle(),
        admin.from('campaigns').select('market').eq('id', campaignId).maybeSingle(),
      ])
      const infMarket = (im as any)?.market === 'MD' ? 'MD' : 'RO'
      const campMarket = (cm as any)?.market === 'MD' ? 'MD' : 'RO'
      if (infMarket !== campMarket) {
        return { error: campMarket === 'MD'
          ? 'Această campanie este doar pentru creatorii din Republica Moldova.'
          : 'Această campanie este doar pentru creatorii din România.' }
      }
    }

    // „Influencerii propun prețul”: prețul e obligatoriu, iar aplicarea așteaptă mereu selecția brandului
    const isOffer = isOfferCampaign(campaign as any)
    const offer = isOffer ? parseOfferPrice(offerPrice) : null
    if (isOffer && offer === null) return { error: 'Scrie cât ceri pentru această colaborare (în RON, între 1 și 100.000).' }

    if (campaign.registrations_open === false) {
      return { error: 'Înscrierile pentru această campanie sunt închise momentan.' }
    }

    if (campaign.registration_opened_at) {
      const days = campaign.registration_deadline_days || 30
      const expiry = new Date(new Date(campaign.registration_opened_at).getTime() + days * 86400000)
      if (expiry < new Date()) {
        return { error: 'Perioada de înscriere pentru această campanie a expirat.' }
      }
    }

    // Campanie „doar creatori cu Instagram conectat” (SQL 94). Citire tolerantă: fără coloană, regula nu se aplică.
    {
      const { data: rq, error: rqErr } = await admin.from('campaigns').select('require_ig_connected').eq('id', campaignId).maybeSingle()
      if (!rqErr && (rq as any)?.require_ig_connected) {
        const { data: igc } = await admin.from('influencers').select('instagram_connected').eq('id', inf.id).maybeSingle()
        if (!(igc as any)?.instagram_connected) {
          return { error: 'Conectează-ți Instagramul pentru a putea aplica la această campanie.', requiresInstagram: true }
        }
      }
    }

    // Țintirea brandului (categorii / nișe), verificată pe server — nu doar ascunsă în listă.
    // Coloanele pot lipsi până rulează SQL 17: atunci eroarea se ignoră și campania se comportă ca înainte.
    const { data: targeting, error: targetErr } = await admin
      .from('campaigns').select('elig_tiers, elig_niches').eq('id', campaignId).maybeSingle()
    if (!targetErr && hasTargeting(targeting)) {
      const { data: me } = await admin
        .from('influencers')
        .select('niches, platforms, instagram_connected, ig_followers, tt_followers, instagram_followers')
        .eq('id', inf.id).maybeSingle()
      const el = eligibility(targeting, me)
      if (!el.ok) return { error: ELIG_MESSAGE[el.reason!] }
    }

    const { data: existing } = await admin
      .from('collaborations').select('id')
      .eq('campaign_id', campaignId).eq('influencer_id', inf.id).maybeSingle()

    if (existing) return { error: 'Ai aplicat deja la această campanie' }

    // Verifică dacă mai sunt locuri disponibile
    const maxSlots = campaign.max_influencers || 0
    const currentSlots = campaign.current_influencers || 0
    if (maxSlots > 0 && currentSlots >= maxSlots) {
      return { error: 'Campania nu mai are locuri disponibile. Toate sloturile sunt ocupate.' }
    }

    // Dacă auto_accept e activ → intră direct ACTIVE, altfel PENDING (aprobare manuală)
    // Campaniile MANAGED intră mereu PENDING — aprobarea e manuală + necesită call cu echipa
    const isManaged = campaign.campaign_type === 'MANAGED'
    const initialStatus = (!isManaged && !isOffer && campaign.auto_accept_influencers) ? 'ACTIVE' : 'PENDING'

    // ── Fix #4: auto_accept → rezervă escrow înainte de insert ──────────────
    // Campania barter (budget 0) nu necesită rezervare financiară
    const isBarter = campaign.campaign_type === 'BARTER'
    // Modelul nou (taxă per influencer): fără escrow
    const budgetPerInf = isFeeModelCampaign(campaign as any) ? 0 : (campaign.budget_per_influencer
      || (campaign.budget && campaign.max_influencers
        ? Math.round((campaign.budget / campaign.max_influencers) * 100) / 100
        : 0))

    if (initialStatus === 'ACTIVE' && !isBarter && budgetPerInf > 0) {
      const { data: reserveResult } = await admin.rpc('reserve_collab_funds', {
        p_brand_id: campaign.brand_id,
        p_amount: budgetPerInf,
      })
      if (!reserveResult?.ok) {
        return {
          error: `Brandul nu mai are fonduri disponibile pentru această campanie. Încearcă mai târziu.`,
          insufficientFunds: true,
        }
      }
    }

    const { error, data: newCollab } = await admin.from('collaborations').insert({
      campaign_id: campaignId,
      influencer_id: inf.id,
      brand_id: campaign.brand_id,
      status: initialStatus,
      // Salvează suma rezervată dacă auto_accept a rezervat escrow
      reserved_amount: (initialStatus === 'ACTIVE' && !isBarter && budgetPerInf > 0) ? budgetPerInf : null,
      message: message || null,
      ...(isOffer ? { offer_price: offer } : {}),
      delivery_name: deliveryAddress?.name || null,
      delivery_phone: deliveryAddress?.phone || null,
      delivery_address: deliveryAddress?.address || null,
      delivery_city: deliveryAddress?.city || null,
      delivery_county: deliveryAddress?.county || null,
      delivery_postal_code: deliveryAddress?.postal || null,
    }).select('id').single()

    if (error) {
      console.error('[applyToCampaign] insert error:', error)
      // Dacă inserarea eșuează după rezervare, eliberăm fondurile înapoi
      if (initialStatus === 'ACTIVE' && !isBarter && budgetPerInf > 0) {
        await admin.rpc('cancel_collab_escrow', {
          p_brand_id: campaign.brand_id,
          p_reserved_amount: budgetPerInf,
        })
      }
      return { error: 'Nu s-a putut salva aplicația: ' + error.message }
    }
    return { success: true }
  } catch (e: any) {
    console.error('[applyToCampaign] unexpected error:', e)
    return { error: e.message || 'Eroare necunoscută la aplicare. Te rog încearcă din nou.' }
  }
}
// ─── Prețul propus de influencer (campanii „Influencerii propun prețul”) ──────
// Influencerul își poate schimba prețul cât timp cererea așteaptă selecția brandului.
export async function updateMyOffer(collabId: string, price: number | string) {
  try {
    const sb = await createClient()
    const admin = createAdminClient()
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return { error: 'Nu ești autentificat.' }
    const offer = parseOfferPrice(price)
    if (offer === null) return { error: 'Scrie un preț valid (în RON, între 1 și 100.000).' }

    const { data: inf } = await admin.from('influencers').select('id').eq('user_id', user.id).maybeSingle()
    if (!inf) return { error: 'Profilul tău nu a fost găsit.' }
    const { data: c } = await admin.from('collaborations')
      .select('id, influencer_id, status, campaigns(payment_mode)').eq('id', collabId).maybeSingle()
    if (!c || c.influencer_id !== inf.id) return { error: 'Cererea nu a fost găsită.' }
    if (!isOfferCampaign((c as any).campaigns)) return { error: 'Această campanie are un preț fix.' }
    if (c.status !== 'PENDING') return { error: 'Prețul nu mai poate fi schimbat după selecție.' }

    const { data: upd, error } = await admin.from('collaborations')
      .update({ offer_price: offer }).eq('id', collabId).eq('status', 'PENDING').select('id')
    if (error) return { error: error.message }
    if (!upd || upd.length === 0) return { error: 'Prețul nu mai poate fi schimbat după selecție.' }
    return { success: true, price: offer }
  } catch (e: any) { return { error: e.message } }
}

// Invitație într-o campanie „Influencerii propun prețul”: influencerul acceptă cu prețul lui → cerere în așteptare
// (brandul îl selectează apoi din Cereri, cu plata prețului).
export async function acceptInviteWithOffer(collabId: string, price: number | string) {
  try {
    const sb = await createClient()
    const admin = createAdminClient()
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return { error: 'Nu ești autentificat.' }
    const offer = parseOfferPrice(price)
    if (offer === null) return { error: 'Scrie cât ceri (în RON, între 1 și 100.000).' }

    const { data: inf } = await admin.from('influencers').select('id').eq('user_id', user.id).maybeSingle()
    if (!inf) return { error: 'Profilul tău nu a fost găsit.' }
    const { data: c } = await admin.from('collaborations')
      .select('id, influencer_id, status, campaigns(id, title, status, payment_mode, registrations_open, brand_id)')
      .eq('id', collabId).maybeSingle()
    const camp = (c as any)?.campaigns
    if (!c || c.influencer_id !== inf.id) return { error: 'Invitația nu a fost găsită.' }
    if (!isOfferCampaign(camp)) return { error: 'Această campanie are un preț fix.' }
    if (!['INVITED', 'PENDING_INFLUENCER'].includes(c.status)) return { error: 'Invitația a fost deja procesată.' }
    if (camp?.status !== 'ACTIVE') return { error: 'Campania nu mai este activă.' }
    if (camp?.registrations_open === false) return { error: 'Înscrierile pentru această campanie sunt închise momentan.' }

    const { data: upd, error } = await admin.from('collaborations')
      .update({ offer_price: offer, status: 'PENDING' })
      .eq('id', collabId).in('status', ['INVITED', 'PENDING_INFLUENCER']).select('id')
    if (error) return { error: error.message }
    if (!upd || upd.length === 0) return { error: 'Invitația a fost deja procesată.' }

    if (camp?.brand_id) {
      const { data: b } = await admin.from('brands').select('user_id').eq('id', camp.brand_id).maybeSingle()
      if (b?.user_id) await notify(admin, b.user_id, '💬 Invitație acceptată, cu preț propus',
        `Un influencer a acceptat invitația pentru "${camp.title}" și cere ${offer.toFixed(2)} RON. Îl poți selecta din Cereri.`,
        '/brand/collaborations')
    }
    return { success: true, price: offer }
  } catch (e: any) { return { error: e.message } }
}

// ─── CHECK-IN CU COD ─────────────────────────────────────────────────────────

export async function checkInWithCode(collaborationId: string, code: string) {
  try {
    const sb = await createClient()
    const admin = createAdminClient()
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return { error: 'Nu ești autentificat.' }

    const { data: inf } = await admin.from('influencers').select('id').eq('user_id', user.id).single()
    if (!inf) return { error: 'Profil influencer negăsit.' }

    // Gaseste colaborarea
    const { data: collab } = await admin
      .from('collaborations')
      .select('id, campaign_id, status, checked_in_at')
      .eq('id', collaborationId)
      .eq('influencer_id', inf.id)
      .single()

    if (!collab) return { error: 'Colaborarea nu a fost găsită.' }
    if (collab.checked_in_at) return { error: 'Ai făcut deja check-in la această campanie.' }
    if (collab.status !== 'ACTIVE') return { error: 'Colaborarea nu este activă.' }

    // Verifica codul din campanie
    const { data: campaign } = await admin
      .from('campaigns')
      .select('checkin_code, delivery_method')
      .eq('id', collab.campaign_id)
      .single()

    if (!campaign) return { error: 'Campania nu a fost găsită.' }
    if (campaign.delivery_method !== 'pickup') return { error: 'Această campanie nu necesită check-in.' }
    if (!campaign.checkin_code) return { error: 'Codul de check-in nu a fost generat încă. Contactează brandul.' }

    const inputCode = code.trim().toUpperCase()
    const validCode = campaign.checkin_code.trim().toUpperCase()

    if (inputCode !== validCode) return { error: 'Cod incorect. Cere codul de la brand.' }

    // Salveaza check-in
    const { error: updateErr } = await admin
      .from('collaborations')
      .update({ checked_in_at: new Date().toISOString() })
      .eq('id', collaborationId)

    if (updateErr) return { error: 'Eroare la salvarea check-in-ului.' }

    return { success: true }
  } catch (e: any) {
    return { error: e.message || 'Eroare necunoscută.' }
  }
}

export async function generateCheckinCode(campaignId: string) {
  try {
    const sb = await createClient()
    const admin = createAdminClient()

    // Verifică că utilizatorul e brand-ul proprietar al campaniei (fix B5)
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return { error: 'Nu ești autentificat.' }

    const { data: brand } = await admin.from('brands').select('id').eq('user_id', user.id).single()
    if (!brand) return { error: 'Profil brand negăsit.' }

    const { data: campaign } = await admin.from('campaigns').select('brand_id').eq('id', campaignId).single()
    if (!campaign || campaign.brand_id !== brand.id) return { error: 'Nu ești autorizat pentru această campanie.' }

    // Cod de 6 caractere alfanumeric fara caractere confuze (0,O,I,1)
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    const code = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')

    const { error } = await admin
      .from('campaigns')
      .update({ checkin_code: code })
      .eq('id', campaignId)

    if (error) return { error: error.message }
    return { success: true, code }
  } catch (e: any) {
    return { error: e.message }
  }
}
