import { describe, it, expect } from 'vitest'
import { canUploadMaterial, mustWaitApproval, reviewLabel, reviewInfluencerNote } from '../lib/review-required'

describe('verificarea materialului înainte de postare', () => {
  it('„postează direct” ascunde încărcarea; obligatoriu și opțional o permit', () => {
    expect(canUploadMaterial(false)).toBe(false)
    expect(canUploadMaterial(true)).toBe(true)
    expect(canUploadMaterial(null)).toBe(true)
  })
  it('obligatoriu: postarea așteaptă până la aprobare, inclusiv fără material încărcat', () => {
    expect(mustWaitApproval(true, null)).toBe(true)
    expect(mustWaitApproval(true, 'pending')).toBe(true)
    expect(mustWaitApproval(true, 'changes_requested')).toBe(true)
    expect(mustWaitApproval(true, 'approved')).toBe(false)
  })
  it('opțional (campanii vechi): așteaptă doar dacă a trimis deja material', () => {
    expect(mustWaitApproval(null, null)).toBe(false)
    expect(mustWaitApproval(null, 'pending')).toBe(true)
    expect(mustWaitApproval(null, 'approved')).toBe(false)
  })
  it('texte', () => {
    expect(reviewLabel(true)).toMatch(/verifici/)
    expect(reviewLabel(false)).toMatch(/direct/)
    expect(reviewInfluencerNote(null)).toBeNull()
  })
})
