import { describe, it, expect } from 'vitest'
import { checkVoteEmail, checkVotePhone, awardOpen } from '@/lib/vote-rules'

const norm = (e: string) => { const r = checkVoteEmail(e); return r.ok ? r.norm : 'ERR' }
const ph = (p: string) => { const r = checkVotePhone(p); return r.ok ? r.norm : 'ERR' }

describe('votare — email', () => {
  it('acceptă doar furnizorii mari', () => {
    expect(norm('ana@gmail.com')).toBe('ana@gmail.com')
    expect(norm('Ana@Yahoo.ro')).toBe('ana@yahoo.ro')
    expect(norm('ana@icloud.com')).toBe('ana@icloud.com')
    expect(norm('ana@outlook.com')).toBe('ana@outlook.com')
    expect(norm('ana@10minutemail.com')).toBe('ERR')
    expect(norm('ana@firma.ro')).toBe('ERR')
    expect(norm('nu-e-email')).toBe('ERR')
  })
  it('aliasurile aceleiași căsuțe devin un singur email', () => {
    expect(norm('a.na.pop+1@gmail.com')).toBe('anapop@gmail.com')
    expect(norm('anapop@googlemail.com')).toBe('anapop@gmail.com')
    expect(norm('ana+vot@outlook.com')).toBe('ana@outlook.com')
    expect(norm('ana-vot2@yahoo.com')).toBe('ana@yahoo.com')
    expect(norm('a.na@yahoo.com')).toBe('a.na@yahoo.com')
  })
})

describe('votare — telefon', () => {
  it('România și Moldova, în orice formă', () => {
    expect(ph('0745 123 987')).toBe('+40745123987')
    expect(ph('+40745123987')).toBe('+40745123987')
    expect(ph('0040 745 123 987')).toBe('+40745123987')
    expect(ph('+373 69 123 487')).toBe('+37369123487')
    expect(ph('069123487')).toBe('+37369123487')
  })
  it('respinge numere false sau din alte țări', () => {
    expect(ph('0712345678')).toBe('ERR')
    expect(ph('0777777777')).toBe('ERR')
    expect(ph('0212345679')).toBe('ERR')
    expect(ph('+44 7700 900123')).toBe('ERR')
    expect(ph('123')).toBe('ERR')
  })
})

describe('votare — deschisă', () => {
  it('doar pornită și înainte de termen', () => {
    const now = new Date('2026-12-20T10:00:00Z')
    expect(awardOpen({ enabled: true, ends_at: '2027-01-01T21:59:00Z' }, now)).toBe(true)
    expect(awardOpen({ enabled: false, ends_at: '2027-01-01T21:59:00Z' }, now)).toBe(false)
    expect(awardOpen({ enabled: true, ends_at: '2026-12-19T21:59:00Z' }, now)).toBe(false)
  })
})
