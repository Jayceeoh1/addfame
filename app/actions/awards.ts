'use server'
// Votare publică („Creatorul anului”): pagina publică /vot, confirmarea pe email și Admin → Votare.
// Votanții nu au cont: email (doar furnizori mari, normalizat) + telefon RO/MD, confirmat printr-un link pe email.
// Datele votanților stau doar pe server (tabele fără acces din browser, SQL 93).
import { createHash, randomBytes } from 'crypto'
import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdmin } from '@/lib/supabase/verify-admin'
import { rateLimit, getClientIP } from '@/lib/rate-limit'
import { sendEmail } from '@/lib/email'
import { checkVoteEmail, checkVotePhone, awardOpen } from '@/lib/vote-rules'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://addfame.ro'
const TOKEN_TTL_MS = 60 * 60 * 1000 // linkul de confirmare e valabil o oră
const sha = (s: string) => createHash('sha256').update(s).digest('hex')
const AWARD_COLS = 'id, slug, title, intro, ends_at, enabled, show_results, prizes, rules_url, announced_nominees_at, announced_all_at'

async function currentAward(admin: ReturnType<typeof createAdminClient>, slug?: string) {
  let q = admin.from('awards').select(AWARD_COLS)
  q = slug ? q.eq('slug', slug) : q.eq('enabled', true).order('ends_at', { ascending: false }).limit(1)
  const { data } = await q
  return (data || [])[0] as any || null
}

async function nomineesOf(admin: ReturnType<typeof createAdminClient>, awardId: string) {
  const { data: noms } = await admin.from('award_nominees').select('id, influencer_id, position').eq('award_id', awardId).order('position')
  const ids = (noms || []).map(n => n.influencer_id)
  const { data: infs } = ids.length
    ? await admin.from('influencers').select('id, name, slug, avatar, niches').in('id', ids)
    : { data: [] as any[] }
  const byId = new Map((infs || []).map((i: any) => [i.id, i]))
  return (noms || []).map(n => {
    const i: any = byId.get(n.influencer_id) || {}
    return { id: n.id, influencerId: n.influencer_id, name: i.name || 'Creator', slug: i.slug || null, avatar: i.avatar || null, niche: (i.niches || [])[0] || null }
  })
}

async function tally(admin: ReturnType<typeof createAdminClient>, awardId: string) {
  // Numărăm direct în baza de date, câte un COUNT pe nominalizat. (Înainte citeam voturile pe pagini de câte 1000
  // fără ordine fixă: peste 1000 de voturi, paginile se suprapuneau și cifrele se schimbau la fiecare refresh.)
  const counts: Record<string, number> = {}
  const { data: noms } = await admin.from('award_nominees').select('id').eq('award_id', awardId)
  await Promise.all((noms || []).map(async (n: any) => {
    const { count } = await admin.from('award_votes').select('id', { count: 'exact', head: true })
      .eq('award_id', awardId).eq('nominee_id', n.id).eq('status', 'confirmed')
    if (count) counts[n.id] = count
  }))
  return counts
}

// ─── Public ──────────────────────────────────────────────────────────────────

/** Pagina /vot (și /vot/<slug-creator>): votarea activă, nominalizații și, dacă adminul a ales, scorurile. */
export async function getAwardPage(nomineeSlug?: string) {
  try {
    const admin = createAdminClient()
    const award = await currentAward(admin)
    if (!award) return { award: null as null }
    const nominees = await nomineesOf(admin, award.id)
    let votes: Record<string, number> | null = null
    if (award.show_results) {
      const counts = await tally(admin, award.id)
      const total = Object.values(counts).reduce((a, b) => a + b, 0)
      votes = Object.fromEntries(nominees.map(n => [n.id, total ? Math.round((counts[n.id] || 0) * 100 / total) : 0]))
    }
    const pre = nomineeSlug ? nominees.find(n => n.slug && n.slug.toLowerCase() === nomineeSlug.toLowerCase()) : null
    return {
      award: { id: award.id, title: award.title, intro: award.intro, endsAt: award.ends_at, open: awardOpen(award), showResults: !!award.show_results, prizes: award.prizes || [], rulesUrl: award.rules_url },
      nominees: nominees.map(n => ({ id: n.id, name: n.name, slug: n.slug, avatar: n.avatar, niche: n.niche, pct: votes ? votes[n.id] ?? 0 : null })),
      preselect: pre?.id || null,
    }
  } catch (e: any) {
    console.error('[awards page]', e)
    return { award: null as null, error: 'Nu am putut încărca votarea.' }
  }
}

/** Pasul 1: email + telefon → trimitem linkul de confirmare. Votul nu contează până nu e confirmat. */
export async function requestAwardVote(input: { awardId: string; nomineeId: string; email: string; phone: string; agree: boolean; website?: string }) {
  try {
    if (input.website) return { ok: true as const } // capcană pentru roboți: câmp ascuns, completat doar de scripturi
    if (!input.agree) return { error: 'Bifează acordul cu regulamentul ca să poți vota.' }
    const em = checkVoteEmail(input.email); if ('error' in em) return { error: em.error }
    const ph = checkVotePhone(input.phone); if ('error' in ph) return { error: ph.error }

    const ip = await getClientIP()
    const ua = ((await headers()).get('user-agent') || '').slice(0, 300)
    // limite: pe rețea (familie, birou) generoasă, pe email/telefon strictă
    for (const [key, max, win] of [[`vote-ip:${ip}`, 8, 3600], [`vote-em:${em.norm}`, 3, 3600], [`vote-ph:${ph.norm}`, 3, 3600]] as const) {
      const r = await rateLimit(key, { maxRequests: max, windowMs: win * 1000, blockMs: win * 1000 })
      if (!r.ok) return { error: 'Prea multe încercări. Încearcă din nou peste o oră.' }
    }

    const admin = createAdminClient()
    const { data: award } = await admin.from('awards').select('id, title, enabled, ends_at').eq('id', input.awardId).maybeSingle()
    if (!award || !awardOpen(award)) return { error: 'Votarea nu este deschisă.' }
    const { data: nom } = await admin.from('award_nominees').select('id, influencer_id').eq('id', input.nomineeId).eq('award_id', award.id).maybeSingle()
    if (!nom) return { error: 'Nominalizatul nu a fost găsit.' }

    const [{ count: byEmail }, { count: byPhone }] = await Promise.all([
      admin.from('award_votes').select('id', { count: 'exact', head: true }).eq('award_id', award.id).eq('status', 'confirmed').eq('email_norm', em.norm),
      admin.from('award_votes').select('id', { count: 'exact', head: true }).eq('award_id', award.id).eq('status', 'confirmed').eq('phone_norm', ph.norm),
    ])
    if ((byEmail || 0) + (byPhone || 0) > 0) return { error: 'Cu acest email sau număr de telefon s-a votat deja. Fiecare persoană poate vota o singură dată.' }

    const token = randomBytes(32).toString('base64url')
    const row = { award_id: award.id, nominee_id: nom.id, email: em.email, email_norm: em.norm, phone_norm: ph.norm, ip, user_agent: ua, token_hash: sha(token), status: 'pending', created_at: new Date().toISOString() }
    // o singură cerere în așteptare per email: o nouă cerere o înlocuiește pe cea veche
    await admin.from('award_votes').update({ status: 'void', void_reason: 'replaced', token_hash: null })
      .eq('award_id', award.id).eq('email_norm', em.norm).eq('status', 'pending')
    const { error: insErr } = await admin.from('award_votes').insert(row)
    if (insErr) { console.error('[awards vote insert]', insErr.message); return { error: 'Nu am putut înregistra cererea. Încearcă din nou.' } }

    const { data: inf } = await admin.from('influencers').select('name').eq('id', nom.influencer_id).maybeSingle()
    const name = String(inf?.name || 'creatorul ales')
    const link = `${APP_URL}/vot/confirma?t=${token}`
    const sent = await sendEmail(em.email, `Confirmă votul pentru ${name}`, `<!DOCTYPE html><html><body style="margin:0;background:#f6f5fb;font-family:Arial,sans-serif;color:#17162a">
<div style="max-width:480px;margin:32px auto;background:#fff;border-radius:18px;padding:32px;border:1px solid #e6e3f2">
<p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#4b3bd6">${escapeHtml(award.title)}</p>
<h1 style="margin:0 0 12px;font-size:22px">Mai ai un singur pas</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#4d4a63">Apasă butonul ca să confirmi votul pentru <b>${escapeHtml(name)}</b>. Linkul este valabil o oră.</p>
<a href="${link}" style="display:inline-block;padding:14px 26px;background:#4b3bd6;color:#fff;text-decoration:none;border-radius:12px;font-weight:700">Confirmă votul</a>
<p style="margin:22px 0 0;font-size:12px;line-height:1.5;color:#6b6880">Dacă nu ai votat tu, ignoră acest email: fără confirmare, votul nu se numără.</p>
</div></body></html>`)
    if (!sent.ok) return { error: 'Nu am putut trimite emailul de confirmare. Încearcă din nou în câteva minute.' }
    return { ok: true as const }
  } catch (e: any) {
    console.error('[awards request]', e)
    return { error: 'A apărut o eroare. Încearcă din nou.' }
  }
}

/** Pasul 2: linkul din email. Votul devine definitiv; indexurile unice din SQL 93 opresc al doilea vot. */
export async function confirmAwardVote(token: string) {
  try {
    if (!token || token.length < 20) return { error: 'Linkul nu este valid.' }
    const admin = createAdminClient()
    const { data: v } = await admin.from('award_votes').select('id, award_id, nominee_id, status, created_at').eq('token_hash', sha(token)).maybeSingle()
    if (!v) return { error: 'Linkul nu mai este valid. Dacă ai cerut mai multe linkuri, folosește-l pe ultimul.' }
    const name = await nomineeName(admin, v.nominee_id)
    const ids = { awardId: v.award_id as string, nomineeId: v.nominee_id as string }
    if (v.status === 'confirmed') return { ok: true as const, already: true, name, ...ids }
    if (v.status !== 'pending') return { error: 'Linkul nu mai este valid.' }
    if (Date.now() - new Date(v.created_at).getTime() > TOKEN_TTL_MS) return { error: 'Linkul a expirat. Votează din nou și confirmă în cel mult o oră.' }
    const { data: award } = await admin.from('awards').select('enabled, ends_at').eq('id', v.award_id).maybeSingle()
    if (!award || !awardOpen(award)) return { error: 'Votarea s-a încheiat.' }

    const { data: upd, error } = await admin.from('award_votes')
      .update({ status: 'confirmed', confirmed_at: new Date().toISOString() })
      .eq('id', v.id).eq('status', 'pending').select('id')
    if (error) {
      // 23505: emailul sau telefonul au deja un vot confirmat
      await admin.from('award_votes').update({ status: 'void', void_reason: 'duplicate' }).eq('id', v.id).eq('status', 'pending')
      if (error.code === '23505') return { error: 'Cu acest email sau număr de telefon s-a votat deja.' }
      console.error('[awards confirm]', error.message)
      return { error: 'Nu am putut confirma votul. Încearcă din nou.' }
    }
    if (!upd?.length) return { ok: true as const, already: true, name, ...ids }
    return { ok: true as const, name, ...ids }
  } catch (e: any) {
    console.error('[awards confirm]', e)
    return { error: 'A apărut o eroare. Încearcă din nou.' }
  }
}

async function nomineeName(admin: ReturnType<typeof createAdminClient>, nomineeId: string) {
  const { data: n } = await admin.from('award_nominees').select('influencer_id').eq('id', nomineeId).maybeSingle()
  if (!n) return null
  const { data: i } = await admin.from('influencers').select('name, slug').eq('id', n.influencer_id).maybeSingle()
  return { name: i?.name || 'creator', slug: i?.slug || null }
}

function escapeHtml(s: string) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
}

/** Pentru dashboardul creatorului: votarea activă și, dacă e nominalizat, linkul lui personal. */
export async function getMyNomination() {
  try {
    const admin = createAdminClient()
    const award = await currentAward(admin)
    if (!award || !awardOpen(award)) return null
    const base = { title: award.title as string, endsAt: award.ends_at as string, nominee: false, link: `${APP_URL}/vot` }
    const { createClient } = await import('@/lib/supabase/server')
    const sb = await createClient()
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return base
    const { data: inf } = await admin.from('influencers').select('id, slug').eq('user_id', user.id).maybeSingle()
    if (!inf) return base
    const { data: nom } = await admin.from('award_nominees').select('id').eq('award_id', award.id).eq('influencer_id', inf.id).maybeSingle()
    if (!nom) return base
    return { ...base, nominee: true, link: inf.slug ? `${APP_URL}/vot/${inf.slug}` : base.link }
  } catch { return null }
}

// ─── Admin ───────────────────────────────────────────────────────────────────

export async function adminGetAwards() {
  const auth = await requireAdmin(); if ('error' in auth) return auth
  const admin = createAdminClient()
  const { data, error } = await admin.from('awards').select(AWARD_COLS).order('created_at', { ascending: false })
  if (error) return { error: error.code === '42P01' ? 'Rulează întâi SQL 93 (votare).' : error.message }
  return { success: true as const, awards: data || [] }
}

export async function adminSaveAward(a: { id: string; title: string; intro: string; ends_at: string; enabled: boolean; show_results: boolean; prizes: any[]; rules_url: string }) {
  const auth = await requireAdmin(); if ('error' in auth) return auth
  if (!a.title?.trim() || !a.ends_at) return { error: 'Titlul și data de încheiere sunt obligatorii.' }
  const admin = createAdminClient()
  const { error } = await admin.from('awards').update({
    title: a.title.trim(), intro: a.intro?.trim() || null, ends_at: new Date(a.ends_at).toISOString(),
    enabled: !!a.enabled, show_results: !!a.show_results, prizes: Array.isArray(a.prizes) ? a.prizes : [],
    rules_url: a.rules_url?.trim() || null, updated_at: new Date().toISOString(),
  }).eq('id', a.id)
  if (error) return { error: error.message }
  return { success: true as const }
}

export async function adminSearchCreators(q: string) {
  const auth = await requireAdmin(); if ('error' in auth) return auth
  const term = String(q || '').trim().replace(/[%,()]/g, ' ')
  if (term.length < 2) return { success: true as const, creators: [] }
  const admin = createAdminClient()
  const { data } = await admin.from('influencers').select('id, name, email, slug, avatar')
    .eq('approval_status', 'approved').or(`name.ilike.%${term}%,email.ilike.%${term}%,slug.ilike.%${term}%`).limit(10)
  return { success: true as const, creators: data || [] }
}

export async function adminAddNominee(awardId: string, influencerId: string) {
  const auth = await requireAdmin(); if ('error' in auth) return auth
  const admin = createAdminClient()
  const { count } = await admin.from('award_nominees').select('id', { count: 'exact', head: true }).eq('award_id', awardId)
  const { error } = await admin.from('award_nominees').insert({ award_id: awardId, influencer_id: influencerId, position: (count || 0) + 1 })
  if (error) return { error: error.code === '23505' ? 'Creatorul e deja nominalizat.' : error.message }
  return { success: true as const }
}

export async function adminRemoveNominee(nomineeId: string) {
  const auth = await requireAdmin(); if ('error' in auth) return auth
  const admin = createAdminClient()
  const { count } = await admin.from('award_votes').select('id', { count: 'exact', head: true }).eq('nominee_id', nomineeId).eq('status', 'confirmed')
  if ((count || 0) > 0) return { error: `Are deja ${count} voturi confirmate; nu îl poți scoate.` }
  const { error } = await admin.from('award_nominees').delete().eq('id', nomineeId)
  if (error) return { error: error.message }
  return { success: true as const }
}

/** Voturile pe nominalizat + rețelele de unde au venit multe voturi (de verificat). */
export async function adminAwardStats(awardId: string) {
  const auth = await requireAdmin(); if ('error' in auth) return auth
  const admin = createAdminClient()
  const nominees = await nomineesOf(admin, awardId)
  const counts = await tally(admin, awardId)
  const { count: pending } = await admin.from('award_votes').select('id', { count: 'exact', head: true }).eq('award_id', awardId).eq('status', 'pending')
  const byIp = new Map<string, { ip: string; votes: number; nominees: Record<string, number> }>()
  for (let from = 0; from < 200000; from += 1000) {
    const { data } = await admin.from('award_votes').select('ip, nominee_id').eq('award_id', awardId).eq('status', 'confirmed').order('id').range(from, from + 999)
    for (const v of data || []) {
      const k = v.ip || 'necunoscut'
      const e = byIp.get(k) || { ip: k, votes: 0, nominees: {} }
      e.votes++; e.nominees[v.nominee_id] = (e.nominees[v.nominee_id] || 0) + 1
      byIp.set(k, e)
    }
    if (!data || data.length < 1000) break
  }
  const nameOf = Object.fromEntries(nominees.map(n => [n.id, n.name]))
  const suspicious = [...byIp.values()].filter(e => e.votes >= 5).sort((a, b) => b.votes - a.votes)
    .map(e => ({ ip: e.ip, votes: e.votes, detail: Object.entries(e.nominees).map(([id, c]) => `${nameOf[id] || '?'}: ${c}`).join(', ') }))
  return {
    success: true as const,
    nominees: nominees.map(n => ({ ...n, votes: counts[n.id] || 0 })).sort((a, b) => b.votes - a.votes),
    total: Object.values(counts).reduce((a, b) => a + b, 0), pending: pending || 0, suspicious,
  }
}

/** Lista voturilor (cine a votat, pentru cine, când), cele mai noi primele. */
export async function adminListVotes(awardId: string, opts: { nomineeId?: string; status?: 'confirmed' | 'pending' | 'void' | 'all'; q?: string; page?: number } = {}) {
  const auth = await requireAdmin(); if ('error' in auth) return auth
  const admin = createAdminClient()
  const PAGE = 50
  const page = Math.max(0, opts.page || 0)
  let q = admin.from('award_votes').select('id, nominee_id, email, phone_norm, ip, status, void_reason, created_at, confirmed_at', { count: 'exact' }).eq('award_id', awardId)
  if (opts.nomineeId) q = q.eq('nominee_id', opts.nomineeId)
  if (opts.status === 'void') q = q.eq('status', 'void').neq('void_reason', 'replaced')
  else if (opts.status && opts.status !== 'all') q = q.eq('status', opts.status)
  else q = q.in('status', ['confirmed', 'pending'])
  const term = String(opts.q || '').trim().toLowerCase().replace(/[%,()]/g, '')
  if (term) q = q.or(`email.ilike.%${term}%,phone_norm.ilike.%${term}%`)
  const { data, count, error } = await q.order('created_at', { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1)
  if (error) return { error: error.message }
  return { success: true as const, votes: data || [], total: count || 0, pageSize: PAGE }
}

/** Anulează un singur vot (de ex. o persoană care a votat cu datele altcuiva). */
export async function adminVoidVote(voteId: string) {
  const auth = await requireAdmin(); if ('error' in auth) return auth
  const admin = createAdminClient()
  const { error } = await admin.from('award_votes').update({ status: 'void', void_reason: 'admin' }).eq('id', voteId).neq('status', 'void')
  if (error) return { error: error.message }
  return { success: true as const }
}

/** Anulează voturile confirmate venite de pe o rețea (după verificare manuală). */
export async function adminVoidVotesByIp(awardId: string, ip: string) {
  const auth = await requireAdmin(); if ('error' in auth) return auth
  const admin = createAdminClient()
  const { data, error } = await admin.from('award_votes').update({ status: 'void', void_reason: 'admin_ip' })
    .eq('award_id', awardId).eq('ip', ip).eq('status', 'confirmed').select('id')
  if (error) return { error: error.message }
  return { success: true as const, voided: data?.length || 0 }
}

/** Anunță nominalizații sau toți creatorii (clopoțel + push). Fiecare anunț se poate trimite o singură dată. */
export async function adminAnnounceAward(awardId: string, who: 'nominees' | 'all') {
  const auth = await requireAdmin(); if ('error' in auth) return auth
  const admin = createAdminClient()
  const col = who === 'nominees' ? 'announced_nominees_at' : 'announced_all_at'
  const { data: claimed } = await admin.from('awards').update({ [col]: new Date().toISOString() }).eq('id', awardId).is(col, null).select('id, title, enabled, ends_at')
  const award = (claimed || [])[0]
  if (!award) return { error: 'Anunțul acesta a fost deja trimis.' }
  if (!awardOpen(award)) {
    await admin.from('awards').update({ [col]: null }).eq('id', awardId)
    return { error: 'Pornește întâi votarea (bifa „Votare pornită”) și salvează.' }
  }
  let rows: { user_id: string; title: string; body: string; link: string; read: boolean }[] = []
  if (who === 'nominees') {
    const noms = await nomineesOf(admin, awardId)
    const { data: infs } = noms.length ? await admin.from('influencers').select('id, user_id').in('id', noms.map(n => n.influencerId)) : { data: [] as any[] }
    rows = (infs || []).filter((i: any) => i.user_id).map((i: any) => ({
      user_id: i.user_id, read: false, link: '/influencer/dashboard',
      title: `🏆 Ești nominalizat la ${award.title}!`,
      body: 'Felicitări! Distribuie linkul tău de vot din dashboard ca prietenii și urmăritorii să te voteze.',
    }))
  } else {
    for (let from = 0; from < 50000; from += 1000) {
      const { data } = await admin.from('influencers').select('user_id').eq('approval_status', 'approved').not('user_id', 'is', null).order('id').range(from, from + 999)
      rows.push(...(data || []).map((i: any) => ({
        user_id: i.user_id, read: false, link: '/vot',
        title: `🏆 ${award.title}: votul publicului a început`,
        body: 'Vezi cei 7 nominalizați și votează-l pe preferatul tău.',
      })))
      if (!data || data.length < 1000) break
    }
  }
  let sent = 0
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await admin.from('notifications').insert(rows.slice(i, i + 500))
    if (!error) sent += Math.min(500, rows.length - i)
  }
  return { success: true as const, sent }
}
