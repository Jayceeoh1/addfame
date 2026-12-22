// Profilul creatorului trebuie să fie complet ca să poată aplica la campanii.
// Folosit și în pagină (ce îi lipsește, cât la sută e gata), și pe server (blocarea aplicării).

export type MissingItem = { key: string; label: string; href: string }

const PROFILE = '/influencer/profile'
const SETTINGS = '/influencer/settings'

const s = (v: unknown) => String(v ?? '').trim()

/** Telefon românesc sau internațional: minimum 10 cifre (ex. 0712345678, +40712345678). */
export function validPhone(v: unknown): boolean {
  const digits = s(v).replace(/[^\d]/g, '')
  return digits.length >= 10 && digits.length <= 15
}

/** Are cel puțin un cont de Instagram sau TikTok (unul din ele e de ajuns). */
export function hasSocial(inf: any): boolean {
  if (inf?.instagram_connected || s(inf?.instagram_handle)) return true
  const p = inf?.platforms
  const list: any[] = Array.isArray(p) ? p : p && typeof p === 'object' ? Object.entries(p).map(([platform, url]) => ({ platform, url })) : []
  return list.some(x => {
    const name = s(x?.platform || x?.key || x?.id).toLowerCase()
    const val = s(x?.url || x?.handle || x?.username)
    return (name === 'instagram' || name === 'tiktok') && val.length > 0
  })
}

const SOCIAL_PLACEHOLDERS = new Set([
  'yourhandle', 'yourchannel', 'yourprofile', 'username', 'user', 'handle',
  'instagram', 'tiktok', 'example', 'placeholder', 'test', 'demo', 'none',
  'null', 'undefined', 'profile', 'account', 'cont', 'link', 'xxx', 'na',
])
const IG_HOSTS = new Set(['instagram.com', 'www.instagram.com', 'm.instagram.com'])
const TT_HOSTS = new Set(['tiktok.com', 'www.tiktok.com', 'm.tiktok.com'])
const IG_RESERVED = new Set(['p', 'reel', 'reels', 'stories', 'explore', 'accounts', 'direct', 'tv', 'about'])
const TT_RESERVED = new Set(['foryou', 'following', 'explore', 'tag', 'music', 'live', 'discover'])

/**
 * Handle sau link de profil Instagram/TikTok, nu un placeholder și nu un link de postare.
 * Instagram: instagram.com/nume sau @nume. TikTok: tiktok.com/@nume sau @nume.
 */
export function validSocialHandle(value: unknown, kind: 'instagram' | 'tiktok'): boolean {
  const raw = s(value)
  if (!raw) return false
  let handle = raw.replace(/^@+/, '')
  const looksUrl = /instagram\.com|tiktok\.com/i.test(raw) || /^https?:\/\//i.test(raw)
  if (looksUrl) {
    let url = /^https?:\/\//i.test(raw) ? raw : 'https://' + raw.replace(/^\/+/, '')
    let parsed: URL
    try { parsed = new URL(url) } catch { return false }
    const host = parsed.hostname.toLowerCase()
    if (!(kind === 'instagram' ? IG_HOSTS : TT_HOSTS).has(host)) return false
    const parts = parsed.pathname.split('/').filter(Boolean).map(p => { try { return decodeURIComponent(p) } catch { return p } })
    if (!parts.length) return false
    let first = parts[0]
    if (kind === 'tiktok') {
      if (!first.startsWith('@')) return false
      first = first.slice(1)
    } else if (IG_RESERVED.has(first.toLowerCase())) return false
    handle = first
  }
  const max = kind === 'tiktok' ? 24 : 30
  const min = kind === 'tiktok' ? 2 : 1
  if (handle.length < min || handle.length > max) return false
  if (!/^[A-Za-z0-9._]+$/.test(handle)) return false
  if (!/[A-Za-z0-9]/.test(handle) || handle.includes('..') || handle.startsWith('.') || handle.endsWith('.')) return false
  if (SOCIAL_PLACEHOLDERS.has(handle.toLowerCase())) return false
  if (kind === 'tiktok' && TT_RESERVED.has(handle.toLowerCase())) return false
  return true
}

/** Telefon pentru punctele de invitație: mobil/fix românesc, sau alt număr internațional care nu e evident fals. */
export function referralPhone(v: unknown): boolean {
  const raw = s(v)
  if (!/^[+\d][\d\s()./-]{8,22}$/.test(raw)) return false
  let digits = raw.replace(/\D/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (digits.length < 10 || digits.length > 15) return false
  if (/^(\d)\1+$/.test(digits)) return false
  if (digits === '1234567890' || digits === '0123456789' || digits === '12345678901') return false
  // +40 și exact 9 cifre naționale: doar mobil (7) sau fix (2, 3). Alte lungimi internaționale rămân valabile.
  if (digits.startsWith('40') && digits.length === 11) return /^40[237]\d{8}$/.test(digits)
  return true
}

function referralHasIgOrTikTok(inf: any): boolean {
  if (validSocialHandle(inf?.instagram_handle, 'instagram')) return true
  const p = inf?.platforms
  const list: any[] = Array.isArray(p) ? p : p && typeof p === 'object' ? Object.entries(p).map(([platform, url]) => ({ platform, url })) : []
  return list.some(x => {
    const name = s(x?.platform || x?.key || x?.id).toLowerCase()
    if (name !== 'instagram' && name !== 'tiktok') return false
    return validSocialHandle(x?.url || x?.handle || x?.username, name)
  })
}

/** Handle-ul (fără @, cu litere mici) dintr-un handle sau link de profil Instagram/TikTok valid; altfel null. */
export function socialHandleOf(value: unknown, kind: 'instagram' | 'tiktok'): string | null {
  if (!validSocialHandle(value, kind)) return null
  const raw = s(value)
  if (!/instagram\.com|tiktok\.com/i.test(raw) && !/^https?:\/\//i.test(raw)) return raw.replace(/^@+/, '').toLowerCase()
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw.replace(/^\/+/, ''))
    const first = decodeURIComponent(u.pathname.split('/').filter(Boolean)[0] || '')
    return first.replace(/^@/, '').toLowerCase() || null
  } catch { return null }
}

/**
 * „Amprenta” unei persoane: conturile ei de Instagram/TikTok și numărul de telefon.
 * Două conturi AddFame cu aceeași amprentă sunt, foarte probabil, aceeași persoană (cont dublu).
 */
export function identityKeys(inf: any): string[] {
  const keys = new Set<string>()
  const ig = socialHandleOf(inf?.instagram_handle, 'instagram'); if (ig) keys.add('ig:' + ig)
  const p = inf?.platforms
  const list: any[] = Array.isArray(p) ? p : p && typeof p === 'object' ? Object.entries(p).map(([platform, url]) => ({ platform, url })) : []
  for (const x of list) {
    const name = s(x?.platform || x?.key || x?.id).toLowerCase()
    if (name !== 'instagram' && name !== 'tiktok') continue
    const h = socialHandleOf(x?.url || x?.handle || x?.username, name)
    if (h) keys.add((name === 'instagram' ? 'ig:' : 'tt:') + h)
  }
  const digits = s(inf?.phone).replace(/\D/g, '')
  if (digits.length >= 9) keys.add('tel:' + digits.slice(-9))
  return [...keys]
}

/**
 * Profilul care aduce puncte de invitație la concurs: nume, bio, nișe (deja cerute la înscriere),
 * poză, telefon și un cont real de Instagram sau TikTok.
 * Nu înlocuiește profileMissing: campaniile cer în continuare adresă și regula lor de social.
 */
export function referralProfileReady(inf: any): boolean {
  if (!s(inf?.name) || !s(inf?.bio) || !s(inf?.avatar)) return false
  if (!Array.isArray(inf?.niches) || !inf.niches.some((n: unknown) => s(n))) return false
  if (!referralPhone(inf?.phone)) return false
  return referralHasIgOrTikTok(inf)
}

/** Ce lipsește din profil, în ordinea în care e firesc să le completeze. */
export function profileMissing(inf: any, email?: string | null): MissingItem[] {
  const m: MissingItem[] = []
  if (!s(inf?.name)) m.push({ key: 'name', label: 'Nume complet', href: PROFILE })
  if (!s(inf?.avatar)) m.push({ key: 'avatar', label: 'Poză de profil', href: PROFILE })
  if (!s(inf?.bio)) m.push({ key: 'bio', label: 'Bio', href: PROFILE })
  if (!(Array.isArray(inf?.niches) && inf.niches.length)) m.push({ key: 'niches', label: 'Nișe de conținut', href: PROFILE })
  if (!hasSocial(inf)) m.push({ key: 'social', label: 'Cont de Instagram sau TikTok (cel puțin unul)', href: PROFILE })
  if (!s(email || inf?.email)) m.push({ key: 'email', label: 'Adresă de e-mail', href: SETTINGS })
  if (!validPhone(inf?.phone)) m.push({ key: 'phone', label: 'Număr de telefon', href: SETTINGS })
  if (!s(inf?.address_line) || !s(inf?.city) || !s(inf?.county)) m.push({ key: 'address', label: 'Adresă completă (stradă și număr, oraș, județ)', href: SETTINGS })
  return m
}

export const PROFILE_CHECKS = 8

export function profilePercent(missing: MissingItem[]): number {
  return Math.round(((PROFILE_CHECKS - missing.length) / PROFILE_CHECKS) * 100)
}

/** Coloanele de citit din influencers pentru verificare. */
export const PROFILE_COLUMNS = 'name, avatar, bio, niches, platforms, instagram_connected, instagram_handle, email, phone, address_line, city, county, postal_code'
