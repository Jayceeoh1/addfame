import { describe, it, expect } from 'vitest'
import { profileMissing, profilePercent, validPhone, hasSocial, referralProfileReady, referralPhone, validSocialHandle } from '@/lib/profile-complete'

const full = {
  name: 'Ioana', avatar: 'a.jpg', bio: 'Salut', niches: ['beauty'],
  platforms: [{ platform: 'tiktok', url: 'https://tiktok.com/@ioana' }],
  phone: '0712 345 678', address_line: 'Str. Lalelelor 5', city: 'Iași', county: 'Iași',
}

describe('profil complet', () => {
  it('profil complet: nimic lipsă, 100%', () => {
    const m = profileMissing(full, 'ioana@x.ro')
    expect(m).toEqual([])
    expect(profilePercent(m)).toBe(100)
  })
  it('doar telefonul lipsă blochează (aprox. 90%)', () => {
    const m = profileMissing({ ...full, phone: '' }, 'ioana@x.ro')
    expect(m.map(x => x.key)).toEqual(['phone'])
    expect(profilePercent(m)).toBe(88)
  })
  it('Instagram SAU TikTok e de ajuns; fără niciunul lipsește', () => {
    expect(hasSocial({ platforms: [{ platform: 'instagram', url: 'insta' }] })).toBe(true)
    expect(hasSocial({ instagram_connected: true })).toBe(true)
    expect(hasSocial({ platforms: { tiktok: '@x' } })).toBe(true)
    expect(hasSocial({ platforms: [{ platform: 'youtube', url: 'y' }] })).toBe(false)
    expect(hasSocial({ platforms: [{ platform: 'instagram', url: '' }] })).toBe(false)
  })
  it('adresa trebuie să aibă stradă, oraș și județ', () => {
    expect(profileMissing({ ...full, county: '' }, 'e@x.ro').map(x => x.key)).toEqual(['address'])
  })
  it('telefon valid', () => {
    expect(validPhone('+40 712 345 678')).toBe(true)
    expect(validPhone('0712')).toBe(false)
  })
})

describe('profil pentru punctele de invitație', () => {
  const dash = {
    name: 'Ioana', bio: 'Fac beauty', avatar: 'a.jpg', niches: ['beauty'], phone: '0712 345 678',
    platforms: [{ platform: 'tiktok', url: 'https://tiktok.com/@ioana' }],
  }
  it('poză, telefon și un link real de TikTok sunt de ajuns; adresa rămâne doar pentru campanii', () => {
    expect(referralProfileReady(dash)).toBe(true)
    expect(profileMissing(dash, 'ioana@x.ro').map(x => x.key)).toEqual(['address'])
  })
  it('fără poză, telefon, bio sau link real nu trece', () => {
    expect(referralProfileReady({ ...dash, avatar: '  ' })).toBe(false)
    expect(referralProfileReady({ ...dash, phone: '' })).toBe(false)
    expect(referralProfileReady({ ...dash, bio: '' })).toBe(false)
    expect(referralProfileReady({ ...dash, platforms: [] })).toBe(false)
  })
  it('YouTube, flag-ul de conectare și placeholder-ul nu țin loc de cont', () => {
    expect(referralProfileReady({ ...dash, platforms: [], instagram_connected: true })).toBe(false)
    expect(referralProfileReady({ ...dash, platforms: [{ platform: 'youtube', url: 'https://youtube.com/@ioana' }] })).toBe(false)
    expect(referralProfileReady({ ...dash, platforms: [{ platform: 'instagram', url: 'https://instagram.com/yourhandle' }] })).toBe(false)
    expect(referralProfileReady({ ...dash, platforms: [], instagram_handle: 'ioana.pop' })).toBe(true)
    expect(hasSocial({ platforms: [{ platform: 'youtube', url: 'https://youtube.com/@ioana' }] })).toBe(false)
  })
  it('linkuri și telefoane', () => {
    expect(validSocialHandle('https://www.instagram.com/ioana/?hl=en', 'instagram')).toBe(true)
    expect(validSocialHandle('https://instagram.com/reel/AbCdEf', 'instagram')).toBe(false)
    expect(validSocialHandle('https://tiktok.com/@ioana.creates', 'tiktok')).toBe(true)
    expect(validSocialHandle('https://vm.tiktok.com/ZMxxxx/', 'tiktok')).toBe(false)
    expect(validSocialHandle('@ioana', 'tiktok')).toBe(true)
    expect(referralPhone('0712345678')).toBe(true)
    expect(referralPhone('+40 712 345 678')).toBe(true)
    expect(referralPhone('+1 202 555 0147')).toBe(true)
    expect(referralPhone('0612345678')).toBe(true)
    expect(referralPhone('+40 012 345 678')).toBe(false)
    expect(referralPhone('0000000000')).toBe(false)
    expect(referralPhone('07123')).toBe(false)
    expect(validPhone('0712')).toBe(false)
  })
})
