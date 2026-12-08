import { describe, it, expect } from 'vitest'
import { campaignEnd, shouldAutoComplete, workDaysOf, enrollmentOpen } from '@/lib/campaign-timeline'

describe('înscrieri vs durata campaniei', () => {
  const c = { deadline: '2026-12-10', work_days: 12, max_influencers: 3 }
  it('finalul = închiderea înscrierilor + zilele de realizare', () => {
    expect(campaignEnd(c)!.toISOString().slice(0, 10)).toBe(new Date(new Date('2026-12-10T23:59:59').getTime() + 12 * 86400000).toISOString().slice(0, 10))
    expect(workDaysOf({})).toBe(14)
  })
  it('nu se închide la sfârșitul înscrierilor dacă mai sunt creatori în lucru', () => {
    const now = new Date('2026-12-15T12:00:00')
    expect(enrollmentOpen(c, now)).toBe(false)
    expect(shouldAutoComplete(c, { completed: 1, open: 1, accepted: 2 }, now)).toBeNull()
  })
  it('se închide mai devreme când toți au terminat', () => {
    expect(shouldAutoComplete(c, { completed: 3, open: 0, accepted: 3 }, new Date('2026-12-08T12:00:00'))).toBe('all_done')
    expect(shouldAutoComplete(c, { completed: 2, open: 0, accepted: 2 }, new Date('2026-12-15T12:00:00'))).toBe('all_done')
    expect(shouldAutoComplete(c, { completed: 2, open: 0, accepted: 2 }, new Date('2026-12-08T12:00:00'))).toBeNull()
  })
  it('se închide la final oricum', () => {
    expect(shouldAutoComplete(c, { completed: 0, open: 2, accepted: 2 }, new Date('2026-12-23T12:00:00'))).toBe('ended')
  })
  it('fără niciun creator finalizat nu se închide înainte de final', () => {
    expect(shouldAutoComplete(c, { completed: 0, open: 0, accepted: 0 }, new Date('2026-12-15T12:00:00'))).toBeNull()
  })
})
