import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { cleanSteps, safeLessonUrl, parseBody } from '@/lib/academy'

describe('capitolele Academy', () => {
  it('lecția Săptămâna 1 trece curățarea fără să piardă nimic', () => {
    const sql = readFileSync('supabase/security/68_academy_saptamana1.sql', 'utf8')
    const parts = sql.split('$lectie$')
    const qs = JSON.parse(parts[1]); const steps = JSON.parse(parts[3])
    const clean = cleanSteps(steps)
    expect(clean).toHaveLength(6)
    expect(clean.every(s => s.type === 'chapter')).toBe(true)
    const blocks = (s: any) => s.blocks.length
    expect(clean.map(blocks)).toEqual(steps.map((s: any) => s.blocks.length))
    expect(qs).toHaveLength(10)
    expect(qs.every((q: any) => q.correct >= 0 && q.correct < q.options.length && q.explain)).toBe(true)
  })
  it('linkuri sigure', () => {
    expect(safeLessonUrl('/academie/s1/nisa.webp')).toBe('/academie/s1/nisa.webp')
    expect(safeLessonUrl('https://x.supabase.co/storage/v1/object/public/academie/a.jpg')).toContain('https://')
    expect(safeLessonUrl('javascript:alert(1)')).toBe('')
    expect(safeLessonUrl('//evil.com/x')).toBe('')
  })
  it('subtitluri în text', () => {
    const b = parseBody('Paragraf.\n\n## Subtitlu\n\n> **Notă**')
    expect(b.map(x => x.kind)).toEqual(['p', 'h', 'note'])
  })
})
