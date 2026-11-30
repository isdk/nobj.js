// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import { grade, isCorrect, normalize } from './answer-score.mts'

/**
 * The reading-prompt terminator arms put a mark at the end of every VALUE line the model reads
 * (`Capital: Berlin！`), and the model mirrors what it read into its own reply
 * (`Q1: 柏林！`, seen in the Chinese 2B pass). Grading a mirrored mark as wrong measures the
 * punctuation of the answer, not whether the model found the value.
 */
describe('a terminator the model mirrored out of the prompt is not a wrong answer', () => {
  it.each([
    ['Berlin', 'Berlin.'],
    ['Berlin', 'Berlin。'],
    ['Berlin', 'Berlin,'],
    ['Berlin', 'Berlin，'],
    ['Berlin', 'Berlin;'],
    ['Berlin', 'Berlin；'],
    ['Berlin', 'Berlin!'],
    ['Berlin', 'Berlin！'],
    ['Berlin', 'Berlin?'],
    ['Berlin', 'Berlin？'],
    ['Berlin', 'Berlin!!'],
    ['柏林', '柏林！'],
    ['柏林', '柏林，'],
    ['1918年', '1918年！'],
    ['+81', '+81.'],
  ])('gold %j, answer %j', (gold, answer) => {
    expect(isCorrect(gold, answer)).toBe(true)
  })

  it('forgives the mark on the gold side too, so a value that really ends in one is not punished', () => {
    expect(isCorrect('See appendix.', 'See appendix')).toBe(true)
    expect(isCorrect('See appendix', 'See appendix.')).toBe(true)
  })

  it('does not forgive a wrong value that carries a mark', () => {
    expect(isCorrect('Berlin', 'Paris!')).toBe(false)
    expect(isCorrect('柏林', '维也纳！')).toBe(false)
    expect(isCorrect('5', '6！')).toBe(false)
  })

  it('never strips a value down to nothing: two different punctuation-only values stay different', () => {
    expect(normalize('!')).toBe('!')
    expect(normalize('。')).toBe('。')
    expect(isCorrect('.', '!')).toBe(false)
  })

  it('leaves a mark in the middle of a value alone', () => {
    expect(isCorrect('St. Gallen', 'St. Gallen')).toBe(true)
    expect(isCorrect('St. Gallen', 'St Gallen')).toBe(false)
  })
})

describe('an answer skeleton with no value in it is not an answer', () => {
  it('drops a reply that is only question markers', () => {
    // MiniCPM5-1B, relation corpus, English: `Q1: Q2: Q3: Q4:` on one line. Under the previous
    // extractor Q1 captured `Q2: Q3: ...` as its value and the rest were missing, so `answered` said
    // 1/9 and the answer channel looked almost intact. It was empty.
    const g = grade(['Grace', 'Katherine', 'Denise'], 'Q1: Q2: Q3:')
    expect(g.answered).toBe(0)
    expect(g.missing).toBe(3)
    expect(g.correct).toBe(0)
  })

  it('keeps a real answer that merely repeats the numbering on the same line', () => {
    expect(grade(['Grace'], 'Q1: Grace Q2: Katherine').answered).toBe(1)
  })
})
