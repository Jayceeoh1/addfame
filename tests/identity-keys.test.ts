import { describe, it, expect } from 'vitest'
import { identityKeys, socialHandleOf } from '@/lib/profile-complete'

describe('conturi duble — amprenta', () => {
  it('extrage handle-ul din link sau @', () => {
    expect(socialHandleOf('https://tiktok.com/@Alee.S1927', 'tiktok')).toBe('alee.s1927')
    expect(socialHandleOf('https://instagram.com/verah_brad?igsh=x', 'instagram')).toBe('verah_brad')
    expect(socialHandleOf('@sorina.petcu53', 'instagram')).toBe('sorina.petcu53')
    expect(socialHandleOf('yourhandle', 'instagram')).toBe(null)
  })
  it('două conturi cu același TikTok au aceeași cheie', () => {
    const a = identityKeys({ platforms: [{ platform: 'tiktok', url: 'https://tiktok.com/@alee.s1927' }] })
    const b = identityKeys({ platforms: [{ platform: 'tiktok', url: 'https://www.tiktok.com/@ALEE.S1927/' }] })
    expect(a).toEqual(['tt:alee.s1927'])
    expect(b.some(k => a.includes(k))).toBe(true)
  })
  it('telefonul contează indiferent de format', () => {
    expect(identityKeys({ phone: '+40 733 797 171' })).toEqual(['tel:733797171'])
    expect(identityKeys({ phone: '0733797171' })).toEqual(['tel:733797171'])
    expect(identityKeys({})).toEqual([])
  })
})
