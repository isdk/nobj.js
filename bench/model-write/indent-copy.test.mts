// SPDX-License-Identifier: Apache-2.0
/**
 * Invariants of the indentation copy probe. They exist because the FIRST version of this probe
 * measured the wrong thing: its nested key sat under a scalar sibling, which the spec makes a
 * multi-line string continuation, so the reader lost two leaves on a byte-perfect copy of the
 * CANONICAL layout and every number in the table described the probe document rather than a model.
 * These tests pin the control (canonical margin round-trips completely) and the two arms that are
 * supposed to be different from it (flat, mixed), so the document cannot silently rot under the run.
 */
import { describe, expect, it } from 'vitest'
import { LAYOUTS, block, goldOf, leafRecall, margins, SCHEMA, type Layout } from './indent-copy.mts'
import { nobjParse } from './readers.mts'

const DOC = {
  site: 'Sand Gap Farm',
  l1: 'The drover gate still turns',
  l2: 'on its iron hinges',
  note: 'oiled every spring',
  gate: 'iron',
  year: '1888',
}
// every leaf the task asks the reader to keep
const LEAVES = 6

describe('indentation copy probe arms', () => {
  it('differ only in the margin: strip the whitespace and all seven layouts are the same bytes', () => {
    const base = block(DOC, 'ind2').replace(/^[ \t]+/gm, '')
    for (const layout of LAYOUTS) expect(block(DOC, layout).replace(/^[ \t]+/gm, '')).toBe(base)
  })

  it('the ragged and tab arms really disagree about the margin within one level', () => {
    const flat = new Set(margins(block(DOC, 'flat')))
    expect([...flat]).toEqual([0])
    // `mix` alternates a two-space run and a tab at the same depth, so one depth has two widths
    const mix = block(DOC, 'mix')
    expect(mix).toContain('\t')
    expect(mix).toMatch(/^ {2}\S/m)
    // `rdown` puts a child shallower than its parent: somewhere a deeper line precedes a shallower one
    const down = margins(block(DOC, 'rdown'))
    expect(Math.max(...down)).toBeGreaterThan(Math.min(...down.filter((m) => m > 0)))
    expect(down.indexOf(Math.max(...down))).toBeLessThan(
      down.lastIndexOf(Math.min(...down.filter((m) => m > 0)))
    )
  })

  it('the canonical layout round-trips completely through the reference reader: the control ceiling', async () => {
    const parse = await nobjParse()
    const recall = async (layout: Layout) =>
      leafRecall(goldOf(DOC), await parse(block(DOC, layout), SCHEMA, { profile: 'full' }))
    const canon = await recall('ind2')
    expect(canon.total).toBe(LEAVES)
    expect(canon.hit).toBe(LEAVES)
    expect((await recall('flat')).total).toBe(LEAVES)
    // flat is the arm that DELETES the nesting cue: the reader still finds most values but the
    // nested shapes move, so it cannot be at the ceiling while the canonical arm is
    expect((await recall('flat')).hit).toBeLessThan(LEAVES)
    // mixed whitespace is the arm the reader cannot rebuild: its ceiling is below the canonical one
    expect((await recall('mix')).hit).toBeLessThan(canon.hit)
  })
})
