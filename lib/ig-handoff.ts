// Conectarea Instagram din aplicația de iPhone: WebView-ul aplicației nu poate deschide pagina de login Instagram,
// așa că pornim fluxul în Safari. Safari nu are sesiunea AddFame, deci îi dăm un bilet semnat, valabil 10 minute,
// care spune doar „acest utilizator vrea să-și conecteze Instagramul”. Doar pe server.
import { createHmac, timingSafeEqual } from 'crypto'

const SECRET = () => process.env.CHALLENGE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.INSTAGRAM_APP_SECRET || 'addfame'
const TTL_MS = 10 * 60 * 1000
const sign = (p: string) => createHmac('sha256', 'ig-handoff:' + SECRET()).update(p).digest('base64url')

export function signIgHandoff(userId: string, kind: 'influencer' | 'brand', now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ u: userId, k: kind, e: now + TTL_MS })).toString('base64url')
  return `${payload}.${sign(payload)}`
}

export function verifyIgHandoff(token: string | null | undefined, now = Date.now()): { userId: string; kind: 'influencer' | 'brand' } | null {
  if (!token || token.length > 600) return null
  const [payload, sig] = token.split('.')
  if (!payload || !sig) return null
  const want = sign(payload)
  const a = Buffer.from(sig), b = Buffer.from(want)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    const d = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (!d?.u || typeof d.u !== 'string' || !(Number(d.e) > now)) return null
    return { userId: d.u, kind: d.k === 'brand' ? 'brand' : 'influencer' }
  } catch { return null }
}
