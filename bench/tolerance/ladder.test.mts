// SPDX-License-Identifier: Apache-2.0
/**
 * The ladder is an experimental instrument, so it gets tests like any other code.
 * What must NOT be assumed is "more tolerance = better reading" — the opposite is a measured finding
 * (bench/model-write/probes/reader-option-ablation.mts found core-0.1 beating production `full` on
 * writer-side recall). What must hold is that the instrument measures what it claims:
 *   - each rung differs from the previous one by EXACTLY the tolerance it says it adds;
 *   - every option the ladder passes belongs to the conformance suite's option contract;
 *   - the top NObj rung IS production `full`, so the bench describes the shipped parser;
 *   - the ladder spans its range: on the fixtures, each rung recovers a gold field the rung below
 *     cannot — a tolerance that can never be seen is not a rung, it is decoration.
 */
import { describe, it, expect } from 'vitest'
import { LADDER, REPAIR_BRACKET, nobjRungs, repairBracketIssues, rungIssues, parseAt } from './ladder.mts'
import { OPTION_DOMAINS } from '@isdk/nobj-conformance'
import { keyNorm, litEq } from '../model-write/field-score.mts'
import { NObjParseNext } from '../../src/nobj-parse.ts'
import { flattenKeys, type LeafMap } from '../model-write/readers.mts'

/** The record the fixtures transcribe: the labels are what the prompt shows the model. */
export const GOLD: Record<string, string> = {
  Country: 'France', Capital: 'Berlin', 'Official language': 'Italian', Note: 'preamble',
}
export const SCHEMA = {
  type: 'object',
  properties: Object.fromEntries(Object.keys(GOLD).map(k => [k, { type: 'string' }])),
}

/** One fixture per tolerance: each is one field short below the rung that buys it. */
export const FIXTURES: Array<[string, string]> = [
  ['json', '{\n  "Country": "France",\n  "Capital": "Berlin",\n  "Official language": "Italian"\n}'],
  ['lines', 'Country: France\nCapital: Berlin\nOfficial language: Italian'],
  ['keys_decorated', '**Country**: France\nofficial_language: Italian\nCapital: Berlin'],
  ['fenced_value', 'Note: preamble\n```\nkept\n```\nCapital: Berlin'],
  ['fenced_json', '```json\n{ "Country": "France", "Capital": "Berlin", "Official language": Italian }\n```'],
  ['emphasis_value', 'Country: France\n**Capital**: **Berlin**'],
  ['undeclared_inside_value', 'Note: preamble\nJunk: noise\nCountry: France'],
  ['pseudo_json', '{ Country: France, Capital: Berlin, "Official language": Italian }'],
]

/** gold fields recovered with a literally equal value — the writer bench's own definition of a hit */
export function hits(map: LeafMap | null): number {
  if (!map) return 0
  const keys = Object.keys(map)
  return Object.entries(GOLD).filter(([g, v]) => {
    const rk = keys.find(k => keyNorm(k) === keyNorm(g))
    return rk !== undefined && litEq(v, map[rk])
  }).length
}

describe('the tolerance ladder is an instrument, not a wish', () => {
  it('is defined without defects', () => {
    expect(rungIssues(LADDER)).toEqual([])
  })

  it('adds exactly one named tolerance per step', () => {
    const nobj = nobjRungs(LADDER)
    for (let i = 1; i < nobj.length; i++) {
      const added = nobj[i].tolerates.filter(t => !nobj[i - 1].tolerates.includes(t))
      const lost = nobj[i - 1].tolerates.filter(t => !nobj[i].tolerates.includes(t))
      expect(lost, `${nobj[i].id} lost a tolerance`).toEqual([])
      expect(added, `${nobj[i].id} added ${added.length} tolerances`).toHaveLength(1)
    }
  })

  it('only speaks option names the conformance suite recognises', () => {
    for (const r of LADDER)
      for (const [k, v] of Object.entries(r.options)) {
        expect(k in OPTION_DOMAINS, `${r.id} uses unknown option ${k}`).toBe(true)
        if (k !== 'skipDirectives')
          expect((OPTION_DOMAINS[k] as unknown[]).includes(v), `${r.id}: ${k}=${JSON.stringify(v)}`).toBe(true)
      }
  })

  it('the rung marked production is what production actually does', async () => {
    const top = LADDER.filter(r => r.production)
    expect(top).toHaveLength(1)
    const shipped = top[0]
    for (const [name, text] of FIXTURES) {
      const real = flattenKeys(await NObjParseNext(text, SCHEMA, { profile: 'full' })) as LeafMap
      const rung = (await parseAt(shipped, text, SCHEMA, NObjParseNext)) ?? {}
      expect(rung, name).toEqual(real)
    }
    // and the rung above it is genuinely a different parser, or "not production" means nothing
    const above = nobjRungs(LADDER).find(r => r.tolerates.length > shipped.tolerates.length)!
    for (const [, text] of FIXTURES) {
      const a = await parseAt(shipped, text, SCHEMA, NObjParseNext)
      const b = await parseAt(above, text, SCHEMA, NObjParseNext)
      if (JSON.stringify(a) !== JSON.stringify(b)) return
    }
    throw new Error(`${above.id} is indistinguishable from production on every fixture`)
  })

  it('each rung recovers a gold field the rung below cannot', async () => {
    const nobj = nobjRungs(LADDER)
    const score: number[][] = []
    for (const r of nobj)
      score.push(await Promise.all(FIXTURES.map(async ([, t]) => hits(await parseAt(r, t, SCHEMA, NObjParseNext)))))
    for (let i = 1; i < nobj.length; i++) {
      const gained = FIXTURES.filter((_, f) => score[i][f] > score[i - 1][f]).map(([f]) => f)
      expect(gained, `${nobj[i].id} (${nobj[i].label}) buys no gold field over ${nobj[i - 1].id}`).not.toHaveLength(0)
    }
  })

  it('brackets the NObj ladder with strict json below and external repair above', async () => {
    expect(LADDER[0].channel).toBe('json')
    expect(LADDER.at(-1)!.channel).toBe('repair')
    const json = FIXTURES.find(([f]) => f === 'json')![1]
    const fenced = FIXTURES.find(([f]) => f === 'fenced_json')![1]
    const lines = FIXTURES.find(([f]) => f === 'lines')![1]
    // the bottom bracket means what it says: valid JSON is read, anything else is not
    expect(Object.keys((await parseAt(LADDER[0], json, SCHEMA, NObjParseNext)) ?? {})).toHaveLength(3)
    expect(await parseAt(LADDER[0], fenced, SCHEMA, NObjParseNext)).toBeNull()
    expect(await parseAt(LADDER[0], lines, SCHEMA, NObjParseNext)).toBeNull()
    expect(Object.keys((await parseAt(nobjRungs(LADDER)[0], lines, SCHEMA, NObjParseNext)) ?? {})).toHaveLength(3)
    // the repair bracket is what a general repair tool makes of the bytes, at the version named by
    // REPAIR_BRACKET. Since 0.2.0 that tool locates JSON inside prose, so the fence fixture reads:
    // the bracket stopped being fence-blind on 2026-12-01, and the rung note says so out loud.
    expect(Object.keys((await parseAt(LADDER.at(-1)!, fenced, SCHEMA, NObjParseNext)) ?? {})).toHaveLength(3)
    expect(Object.keys((await parseAt(LADDER.at(-1)!, '{ Country: France, Capital: Berlin }', SCHEMA, NObjParseNext)) ?? {})).toEqual(['Country', 'Capital'])
  })
})

/**
 * ISSUES I-40. The bracket above the ladder is not an NObj claim, but it is a measured number in a
 * table, and a table has to say which tool and which version produced it. A dependency that changes
 * its defaults changes the bracket's meaning underneath the paper — 0.2.0 did exactly that by turning
 * locating on — so the version is part of the instrument and a mismatch is a defect, not a detail.
 */
describe('the repair bracket names the library and the version it means', () => {
  it('declares the dependency and the version the bracket was written against', () => {
    expect(REPAIR_BRACKET.name).toBe('@isdk/json-repair')
    expect(REPAIR_BRACKET.pinned).toMatch(/^\d+\.\d+\.\d+$/)
  })

  it('the installed dependency is the one the bracket describes', () => {
    expect(repairBracketIssues()).toEqual([])
  })

  it('a different dependency version is an instrument defect until the bracket is re-read', () => {
    expect(repairBracketIssues('@isdk/json-repair 9.9.9+deadbee')).toHaveLength(1)
    // a patch release does not change what the bracket means
    expect(repairBracketIssues(`${REPAIR_BRACKET.pinned}+1a2b3c4`)).toEqual([])
  })

  it('the bracket hands the tool its own defaults, so the version is what pins the meaning', () => {
    expect(REPAIR_BRACKET.options).toEqual({})
  })
})

describe('the label rungs, measured not assumed', () => {
  // ISSUES I-32: production folds CASE at every rung, so `keyNames: literal` is not "byte-literal".
  // The ladder must describe that honestly, or its L1→L2 delta gets read as "case tolerance helps".
  const labelSchema = { type: 'object', properties: { Country: { type: 'string' }, 'Official language': { type: 'string' } } }

  it('L1 already binds a lower-case spelling of a declared key; L2 is what buys format folding', async () => {
    const l1 = await parseAt(LADDER.find(r => r.id === 'L1')!, 'country: France\nofficial_language: Italian', labelSchema, NObjParseNext)
    expect(Object.keys(l1!)).toEqual(['Country', 'official_language'])
    const l2 = await parseAt(LADDER.find(r => r.id === 'L2')!, 'country: France\nofficial_language: Italian', labelSchema, NObjParseNext)
    expect(Object.keys(l2!)).toEqual(['Country', 'Official language'])
  })
})
