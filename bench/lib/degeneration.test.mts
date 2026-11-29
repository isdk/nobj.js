// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import { isDegenerate, maxGramRepeat } from './degeneration.mts'

describe('degenerate-output detector', () => {
  it('does not flag structured output that repeats field names', () => {
    const t = 'Capital: Berlin\nCapital: Paris\nCapital: Rome\nCurrency: lira'
    expect(maxGramRepeat(t)).toBe(1)
    expect(isDegenerate(t)).toBe(false)
  })

  it('flags a loop and counts how deep it goes', () => {
    const loop = 'the bridge was rebuilt in 1910 and '.repeat(9)
    expect(maxGramRepeat(loop)).toBe(9)
    expect(isDegenerate(loop)).toBe(true)
  })

  it('leaves short replies alone', () => {
    expect(isDegenerate('Country: France')).toBe(false)
    expect(isDegenerate('')).toBe(false)
  })
})
