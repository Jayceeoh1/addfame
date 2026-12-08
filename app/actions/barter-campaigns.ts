'use server'

import { saveTimeline } from '@/lib/campaign-timeline'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { chargeCampaignFee } from '@/lib/campaign-fee'
import { haversineDistance, normalizeCity, extractCityFromAddress } from '@/lib/geo-utils'
import { cleanTiers, cleanNiches } from '@/lib/eligibility'
import { limitAction, LIMITS } from '@/lib/rate-limit'
import { saveReviewRequired } from '@/lib/review-required'

export interface CreateBarterCampaignInput {
  offer_type: 'product' | 'service'
  /** Titlul campaniei (ex. „Moș Crăciun vine”); offer_name = ce primește influencerul (ex. „Un fotoliu pentru copii”). */
  campaign_title?: string
  offer_name: string
  offer_value: number
  offer_description?: string
  reservation_required: boolean
  offer_image_url?: string
  offer_image_urls?: string[]
  offer_count: number
  delivery_method: 'pickup' | 'delivery' | 'digital'
  pickup_location_name?: string
  pickup_location_address?: string
  pickup_lat?: number
  pickup_lon?: number
  story_include_instagram: boolean
  story_include_atmosphere: boolean
  story_include_product: boolean
  story_instructions?: string
  auto_accept_influencers: boolean
  // verificarea materialului înainte de postare (SQL 73)
  review_required?: boolean
  // Tasks Instagram
  tasks_stories_count: number
  tasks_include_post: boolean
  tasks_ig_reel?: boolean
  tasks_ig_reel_duration?: number
  tasks_ig_post?: boolean
  tasks_ig_live?: boolean
  tasks_ig_days_online?: number
  // Tasks TikTok
  tasks_tiktok_video?: boolean
  tasks_tiktok_count?: number
  tasks_tt_video?: boolean
  tasks_tt_video_duration?: number
  tasks_tt_live?: boolean
  tasks_tt_duet?: boolean
  tasks_tt_days_online?: number
  // Tasks YouTube
  tasks_youtube_short?: boolean
  tasks_youtube_video?: boolean
  tasks_yt_short?: boolean
  tasks_yt_short_duration?: number
  tasks_yt_video?: boolean
  tasks_yt_video_duration?: number
  tasks_yt_mention?: boolean
  tasks_yt_link_in_desc?: boolean
  // Tasks Facebook
  tasks_facebook_post?: boolean
  tasks_facebook_story?: boolean
  tasks_fb_post?: boolean
  tasks_fb_story?: boolean
  tasks_fb_reel?: boolean
  tasks_fb_share?: boolean
  // Brief & extras
  promotion_link?: string
  promotion_link_placement?: string[]
  required_hashtags?: string[]
  required_caption?: string
  content_tone?: string[]
  key_messages?: string[]
  forbidden_mentions?: string[]
  forbidden_content?: string
  min_days_online?: number
  min_followers_target: number
  elig_tiers?: string[]
  elig_niches?: string[]
  platforms: string[]
  deadline?: string
  /** Zile de înscriere (de la aprobare) și zile de realizare după înscrieri — SQL 77 */
  enroll_days?: number
  work_days?: number
}

// Generează textul deliverables din toate platformele selectate
function buildDeliverables(data: CreateBarterCampaignInput): string {
  const parts: string[] = []
  if (data.tasks_stories_count > 0)
    parts.push(`${data.tasks_stories_count} Instagram Stor${data.tasks_stories_count > 1 ? 'ies' : 'y'}`)
  if (data.tasks_ig_reel)
    parts.push('1 Instagram Reel')
  if (data.tasks_include_post)
    parts.push('1 Instagram Post')
  if (data.tasks_tiktok_video || data.tasks_tt_video)
    parts.push(`${data.tasks_tiktok_count || 1} TikTok Video${(data.tasks_tiktok_count || 1) > 1 ? 's' : ''}`)
  if (data.tasks_youtube_short)
    parts.push('1 YouTube Short')
  if (data.tasks_youtube_video)
    parts.push('1 YouTube Video')
  if (data.tasks_facebook_post)
    parts.push('1 Facebook Post')
  if (data.tasks_facebook_story)
    parts.push('1 Facebook Story')
  return parts.join(' + ') || 'Conținut creat de influencer'
}

/**
 * Țintirea creatorilor (categorii + nișe). Se trimite spre baza de date DOAR când e setată,
 * ca salvarea campaniilor să meargă și înainte de rularea SQL 17 (coloanele noi).
 */
function eligFields(d: { elig_tiers?: unknown; elig_niches?: unknown }, forceClear = false) {
  const tiers = cleanTiers(d?.elig_tiers)
  const niches = cleanNiches(d?.elig_niches)
  const out: Record<string, string[]> = {}
  // forceClear: draftul avea deja țintire; trimitem și listele goale ca brandul s-o poată scoate
  if (tiers.length || forceClear) out.elig_tiers = tiers
  if (niches.length || forceClear) out.elig_niches = niches
  return out
}

export async function createBarterCampaign(data: CreateBarterCampaignInput) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) throw new Error('Sesiune expirată. Te rugăm să te autentifici din nou.')
    { const limited = await limitAction('createCampaign', user.id, LIMITS.createCampaign); if (limited) throw new Error(limited) }

    const { data: brand, error: brandError } = await supabase
      .from('brands').select('id, name, city, credits_balance').eq('user_id', user.id).single()
    if (brandError || !brand) throw new Error('Profilul brandului nu a fost găsit.')

    if (!data.offer_name?.trim()) throw new Error('Numele ofertei este obligatoriu.')
    if (!data.offer_value || data.offer_value <= 0) throw new Error('Valoarea ofertei trebuie să fie mai mare de 0.')
    if (!data.offer_count || data.offer_count < 1) throw new Error('Numărul de influenceri trebuie să fie minim 1.')
    if (!data.delivery_method) throw new Error('Selectează modul de ridicare a ofertei.')
    if (data.delivery_method === 'pickup' && !data.pickup_location_name) throw new Error('Selectează locația de ridicare.')

    // Validare conținut — acceptă orice tip de conținut bifat
    const hasContent = data.tasks_stories_count > 0 ||
      data.tasks_include_post ||
      data.tasks_ig_reel || data.tasks_ig_post || data.tasks_ig_live ||
      data.tasks_tiktok_video || data.tasks_tt_video || data.tasks_tt_live || data.tasks_tt_duet ||
      data.tasks_youtube_short || data.tasks_yt_short ||
      data.tasks_youtube_video || data.tasks_yt_video || data.tasks_yt_mention ||
      data.tasks_facebook_post || data.tasks_fb_post ||
      data.tasks_facebook_story || data.tasks_fb_story ||
      data.tasks_fb_reel || data.tasks_fb_share
    if (!hasContent) throw new Error('Selectează cel puțin un tip de conținut (Story, Postare, Reel, TikTok video, etc.)')

    let campaignCity = ''
    if (data.delivery_method === 'pickup' && data.pickup_location_address) {
      campaignCity = extractCityFromAddress(data.pickup_location_address)
    }
    if (!campaignCity && brand.city) campaignCity = brand.city

    const deadline = data.deadline || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    const offerTypeLabel = data.offer_type === 'product' ? 'Produs gratuit' : 'Serviciu gratuit'
    // Titlul NU include offer_name — doar brandul și tipul ofertei
    // offer_name e afisat separat ca "ce primesti" si poate fi editat liber
    const platformLabel = data.platforms?.length === 1
      ? data.platforms[0].charAt(0) + data.platforms[0].slice(1).toLowerCase()
      : data.platforms?.length > 1 ? 'Multi-platform' : 'Social Media'
    const customTitle = String(data.campaign_title ?? '').replace(/\s+/g, ' ').trim().slice(0, 100)
    const title = customTitle || `[Barter] ${brand.name} — ${offerTypeLabel} (${platformLabel})`

    const { data: campaign, error } = await supabase.from('campaigns').insert({
      brand_id: brand.id, brand_name: brand.name, title,
      description: data.offer_description || `${offerTypeLabel}: ${data.offer_name}`,
      budget: 0, budget_per_influencer: 0, max_influencers: data.offer_count,
      current_influencers: 0,
      platforms: data.platforms?.length ? data.platforms : ['INSTAGRAM'],
      deliverables: buildDeliverables(data),
      deadline, countries: [], niches: [], status: 'DRAFT', // se publică mai jos, după plata taxei
      invited_influencers: [], accepted_influencers: [], declined_influencers: [],
      campaign_type: 'BARTER', offer_type: data.offer_type,
      offer_name: data.offer_name.trim(), offer_value: data.offer_value,
      offer_description: data.offer_description?.trim() || null,
      offer_image_url: data.offer_image_urls?.[0] || data.offer_image_url || null,
      offer_images: data.offer_image_urls?.length ? data.offer_image_urls : (data.offer_image_url ? [data.offer_image_url] : []), offer_count: data.offer_count,
      delivery_method: data.delivery_method,
      pickup_location_name: data.pickup_location_name || null,
      pickup_location_address: data.pickup_location_address || null,
      reservation_required: data.reservation_required,
      auto_accept_influencers: data.auto_accept_influencers,
      story_include_instagram: data.story_include_instagram,
      story_include_atmosphere: data.story_include_atmosphere,
      story_include_product: data.story_include_product,
      story_instructions: data.story_instructions?.trim() || null,
      min_followers_target: data.min_followers_target || 0,
      ...eligFields(data),
      tasks_stories_count: data.tasks_stories_count,
      tasks_include_post: data.tasks_include_post,
      // Instagram
      tasks_ig_reel: data.tasks_ig_reel || false,
      tasks_ig_reel_duration: data.tasks_ig_reel_duration || null,
      tasks_ig_post: data.tasks_ig_post || false,
      tasks_ig_live: data.tasks_ig_live || false,
      tasks_ig_days_online: data.tasks_ig_days_online || 30,
      // TikTok
      tasks_tt_video: data.tasks_tt_video || data.tasks_tiktok_video || false,
      tasks_tt_video_duration: data.tasks_tt_video_duration || null,
      tasks_tt_live: data.tasks_tt_live || false,
      tasks_tt_duet: data.tasks_tt_duet || false,
      tasks_tt_days_online: data.tasks_tt_days_online || 30,
      // YouTube
      tasks_yt_short: data.tasks_yt_short || data.tasks_youtube_short || false,
      tasks_yt_short_duration: data.tasks_yt_short_duration || null,
      tasks_yt_video: data.tasks_yt_video || data.tasks_youtube_video || false,
      tasks_yt_video_duration: data.tasks_yt_video_duration || null,
      tasks_yt_mention: data.tasks_yt_mention || false,
      tasks_yt_link_in_desc: data.tasks_yt_link_in_desc || false,
      // Facebook
      tasks_fb_post: data.tasks_fb_post || data.tasks_facebook_post || false,
      tasks_fb_story: data.tasks_fb_story || data.tasks_facebook_story || false,
      tasks_fb_reel: data.tasks_fb_reel || false,
      tasks_fb_share: data.tasks_fb_share || false,
      // Brief & extras
      promotion_link: data.promotion_link?.trim() || null,
      promotion_link_placement: data.promotion_link_placement || [],
      required_hashtags: data.required_hashtags || [],
      required_caption: data.required_caption?.trim() || null,
      content_tone: data.content_tone || [],
      key_messages: data.key_messages || [],
      forbidden_mentions: data.forbidden_mentions || [],
      forbidden_content: data.forbidden_content?.trim() || null,
      min_days_online: data.min_days_online || 30,
      city: campaignCity || null,
      latitude: data.pickup_lat || null,
      longitude: data.pickup_lon || null,
    }).select().single()

    if (error) throw new Error(`Eroare la salvare: ${error.message}`)
    await saveReviewRequired(supabase, campaign.id, data.review_required)
    await saveTimeline(supabase, campaign.id, data.enroll_days, data.work_days)

    // ── Taxa per influencer (nr. influenceri × preț) → trimite spre aprobare ──
    // Dacă soldul nu ajunge, campania rămâne salvată ca draft.
    const charge = await chargeCampaignFee(campaign.id, brand.id, data.offer_count)
    revalidatePath('/brand/campaigns')
    revalidatePath('/brand/wallet')
    if (!charge.ok) {
      return {
        success: false,
        error: charge.error,
        insufficientCredits: !!charge.insufficientFunds,
        savedAsDraft: true,
        campaignId: campaign.id,
        required: charge.required,
        available: charge.available,
      }
    }
    return { success: true, campaign, feeCharged: charge.total }
  } catch (err: any) {
    return { success: false, error: err.message || 'Eroare necunoscută. Încearcă din nou.' }
  }
}

// ─── Salvează campanie ca draft (fără taxă, fără validări stricte) ───────────
export async function saveDraftBarterCampaign(data: Partial<CreateBarterCampaignInput>, existingId?: string) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) throw new Error('Sesiune expirată. Te rugăm să te autentifici din nou.')

    const { data: brand, error: brandError } = await supabase
      .from('brands').select('id, name, city').eq('user_id', user.id).single()
    if (brandError || !brand) throw new Error('Profilul brandului nu a fost găsit.')

    let existingRow: any = null
    // Dacă există un draft, verificăm că aparține acestui brand
    if (existingId) {
      const { data: existing } = await supabase
        .from('campaigns').select('*').eq('id', existingId).single()
      if (!existing || existing.brand_id !== brand.id) throw new Error('Draft invalid.')
      existingRow = existing
      if (!['DRAFT', 'REJECTED'].includes(existing.status)) throw new Error('Campania nu mai este draft.')
    }

    const offerTypeLabel = data.offer_type === 'service' ? 'Serviciu gratuit' : 'Produs gratuit'
    const platformLabel = data.platforms?.length === 1
      ? data.platforms[0].charAt(0) + data.platforms[0].slice(1).toLowerCase()
      : data.platforms?.length && data.platforms.length > 1 ? 'Multi-platform' : 'Social Media'
    const customTitle = String((data as any).campaign_title ?? '').replace(/\s+/g, ' ').trim().slice(0, 100)
    const title = customTitle || (data.offer_name
      ? `[Barter] ${brand.name} — ${offerTypeLabel} (${platformLabel})`
      : `[Draft] ${brand.name} — campanie nouă`)

    const deadline = data.deadline || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

    let campaignCity = ''
    if (data.delivery_method === 'pickup' && data.pickup_location_address) {
      campaignCity = extractCityFromAddress(data.pickup_location_address)
    }
    if (!campaignCity && brand.city) campaignCity = brand.city

    const payload = {
      brand_id: brand.id, brand_name: brand.name,
      title,
      description: data.offer_description || (data.offer_name ? `${offerTypeLabel}: ${data.offer_name}` : null),
      budget: 0, budget_per_influencer: 0,
      max_influencers: data.offer_count || 1,
      current_influencers: 0,
      platforms: data.platforms?.length ? data.platforms : ['INSTAGRAM'],
      deliverables: buildDeliverables(data as CreateBarterCampaignInput),
      deadline, countries: [], niches: [],
      status: 'DRAFT',
      campaign_type: 'BARTER',
      offer_type: data.offer_type || 'product',
      offer_name: data.offer_name?.trim() || null,
      offer_value: data.offer_value || 0,
      offer_description: data.offer_description?.trim() || null,
      offer_image_url: data.offer_image_urls?.[0] || data.offer_image_url || null,
      offer_images: data.offer_image_urls?.length ? data.offer_image_urls : (data.offer_image_url ? [data.offer_image_url] : []),
      offer_count: data.offer_count || 1,
      delivery_method: data.delivery_method || 'delivery',
      pickup_location_name: data.pickup_location_name || null,
      pickup_location_address: data.pickup_location_address || null,
      reservation_required: data.reservation_required || false,
      auto_accept_influencers: data.auto_accept_influencers || false,
      story_include_instagram: data.story_include_instagram || false,
      story_include_atmosphere: data.story_include_atmosphere || false,
      story_include_product: data.story_include_product || false,
      story_instructions: data.story_instructions?.trim() || null,
      min_followers_target: data.min_followers_target || 0,
      ...eligFields(data, !!((existingRow as any)?.elig_tiers?.length || (existingRow as any)?.elig_niches?.length)),
      tasks_stories_count: data.tasks_stories_count || 0,
      tasks_include_post: data.tasks_include_post || false,
      tasks_ig_reel: data.tasks_ig_reel || false,
      tasks_ig_reel_duration: data.tasks_ig_reel_duration || null,
      tasks_ig_post: data.tasks_ig_post || false,
      tasks_ig_live: data.tasks_ig_live || false,
      tasks_ig_days_online: data.tasks_ig_days_online || 30,
      tasks_tt_video: data.tasks_tt_video || data.tasks_tiktok_video || false,
      tasks_tt_video_duration: data.tasks_tt_video_duration || null,
      tasks_tt_live: data.tasks_tt_live || false,
      tasks_tt_duet: data.tasks_tt_duet || false,
      tasks_tt_days_online: data.tasks_tt_days_online || 30,
      tasks_yt_short: data.tasks_yt_short || data.tasks_youtube_short || false,
      tasks_yt_short_duration: data.tasks_yt_short_duration || null,
      tasks_yt_video: data.tasks_yt_video || data.tasks_youtube_video || false,
      tasks_yt_video_duration: data.tasks_yt_video_duration || null,
      tasks_yt_mention: data.tasks_yt_mention || false,
      tasks_yt_link_in_desc: data.tasks_yt_link_in_desc || false,
      tasks_fb_post: data.tasks_fb_post || data.tasks_facebook_post || false,
      tasks_fb_story: data.tasks_fb_story || data.tasks_facebook_story || false,
      tasks_fb_reel: data.tasks_fb_reel || false,
      tasks_fb_share: data.tasks_fb_share || false,
      promotion_link: data.promotion_link?.trim() || null,
      promotion_link_placement: data.promotion_link_placement || [],
      required_hashtags: data.required_hashtags || [],
      required_caption: data.required_caption?.trim() || null,
      content_tone: data.content_tone || [],
      key_messages: data.key_messages || [],
      forbidden_mentions: data.forbidden_mentions || [],
      forbidden_content: data.forbidden_content?.trim() || null,
      min_days_online: data.min_days_online || 30,
      city: campaignCity || null,
      latitude: data.pickup_lat || null,
      longitude: data.pickup_lon || null,
      invited_influencers: [], accepted_influencers: [], declined_influencers: [],
    }

    let campaignId = existingId
    if (existingId) {
      // Doar draft-urile (sau campaniile respinse) se pot rescrie ca draft —
      // o campanie deja trimisă/plătită nu se readuce în draft de aici
      const { data: updated, error } = await supabase.from('campaigns').update(payload)
        .eq('id', existingId).in('status', ['DRAFT', 'REJECTED']).select('id')
      if (error) throw new Error(`Eroare la salvare draft: ${error.message}`)
      if (!updated || updated.length === 0) throw new Error('Campania nu mai este draft și nu poate fi modificată de aici.')
    } else {
      const { data: inserted, error } = await supabase.from('campaigns').insert(payload).select('id').single()
      if (error) throw new Error(`Eroare la creare draft: ${error.message}`)
      campaignId = inserted.id
    }
    await saveReviewRequired(supabase, campaignId, data.review_required)
    await saveTimeline(supabase, campaignId, (data as any).enroll_days, (data as any).work_days)

    revalidatePath('/brand/campaigns')
    return { success: true, campaignId }
  } catch (err: any) {
    return { success: false, error: err.message || 'Eroare la salvare draft.' }
  }
}

// ─── Publică un draft existent (validează + încasează taxa per influencer) ───
export async function publishBarterDraft(campaignId: string) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) throw new Error('Sesiune expirată. Te rugăm să te autentifici din nou.')
    { const limited = await limitAction('createCampaign', user.id, LIMITS.createCampaign); if (limited) throw new Error(limited) }

    const { data: brand, error: brandError } = await supabase
      .from('brands').select('id, name, credits_balance').eq('user_id', user.id).single()
    if (brandError || !brand) throw new Error('Profilul brandului nu a fost găsit.')

    const { data: campaign, error: campError } = await supabase
      .from('campaigns').select('*').eq('id', campaignId).single()
    if (campError || !campaign) throw new Error('Campania nu a fost găsită.')
    if (campaign.brand_id !== brand.id) throw new Error('Nu ai permisiunea de a publica această campanie.')
    if (!['DRAFT', 'REJECTED'].includes(campaign.status)) throw new Error('Campania nu mai este în stare de draft.')

    // Validări complete
    if (!campaign.offer_name?.trim()) throw new Error('Numele ofertei este obligatoriu.')
    if (!campaign.offer_value || campaign.offer_value <= 0) throw new Error('Valoarea ofertei trebuie să fie mai mare de 0.')
    if (!campaign.offer_count || campaign.offer_count < 1) throw new Error('Numărul de influenceri trebuie să fie minim 1.')
    if (!campaign.delivery_method) throw new Error('Selectează modul de ridicare a ofertei.')
    if (campaign.delivery_method === 'pickup' && !campaign.pickup_location_name) throw new Error('Selectează locația de ridicare.')

    const hasContent = campaign.tasks_stories_count > 0 || campaign.tasks_include_post ||
      campaign.tasks_ig_reel || campaign.tasks_ig_post || campaign.tasks_ig_live ||
      campaign.tasks_tt_video || campaign.tasks_tt_live || campaign.tasks_tt_duet ||
      campaign.tasks_yt_short || campaign.tasks_yt_video || campaign.tasks_yt_mention ||
      campaign.tasks_fb_post || campaign.tasks_fb_story || campaign.tasks_fb_reel || campaign.tasks_fb_share
    if (!hasContent) throw new Error('Selectează cel puțin un tip de conținut.')

    // Taxa per influencer (nr. influenceri × preț) — atomic; publică doar dacă plata reușește
    const charge = await chargeCampaignFee(campaignId, brand.id, campaign.offer_count || campaign.max_influencers || 1)
    if (!charge.ok) {
      return {
        success: false,
        error: charge.error,
        insufficientCredits: !!charge.insufficientFunds,
        savedAsDraft: true,
        campaignId,
        required: charge.required,
        available: charge.available,
      }
    }

    revalidatePath('/brand/campaigns')
    revalidatePath('/brand/wallet')
    return { success: true, campaignId, feeCharged: charge.total }
  } catch (err: any) {
    return { success: false, error: err.message || 'Eroare la publicare.' }
  }
}

// ─── Duplică o campanie barter ca draft nou ──────────────────────────────────
export async function duplicateBarterCampaign(campaignId: string) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) throw new Error('Sesiune expirată.')

    const { data: brand } = await supabase
      .from('brands').select('id, name, city').eq('user_id', user.id).single()
    if (!brand) throw new Error('Profilul brandului nu a fost găsit.')

    const { data: src } = await supabase
      .from('campaigns').select('*').eq('id', campaignId).single()
    if (!src) throw new Error('Campania sursă nu a fost găsită.')
    if (src.brand_id !== brand.id) throw new Error('Nu ai permisiunea de a duplica această campanie.')

    const deadline = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

    const { data: newCamp, error } = await supabase.from('campaigns').insert({
      brand_id: brand.id,
      brand_name: brand.name,
      title: `${src.title} (copie)`,
      description: src.description,
      budget: 0,
      budget_per_influencer: 0,
      max_influencers: src.max_influencers,
      current_influencers: 0,
      platforms: src.platforms,
      deliverables: src.deliverables,
      deadline,
      countries: src.countries || [],
      niches: src.niches || [],
      status: 'DRAFT',
      campaign_type: src.campaign_type,
      offer_type: src.offer_type,
      offer_name: src.offer_name,
      offer_value: src.offer_value,
      offer_description: src.offer_description,
      offer_image_url: src.offer_image_url,
      offer_images: src.offer_images || (src.offer_image_url ? [src.offer_image_url] : []),
      offer_count: src.offer_count,
      delivery_method: src.delivery_method,
      pickup_location_name: src.pickup_location_name,
      pickup_location_address: src.pickup_location_address,
      reservation_required: src.reservation_required,
      auto_accept_influencers: src.auto_accept_influencers,
      story_include_instagram: src.story_include_instagram,
      story_include_atmosphere: src.story_include_atmosphere,
      story_include_product: src.story_include_product,
      story_instructions: src.story_instructions,
      min_followers_target: src.min_followers_target,
      ...eligFields(src),
      tasks_stories_count: src.tasks_stories_count,
      tasks_include_post: src.tasks_include_post,
      tasks_ig_reel: src.tasks_ig_reel,
      tasks_ig_reel_duration: src.tasks_ig_reel_duration,
      tasks_ig_post: src.tasks_ig_post,
      tasks_ig_live: src.tasks_ig_live,
      tasks_ig_days_online: src.tasks_ig_days_online,
      tasks_tt_video: src.tasks_tt_video,
      tasks_tt_video_duration: src.tasks_tt_video_duration,
      tasks_tt_live: src.tasks_tt_live,
      tasks_tt_duet: src.tasks_tt_duet,
      tasks_tt_days_online: src.tasks_tt_days_online,
      tasks_yt_short: src.tasks_yt_short,
      tasks_yt_short_duration: src.tasks_yt_short_duration,
      tasks_yt_video: src.tasks_yt_video,
      tasks_yt_video_duration: src.tasks_yt_video_duration,
      tasks_yt_mention: src.tasks_yt_mention,
      tasks_yt_link_in_desc: src.tasks_yt_link_in_desc,
      tasks_fb_post: src.tasks_fb_post,
      tasks_fb_story: src.tasks_fb_story,
      tasks_fb_reel: src.tasks_fb_reel,
      tasks_fb_share: src.tasks_fb_share,
      promotion_link: src.promotion_link,
      promotion_link_placement: src.promotion_link_placement,
      required_hashtags: src.required_hashtags,
      required_caption: src.required_caption,
      content_tone: src.content_tone,
      key_messages: src.key_messages,
      forbidden_mentions: src.forbidden_mentions,
      forbidden_content: src.forbidden_content,
      min_days_online: src.min_days_online,
      city: src.city,
      latitude: src.latitude,
      longitude: src.longitude,
      invited_influencers: [],
      accepted_influencers: [],
      declined_influencers: [],
    }).select('id').single()

    if (error) throw new Error(`Eroare la duplicare: ${error.message}`)
    await saveReviewRequired(supabase, newCamp.id, (src as any).review_required ?? null)

    revalidatePath('/brand/campaigns')
    return { success: true, campaignId: newCamp.id }
  } catch (err: any) {
    return { success: false, error: err.message || 'Eroare la duplicare.' }
  }
}

export async function getBarterCampaignsForInfluencer() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { campaigns: [], city: null }

    const { data: influencer } = await supabase
      .from('influencers')
      .select('city, latitude, longitude, ig_followers, tt_followers')
      .eq('user_id', user.id).single()

    const followerCount = (influencer?.ig_followers || 0) + (influencer?.tt_followers || 0)
    const infLat = influencer?.latitude
    const infLon = influencer?.longitude
    const influencerCity = influencer?.city ? normalizeCity(influencer.city) : null

    const { data: campaigns, error } = await supabase
      .from('campaigns').select('*')
      .eq('campaign_type', 'BARTER').eq('status', 'ACTIVE')
      .order('created_at', { ascending: false })
    if (error) throw error

    const MAX_KM = 50

    const filtered = (campaigns || []).filter(c => {
      if (c.min_followers_target > 0 && followerCount < c.min_followers_target) return false
      if (!influencerCity && !infLat) return false
      if (!c.city && !c.latitude) return true
      if (infLat && infLon && c.latitude && c.longitude) {
        return haversineDistance(infLat, infLon, c.latitude, c.longitude) <= MAX_KM
      }
      if (influencerCity && c.city) {
        const campCity = normalizeCity(c.city)
        return campCity.includes(influencerCity) || influencerCity.includes(campCity)
      }
      return false
    })

    if (infLat && infLon) {
      filtered.sort((a, b) => {
        const dA = (a.latitude && a.longitude) ? haversineDistance(infLat, infLon, a.latitude, a.longitude) : 9999
        const dB = (b.latitude && b.longitude) ? haversineDistance(infLat, infLon, b.latitude, b.longitude) : 9999
        return dA - dB
      })
    }

    return { campaigns: filtered, city: influencer?.city || null }
  } catch (err: any) {
    return { campaigns: [], city: null, error: err.message }
  }
}
