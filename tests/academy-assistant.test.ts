import { describe, it, expect } from 'vitest'
import { cleanResult, monthStartISO, isFrame } from '@/lib/academy-assistant'

describe('asistentul virtual din Academie', () => {
  it('curăță răspunsul AI', () => {
    const r = cleanResult('Iată:\n```json\n{"nota": 12, "verdict": "Clip bun", "hook": {"nota": 6, "ce_merge": "a", "de_imbunatatit": "b"}, "sectiuni": [{"titlu": "Produsul", "stare": "ciudat", "comentariu": "apare târziu"}], "top3": ["x", "y"], "hook_alternative": ["h"], "lauda": "l"}\n```')
    expect(r?.nota).toBe(10)
    expect(r?.sectiuni[0].stare).toBe('atentie')
    expect(r?.top3).toEqual(['x', 'y'])
    expect(cleanResult('nimic')).toBeNull()
    expect(cleanResult('{"verdict": "", "top3": []}')).toBeNull()
  })
  it('creditele pornesc pe 1 ale lunii, ora României', () => {
    expect(monthStartISO(new Date('2026-12-11T19:00:00Z'))).toBe('2026-11-30T22:00:00.000Z')
    expect(monthStartISO(new Date('2026-07-15T10:00:00Z'))).toBe('2026-06-30T21:00:00.000Z')
    expect(monthStartISO(new Date('2026-11-30T22:30:00Z'))).toBe('2026-11-30T22:00:00.000Z')
  })
  it('acceptă doar cadre JPEG', () => {
    expect(isFrame('data:image/jpeg;base64,QUJD')).toBe(true)
    expect(isFrame('data:image/png;base64,QUJD')).toBe(false)
    expect(isFrame('data:image/jpeg;base64,<script>')).toBe(false)
  })
})

import { lessonName } from '@/lib/academy'
describe('numele lecțiilor', () => {
  it('nu dublează numărul', () => {
    expect(lessonName(3, 'Săptămâna 2 · Arta de a crea').prefix).toBe('')
    expect(lessonName(3, 'Săptămâna 2 · Arta de a crea').short).toBe('Săptămâna 2')
    expect(lessonName(1, 'Creator de încredere').prefix).toBe('Lecția 1 · ')
  })
})
