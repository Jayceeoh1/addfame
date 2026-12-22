import { describe, it, expect } from 'vitest'
import { signIgHandoff, verifyIgHandoff } from '@/lib/ig-handoff'
describe('bilet conectare Instagram (iPhone)', () => {
  it('valid 10 minute, apoi expiră; semnătura nu poate fi schimbată', () => {
    const now = 1_800_000_000_000
    const t = signIgHandoff('user-1', 'influencer', now)
    expect(verifyIgHandoff(t, now + 60_000)).toEqual({ userId: 'user-1', kind: 'influencer' })
    expect(verifyIgHandoff(t, now + 11 * 60_000)).toBe(null)
    const [p] = t.split('.')
    const forged = Buffer.from(JSON.stringify({ u: 'alt-user', k: 'influencer', e: now + 600000 })).toString('base64url') + '.' + t.split('.')[1]
    expect(verifyIgHandoff(forged, now)).toBe(null)
    expect(verifyIgHandoff(p, now)).toBe(null)
    expect(verifyIgHandoff('', now)).toBe(null)
  })
})
