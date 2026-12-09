import { describe, it, expect } from 'vitest'
import { generateKeyPairSync, createVerify } from 'crypto'
import { apnsJwt, buildApnsPayload, cleanApnsToken, isDeadApnsToken } from '@/lib/apns'
import { sendToDevices } from '@/lib/push'

function fakeAdmin(tables: Record<string, any[]>) {
  const from = (t: string) => {
    let rows = tables[t] ?? (tables[t] = [])
    const filters: ((r: any) => boolean)[] = []
    let op: 'select' | 'update' | 'delete' = 'select'
    let patch: any = null
    const api: any = {
      select: () => api,
      update: (p: any) => { op = 'update'; patch = p; return api },
      delete: () => { op = 'delete'; return api },
      in: (c: string, v: any[]) => { filters.push(r => v.includes(r[c])); return api },
      eq: (c: string, v: any) => { filters.push(r => r[c] === v); return api },
      then: (res: any) => {
        const hit = rows.filter(r => filters.every(f => f(r)))
        if (op === 'update') hit.forEach(r => Object.assign(r, patch))
        if (op === 'delete') tables[t] = rows = rows.filter(r => !hit.includes(r))
        return Promise.resolve({ data: hit, error: null }).then(res)
      },
    }
    return api
  }
  return { from, tables } as any
}

describe('apns · reguli', () => {
  it('JWT ES256 valid, semnat cu cheia .p8', () => {
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
    const key = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
    const jwt = apnsJwt({ key, keyId: 'ABC123DEFG', teamId: '3D8XF49RA2', bundleId: 'ro.addfame.app', enabled: true }, 1_000_000)
    const [h, c, s] = jwt.split('.')
    expect(JSON.parse(Buffer.from(h, 'base64url').toString())).toEqual({ alg: 'ES256', kid: 'ABC123DEFG' })
    expect(JSON.parse(Buffer.from(c, 'base64url').toString())).toEqual({ iss: '3D8XF49RA2', iat: 1000 })
    const v = createVerify('SHA256'); v.update(`${h}.${c}`)
    expect(v.verify({ key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'))).toBe(true)
  })
  it('payload cu alertă și link', () => {
    const p = JSON.parse(buildApnsPayload({ title: 'T', body: 'B', url: '/influencer', id: 'n1' }))
    expect(p.aps.alert).toEqual({ title: 'T', body: 'B' })
    expect(p.url).toBe('/influencer')
  })
  it('validează tokenul', () => {
    expect(cleanApnsToken('A'.repeat(64))).toBe('a'.repeat(64))
    expect(cleanApnsToken('xyz')).toBeNull()
    expect(cleanApnsToken('<script>' + 'a'.repeat(64))).toBeNull()
  })
  it('token mort', () => {
    expect(isDeadApnsToken({ ok: false, status: 410 })).toBe(true)
    expect(isDeadApnsToken({ ok: false, status: 400, reason: 'BadDeviceToken' })).toBe(false)
  })
})

describe('apns · trimitere', () => {
  it('trimite pe iPhone, salvează mediul, șterge tokenurile moarte', async () => {
    const admin = fakeAdmin({
      push_subscriptions: [],
      native_push_tokens: [
        { id: 't1', user_id: 'u1', platform: 'ios', token: 'aa', apns_env: null, failure_count: 0 },
        { id: 't2', user_id: 'u1', platform: 'ios', token: 'bb', apns_env: null, failure_count: 0 },
        { id: 't3', user_id: 'u2', platform: 'ios', token: 'cc', apns_env: 'production', failure_count: 4 },
      ],
    })
    const sent: string[] = []
    const stats = await sendToDevices(admin, [
      { id: 'n1', user_id: 'u1', title: 'Salut', body: 'Ai o campanie nouă', link: 'https://evil.com' },
      { id: 'n2', user_id: 'u2', title: 'X', body: 'Y', link: '/' },
    ], async () => ({ ok: true }), async (token, _env, payload) => {
      sent.push(token)
      expect(JSON.parse(payload).url).toMatch(/^\//)
      if (token === 'aa') return { ok: true, status: 200, env: 'sandbox' }
      if (token === 'bb') return { ok: false, status: 410, reason: 'Unregistered' }
      return { ok: false, status: 500, reason: 'InternalServerError' }
    })
    expect(sent.sort()).toEqual(['aa', 'bb', 'cc'])
    expect(stats).toMatchObject({ native_sent: 1, native_failed: 2, removed: 2 })
    expect(admin.tables.native_push_tokens.map((t: any) => [t.id, t.apns_env])).toEqual([['t1', 'sandbox']])
  })
})
