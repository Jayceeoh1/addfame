import { describe, it, expect } from 'vitest'
import { parseFeaturedInput, postCode } from '../lib/featured-clips'

describe('postări alese pentru branduri', () => {
  it('curăță linkurile de Instagram și păstrează ordinea', () => {
    const r = parseFeaturedInput('https://www.instagram.com/reel/DgamB9VIVCe/?lqvp=cGo0a3dicjV6cWV4 https://www.instagram.com/p/DgZ738bRbYo/?evlk=OHBuYWY2dnFwd3Vo\nhttps://www.instagram.com/reel/DeovvzeIRHT/?avpt=MTY1NnA4MHhwNnR2eg==')
    expect(r.invalid).toEqual([])
    expect(r.urls).toEqual([
      'https://www.instagram.com/reel/DgamB9VIVCe/',
      'https://www.instagram.com/p/DgZ738bRbYo/',
      'https://www.instagram.com/reel/DeovvzeIRHT/',
    ])
  })
  it('scoate duplicatele și semnalează linkurile greșite', () => {
    const r = parseFeaturedInput('https://instagram.com/reel/ABC/ https://www.instagram.com/reel/ABC/?x=1 google.com')
    expect(r.urls).toHaveLength(1)
    expect(r.invalid).toEqual(['google.com'])
  })
  it('recunoaște și TikTok', () => {
    expect(postCode('https://www.tiktok.com/@ana/video/7312345678901234567?lang=ro')).toBe('7312345678901234567')
  })
})
