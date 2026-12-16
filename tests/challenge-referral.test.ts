import { describe, it, expect } from 'vitest'
import { bucharestDayStart, referralAwardEligible, roDayOf, signedUpOnOrAfter } from '@/lib/challenge'
import { profileMissing } from '@/lib/profile-complete'

const ready = {
  referred_by: 'ABCD1234',
  approval_status: 'approved',
  created_at: '2026-12-14T22:30:00.000Z',
  name: 'Ioana', bio: 'Fac beauty', avatar: 'a.jpg', niches: ['beauty'], phone: '0712345678',
  platforms: [{ platform: 'instagram', url: 'https://instagram.com/ioana' }],
}

describe('ziua de înscriere, ora României', () => {
  it('miezul nopții de 15 decembrie e +02, nu ziua UTC', () => {
    // 22:30 UTC = 00:30 în România. Calendarul UTC e încă 14 decembrie.
    const at = '2026-12-14T22:30:00.000Z'
    expect(String(at).slice(0, 10)).toBe('2026-12-14')
    expect(roDayOf(at)).toBe('2026-12-15')
    expect(signedUpOnOrAfter(at, '2026-12-15')).toBe(true)
    expect(bucharestDayStart('2026-12-15')).toBe('2026-12-15T00:00:00+02:00')
    expect(new Date(at).getTime() >= new Date(bucharestDayStart('2026-12-15')).getTime()).toBe(true)
  })

  it('23:30 în România, în 14 decembrie, e înainte de start', () => {
    const at = '2026-12-14T21:30:00.000Z'
    expect(roDayOf(at)).toBe('2026-12-14')
    expect(signedUpOnOrAfter(at, '2026-12-15')).toBe(false)
    expect(new Date(at).getTime() >= new Date(bucharestDayStart('2026-12-15')).getTime()).toBe(false)
  })

  it('vara offsetul e +03', () => {
    expect(bucharestDayStart('2026-07-15')).toBe('2026-07-15T00:00:00+03:00')
    expect(signedUpOnOrAfter('2026-07-14T21:30:00.000Z', '2026-07-15')).toBe(true)
    expect(signedUpOnOrAfter('2026-07-14T20:30:00.000Z', '2026-07-15')).toBe(false)
  })

  it('dată invalidă nu trece', () => {
    expect(roDayOf(null)).toBe(null)
    expect(roDayOf('nope')).toBe(null)
    expect(signedUpOnOrAfter('2026-12-15T10:00:00Z', '')).toBe(false)
  })
})

describe('cine aduce punctele de invitație', () => {
  const opts = { emailConfirmed: true, startsOn: '2026-12-15' }
  it('poză, telefon și Instagram real sunt de ajuns; adresa nu e cerută', () => {
    expect(referralAwardEligible(ready, opts)).toBe(true)
    expect(profileMissing(ready, 'ioana@x.ro').map(x => x.key)).toEqual(['address'])
  })
  it('fără email confirmat, fără aprobare, fără poză, fără telefon sau înainte de start nu trece', () => {
    expect(referralAwardEligible(ready, { ...opts, emailConfirmed: false })).toBe(false)
    expect(referralAwardEligible({ ...ready, approval_status: 'pending' }, opts)).toBe(false)
    expect(referralAwardEligible({ ...ready, avatar: '' }, opts)).toBe(false)
    expect(referralAwardEligible({ ...ready, phone: '' }, opts)).toBe(false)
    expect(referralAwardEligible({ ...ready, platforms: [{ platform: 'youtube', url: 'https://youtube.com/@ioana' }] }, opts)).toBe(false)
    expect(referralAwardEligible({ ...ready, referred_by: '  ' }, opts)).toBe(false)
    expect(referralAwardEligible({ ...ready, created_at: '2026-12-14T21:00:00.000Z' }, opts)).toBe(false)
  })
})
