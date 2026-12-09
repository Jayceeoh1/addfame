// Trimitere notificări către iPhone prin Apple Push Notification service (APNs).
//
// Variabile de mediu (Vercel → Settings → Environment Variables):
//   APNS_KEY_P8    conținutul fișierului AuthKey_XXXX.p8 (cu BEGIN/END PRIVATE KEY)
//   APNS_KEY_ID    ID-ul cheii (10 caractere)
//   APNS_TEAM_ID   Team ID Apple (ADD FAME DIGITAL: 3D8XF49RA2)
//   APNS_BUNDLE_ID ro.addfame.app (implicit)
//
// Build-urile din Xcode folosesc mediul „sandbox”, cele din TestFlight / App Store
// mediul „production”. Nu știm dinainte, așa că încercăm production și, la
// BadDeviceToken, sandbox; mediul care merge se salvează pe token.
import { createSign } from 'crypto'
import http2 from 'http2'

export type ApnsEnv = 'production' | 'sandbox'

export function apnsConfig() {
  const key = (process.env.APNS_KEY_P8 || '').replace(/\\n/g, '\n').trim()
  const keyId = (process.env.APNS_KEY_ID || '').trim()
  const teamId = (process.env.APNS_TEAM_ID || '').trim()
  const bundleId = (process.env.APNS_BUNDLE_ID || 'ro.addfame.app').trim()
  return { key, keyId, teamId, bundleId, enabled: !!(key && keyId && teamId) }
}

const b64url = (b: Buffer | string) => Buffer.from(b).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')

let cachedJwt: { token: string; at: number } | null = null

/** JWT ES256 pentru APNs; Apple îl acceptă până la 60 min, îl refacem la 40. */
export function apnsJwt(cfg = apnsConfig(), now = Date.now()): string {
  if (cachedJwt && now - cachedJwt.at < 40 * 60_000) return cachedJwt.token
  const header = b64url(JSON.stringify({ alg: 'ES256', kid: cfg.keyId }))
  const claims = b64url(JSON.stringify({ iss: cfg.teamId, iat: Math.floor(now / 1000) }))
  const signer = createSign('SHA256')
  signer.update(`${header}.${claims}`)
  const sig = signer.sign({ key: cfg.key, dsaEncoding: 'ieee-p1363' })
  const token = `${header}.${claims}.${b64url(sig)}`
  cachedJwt = { token, at: now }
  return token
}

export interface ApnsMessage { title: string; body: string; url: string; id: string }

export function buildApnsPayload(m: ApnsMessage): string {
  return JSON.stringify({
    aps: { alert: { title: m.title, body: m.body }, sound: 'default', 'thread-id': 'addfame' },
    url: m.url,
    notificationId: m.id,
  })
}

const HOSTS: Record<ApnsEnv, string> = {
  production: 'https://api.push.apple.com',
  sandbox: 'https://api.sandbox.push.apple.com',
}

export interface ApnsResult { ok: boolean; status?: number; reason?: string }

/** Un singur request către APNs, pe o conexiune HTTP/2 deja deschisă. */
function postOnce(session: http2.ClientHttp2Session, token: string, payload: string, jwt: string, topic: string, collapseId: string): Promise<ApnsResult> {
  return new Promise(resolve => {
    const req = session.request({
      ':method': 'POST',
      ':path': `/3/device/${token}`,
      authorization: `bearer ${jwt}`,
      'apns-topic': topic,
      'apns-push-type': 'alert',
      'apns-priority': '10',
      'apns-expiration': String(Math.floor(Date.now() / 1000) + 24 * 3600),
      'apns-collapse-id': collapseId.slice(0, 64),
      'content-type': 'application/json',
    })
    let status = 0
    let data = ''
    req.setTimeout(10_000, () => { req.close(); resolve({ ok: false, reason: 'timeout' }) })
    req.on('response', h => { status = Number(h[':status']) })
    req.on('data', c => { data += c })
    req.on('end', () => {
      let reason: string | undefined
      try { reason = data ? JSON.parse(data).reason : undefined } catch {}
      resolve({ ok: status === 200, status, reason })
    })
    req.on('error', e => resolve({ ok: false, reason: String(e?.message || e).slice(0, 120) }))
    req.end(payload)
  })
}

/** Token invalid definitiv: îl ștergem. */
export function isDeadApnsToken(r: ApnsResult): boolean {
  return r.status === 410 || r.reason === 'Unregistered' || r.reason === 'DeviceTokenNotForTopic'
}

export type ApnsSender = (token: string, env: ApnsEnv | null, payload: string, collapseId: string) => Promise<ApnsResult & { env?: ApnsEnv }>

/** Creează un expeditor APNs (sau null dacă lipsesc cheile). Apelează close() la final. */
export function createApnsSender(): { send: ApnsSender; close: () => void } | null {
  const cfg = apnsConfig()
  if (!cfg.enabled) return null
  const sessions: Partial<Record<ApnsEnv, http2.ClientHttp2Session>> = {}
  const sessionFor = (env: ApnsEnv) => {
    const s = sessions[env]
    if (s && !s.closed && !s.destroyed) return s
    const n = http2.connect(HOSTS[env])
    n.on('error', () => {})
    sessions[env] = n
    return n
  }
  const send: ApnsSender = async (token, env, payload, collapseId) => {
    const jwt = apnsJwt(cfg)
    const order: ApnsEnv[] = env ? [env, env === 'production' ? 'sandbox' : 'production'] : ['production', 'sandbox']
    let last: ApnsResult = { ok: false }
    for (const e of order) {
      last = await postOnce(sessionFor(e), token, payload, jwt, cfg.bundleId, collapseId)
      if (last.ok) return { ...last, env: e }
      if (last.reason !== 'BadDeviceToken') return last
    }
    return last
  }
  const close = () => { for (const s of Object.values(sessions)) try { s?.close() } catch {} }
  return { send, close }
}

/** Tokenul APNs e hex (64 caractere azi; acceptăm până la 200). */
export function cleanApnsToken(v: unknown): string | null {
  const t = String(v || '').trim().toLowerCase()
  return /^[0-9a-f]{32,200}$/.test(t) ? t : null
}
