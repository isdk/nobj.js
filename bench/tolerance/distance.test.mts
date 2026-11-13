// SPDX-License-Identifier: Apache-2.0
/**
 * Tolerance has a price, and the price is a separate quantity from "it parsed".
 * Going down the ladder can recover a field (gain), silently change a value (change), or lose one
 * (loss). Counting only successes would hide the channel that matters most for the paper: a lenient
 * reader that invents or corrupts is not "better", it is louder.
 */
import { describe, it, expect } from 'vitest'
import { diffRungs, goldEffect, tallyDiffs } from './distance.mts'

const GOLD = { Country: 'France', Capital: 'Berlin' }

describe('diffRungs — what one tolerance step did to this row', () => {
  it('sees a field appear', () => {
    expect(diffRungs({ Country: 'France' }, { Country: 'France', Capital: 'Berlin' }))
      .toEqual({ gained: ['Capital'], lost: [], changed: [], same: ['Country'] })
  })

  it('sees a field disappear — leniency can eat a key', () => {
    expect(diffRungs({ Country: 'France', Capital: 'Berlin' }, { Country: 'France' }))
      .toEqual({ gained: [], lost: ['Capital'], changed: [], same: ['Country'] })
  })

  it('sees a value change, with both sides kept for inspection', () => {
    expect(diffRungs({ Capital: 'Berlin' }, { Capital: 'Germany' }).changed)
      .toEqual([{ key: 'Capital', from: 'Berlin', to: 'Germany' }])
  })

  it('matches fields the way a reader does, so a cleaned key is not a rename', () => {
    // `**Country**` -> `Country` is the SAME field; counting it as gained+lost would double-count
    // one tolerance (keyNames: normalized) as two effects.
    expect(diffRungs({ '**Country**': 'France' }, { Country: 'France' }))
      .toEqual({ gained: [], lost: [], changed: [], same: ['Country'] })
  })

  it('treats a whole-row failure as losing every field it had', () => {
    expect(diffRungs({ Country: 'France' }, null)).toEqual({ gained: [], lost: ['Country'], changed: [], same: [] })
  })

  it('treats an empty map and a null map the same way', () => {
    expect(diffRungs({ Country: 'France' }, {})).toEqual({ gained: [], lost: ['Country'], changed: [], same: [] })
  })
})

describe('goldEffect — did the step help or hurt against the record', () => {
  it('a step that makes a value literally correct helped', () => {
    expect(goldEffect({ Capital: 'Germany' }, { Capital: 'Berlin' }, GOLD))
      .toEqual({ helped: ['Capital'], hurt: [] })
  })

  it('a step that corrupts a correct value hurt', () => {
    expect(goldEffect({ Capital: 'Berlin' }, { Capital: 'Germany' }, GOLD))
      .toEqual({ helped: [], hurt: ['Capital'] })
  })

  it('recovering a missing field helped; inventing one is neither', () => {
    expect(goldEffect({ Country: 'France' }, { Country: 'France', Note: 'noise' }, GOLD))
      .toEqual({ helped: [], hurt: [] })
  })
})

describe('tallyDiffs — aggregate without hiding the sign', () => {
  it('sums gained/lost/changed/helped/hurt per step', () => {
    const t = tallyDiffs([
      { diff: diffRungs({ Country: 'France' }, { Country: 'France', Capital: 'Berlin' }), effect: goldEffect({ Country: 'France' }, { Country: 'France', Capital: 'Berlin' }, GOLD) },
      { diff: diffRungs({ Country: 'France', Capital: 'Berlin' }, { Country: 'France', Capital: 'Deutschland' }), effect: goldEffect({ Country: 'France', Capital: 'Berlin' }, { Country: 'France', Capital: 'Deutschland' }, GOLD) },
    ])
    expect(t).toMatchObject({ gained: 1, lost: 0, changed: 1, helped: 1, hurt: 1, rows: 2 })
  })
})
