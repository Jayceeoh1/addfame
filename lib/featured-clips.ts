// Postările alese de admin pentru „Postări recente pe AddFame” din dashboardul de branduri.
// Se păstrează în platform_settings (cheia brand_featured_clips) ca listă de linkuri Instagram/TikTok.

export const FEATURED_KEY = 'brand_featured_clips'
export const MAX_FEATURED = 12

/** Codul postării din link (instagram.com/reel/XXXX, /p/XXXX, /tv/XXXX sau tiktok.com/.../video/123). */
export function postCode(url: string): string | null {
  try {
    const u = new URL(String(url).trim())
    const host = u.hostname.replace(/^www\./, '')
    if (host.endsWith('instagram.com')) {
      const m = u.pathname.match(/\/(?:reel|reels|p|tv)\/([A-Za-z0-9_-]+)/)
      return m ? m[1] : null
    }
    if (host.endsWith('tiktok.com')) {
      const m = u.pathname.match(/\/video\/(\d+)/)
      return m ? m[1] : null
    }
  } catch { /* link invalid */ }
  return null
}

/** Linkul curat, fără parametrii de tracking (?igsh=…, ?lqvp=…). */
export function cleanPostUrl(url: string): string | null {
  const code = postCode(url)
  if (!code) return null
  try {
    const u = new URL(String(url).trim())
    const host = u.hostname.replace(/^www\./, '')
    if (host.endsWith('instagram.com')) {
      const kind = /\/p\//.test(u.pathname) ? 'p' : 'reel'
      return `https://www.instagram.com/${kind}/${code}/`
    }
    return `https://www.tiktok.com${u.pathname.replace(/\/$/, '')}`
  } catch { return null }
}

/** Din textul lipit de admin (câte un link pe rând sau separate prin spațiu) → linkuri curate, fără duplicate. */
export function parseFeaturedInput(text: string): { urls: string[]; invalid: string[] } {
  const parts = String(text || '').split(/[\s,]+/).map(s => s.trim()).filter(Boolean)
  const urls: string[] = []; const invalid: string[] = []; const seen = new Set<string>()
  for (const p of parts) {
    const clean = cleanPostUrl(p)
    const code = clean ? postCode(clean) : null
    if (!clean || !code) { invalid.push(p); continue }
    if (seen.has(code)) continue
    seen.add(code); urls.push(clean)
  }
  return { urls: urls.slice(0, MAX_FEATURED), invalid }
}
