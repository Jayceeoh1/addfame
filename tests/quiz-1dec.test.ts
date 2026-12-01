import { describe, it, expect } from 'vitest'
import { scoreQuiz, QUIZ_QUESTIONS, QUIZ_TYPES } from '../lib/quiz-1dec'

describe('quiz 1 Decembrie', () => {
  it('are 8 întrebări cu câte 4 variante și 4 tipuri', () => {
    expect(QUIZ_QUESTIONS).toHaveLength(8)
    QUIZ_QUESTIONS.forEach(q => expect(q.options).toHaveLength(4))
    expect(QUIZ_TYPES.map(t => t.id)).toEqual(['A', 'B', 'C', 'D'])
  })
  it('câștigă litera aleasă de cele mai multe ori', () => {
    expect(scoreQuiz([1, 1, 1, 2, 3, 4, 1, 2])!.type.id).toBe('A')
    expect(scoreQuiz([3, 3, 3, 3, 3, 3, 3, 3])!.type.id).toBe('C')
    expect(scoreQuiz([4, 4, 4, 1, 2, 4, 3, 2])!.counts).toEqual([1, 2, 1, 4])
  })
  it('la egalitate câștigă litera aleasă ultima dintre cele la egalitate', () => {
    expect(scoreQuiz([1, 1, 2, 2, 3, 4, 1, 2])!.type.id).toBe('B') // A3 B3, ultima e B
    expect(scoreQuiz([2, 2, 1, 1, 1, 2, 3, 4])!.type.id).toBe('B') // A3 B3, ultima dintre ele e B (la poziția 6)
    expect(scoreQuiz([1, 2, 3, 4, 1, 2, 3, 4])!.type.id).toBe('D')
  })
  it('respinge răspunsuri invalide', () => {
    expect(scoreQuiz([1, 2, 3])).toBeNull()
    expect(scoreQuiz([1, 2, 3, 4, 5, 1, 1, 1])).toBeNull()
    expect(scoreQuiz('abc')).toBeNull()
  })
})
