import { describe, it, expect } from 'vitest'
import { v6Articles, v6Remuneration, usesV6 } from '@/lib/cesiune-v6'
import { signingVersionFor } from '@/lib/cesiune-clauses'
import { rightsFor } from '@/lib/rights'

const c = {
  brand_name: 'MAGAZIN CADOURI PERFECTE S.R.L.', brand_cui: 'RO45746940', brand_address: 'Strada Fagului nr. 27, Săcele, județul Brașov',
  brand_representative: 'Alina Iorga', campaign_title: 'Treasure Hunt', platforms: 'Instagram, TikTok', ads_months: 12, ads_territory: 'României',
  remuneration_text: 'Voucher Treasure Hunt', influencer_name: 'Ana Pop', influencer_cnp: '2990101123456',
}
const text = (cc: any, o?: any) => v6Articles(cc, o).flatMap(a => [a.title, ...a.body.flatMap(b => typeof b === 'string' ? [b] : b.bullets)]).join('\n')

describe('contract cesiune v6', () => {
  it('brandul e beneficiarul, AddFame intermediar', () => {
    const t = text(c, { version: 6 })
    expect(t).toContain('Beneficiar – Cesionar: MAGAZIN CADOURI PERFECTE S.R.L., cu sediul în Strada Fagului nr. 27, Săcele, județul Brașov, CUI RO45746940, reprezentată prin Alina Iorga')
    expect(t).toContain('ADD FAME DIGITAL S.R.L., în calitate de intermediar')
    expect(t).toContain('12 luni de la prima publicare a fiecărui material, pe teritoriul României')
    expect(t).toContain('Platforme autorizate: Instagram, TikTok.')
    expect(t).toContain('Remunerație convenită: Voucher Treasure Hunt.')
    expect(t).toContain('Legea nr. 214/2024')
    expect(v6Articles(c).length).toBe(8)
  })
  it('PDF pentru branduri fără CNP', () => {
    expect(text(c, { redacted: true })).not.toContain('2990101123456')
    expect(text(c)).toContain('CNP 2990101123456')
  })
  it('valori lipsă nu sunt inventate', () => {
    expect(text(c)).toContain('Platforme autorizate: orice platformă online și de publicitate aleasă de Beneficiar.')
    expect(text(c)).not.toContain('Remunerație convenită')
    expect(text(c)).not.toContain('Valoarea remunerației')
    expect(text({ ...c, product_value_lei: 150 })).not.toContain('150 lei')
    expect(text(c)).toContain('Remunerația constă în primirea produsului: Voucher Treasure Hunt.')
    expect(text({ ...c, remuneration_text: '', product_name: '' })).toContain('Remunerația constă în primirea produsului sau a serviciului respectiv.')
    expect(text(c, { version: 8 })).toContain('Remunerația constă în primirea produsului sau a serviciului respectiv.')
    expect(text(c)).not.toContain('în natură')
    expect(text(c, { version: 7 })).toContain('în natură')
    expect(v6Remuneration({}).value).toBe('conform ofertei campaniei acceptate prin AddFame.ro')
    expect(v6Remuneration({ product_value_lei: 250 }).value).toBe('250 lei')
    expect(text({ ...c, brand_representative: null })).toContain('reprezentată prin reprezentantul său legal')
  })
  it('v6 doar cu brand; drepturile expiră complet după perioadă', () => {
    expect(usesV6({ brand_name: '' })).toBe(false)
    expect(signingVersionFor({ brand_name: '' })).toBe(5)
    expect(signingVersionFor({ brand_name: 'X' })).toBe(9)
    const r = rightsFor({ signed_at: '2026-01-01T00:00:00Z', clauses_version: 6, ads_months: 12 }, new Date('2027-02-01'))
    expect(r.state).toBe('expired')
    expect(r.organicUntil).toBe(r.adsUntil)
    expect(rightsFor({ signed_at: '2026-01-01T00:00:00Z', clauses_version: 5, ads_months: 12 }, new Date('2027-02-01')).state).toBe('organic')
  })
})
