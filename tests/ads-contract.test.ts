import { describe, it, expect } from 'vitest'
import { art7Clauses, remunerationMode, cesiuneLabel } from '../lib/cesiune-clauses'
import { rightsFor } from '../lib/rights'

describe('contractul de cesiune generat din campanie (v5)', () => {
  const camp = { brand_name: 'MAGAZIN CADOURI PERFECTE S.R.L.', ads_months: 12, ads_territory: 'României' }
  it('reclamele: 12 luni, pe teritoriul României, și acord pentru modificare', () => {
    const t = art7Clauses(camp, 5)
    expect(t[1]).toContain('pe teritoriul României')
    expect(t[1]).toContain('12 (douăsprezece) luni')
    expect(t.some(x => x.includes('sub orice formă') && x.includes('drepturilor morale'))).toBe(true)
  })
  it('contractele manuale (fără ads_months) rămân la 6 luni, fără clauza nouă', () => {
    const t = art7Clauses({ brand_name: 'X' }, 5)
    expect(t[1]).toContain('6 (șase) luni')
    expect(t.some(x => x.includes('sub orice formă'))).toBe(false)
  })
  it('un contract semnat pe v4 rămâne cu textul v4', () => {
    expect(art7Clauses(camp, 4).some(x => x.includes('sub orice formă'))).toBe(false)
    expect(remunerationMode({ product_name: null, status: 'signed', clauses_version: 4 })).toBe('product')
  })
  it('remunerația: produs/voucher în natură sau onorariul colaborării', () => {
    expect(remunerationMode({ product_name: 'Voucher experiență' })).toBe('product')
    expect(remunerationMode({ product_name: null })).toBe('fee')
  })
  it('drepturile de reclame țin 12 luni de la semnare', () => {
    const r = rightsFor({ signed_at: '2026-12-05T10:00:00Z', clauses_version: 5, ads_months: 12 }, new Date('2027-06-10T00:00:00Z'))
    expect(r.adsUntil.slice(0, 10)).toBe('2027-12-05')
    expect(r.state).toBe('ads')
    expect(cesiuneLabel(5, 12)).toContain('12 luni')
  })
})
