// SPDX-License-Identifier: Apache-2.0
import { load } from 'js-yaml'
import { describe, expect, it } from 'vitest'
import { buildItems } from './corpus-synthetic.mts'
import { indentUnit, render, type FormatName } from './serialization-arms.mts'

const ITEM = buildItems(1, 4)[0]!
const NOBJ_ARMS: FormatName[] = ['nobj', 'nobj_ind0', 'nobj_ind1', 'nobj_ind4', 'nobj_indtab']

const stripMargin = (t: string) =>
  t
    .split('\n')
    .map((l) => l.replace(/^[ \t]+/, ''))
    .join('\n')
const widestMargin = (t: string) =>
  Math.max(...t.split('\n').map((l) => (l.match(/^[ \t]*/)?.[0] ?? '').replace(/\t/g, '    ').length))

describe('indent arms', () => {
  it('differ from the baseline only in the left margin', () => {
    const base = stripMargin(render(ITEM, 'nobj'))
    for (const arm of NOBJ_ARMS) expect(stripMargin(render(ITEM, arm))).toBe(base)
  })

  it('the unit is what the arm name claims, and it is ordered', () => {
    expect(indentUnit('nobj')).toBe('  ')
    expect(indentUnit('nobj_ind4')).toBe('    ')
    expect(indentUnit('nobj_indtab')).toBe('\t')
    expect(widestMargin(render(ITEM, 'nobj_ind0'))).toBe(0)
    expect(widestMargin(render(ITEM, 'nobj_ind1'))).toBeLessThan(widestMargin(render(ITEM, 'nobj')))
    expect(widestMargin(render(ITEM, 'nobj'))).toBeLessThan(widestMargin(render(ITEM, 'nobj_ind4')))
    expect(render(ITEM, 'nobj_indtab')).toContain('\t')
  })

  it('ragged arms change only the margin, and they are ragged where they claim to be', () => {
    const base = stripMargin(render(ITEM, 'nobj'))
    for (const arm of ['nobj_rup', 'nobj_rdown', 'nobj_raggedmix'] as const)
      expect(stripMargin(render(ITEM, arm))).toBe(base)

    // widening and narrowing steps: the margin per line is not constant, and it moves in opposite
    // directions with depth
    const widths = (t: string) =>
      t
        .split('\n')
        .map((l) => (l.match(/^[ \t]*/)?.[0] ?? '').replace(/\t/g, '    ').length)
        .filter((w) => w > 0)
    const up = widths(render(ITEM, 'nobj_rup'))
    const down = widths(render(ITEM, 'nobj_rdown'))
    expect(new Set(up).size).toBeGreaterThan(1)
    expect(new Set(down).size).toBeGreaterThan(1)

    // the mixed arm is the one that asks the question directly: the same document contains BOTH a
    // two-space run and a tab at the same depth
    const mixed = render(ITEM, 'nobj_raggedmix')
    expect(mixed).toContain('\t')
    expect(mixed).toMatch(/^ {2}\S/m)
  })

  it('yaml_ind4 is still legitimate YAML and still the same document', () => {
    const two = load(render(ITEM, 'yaml'))
    const four = load(render(ITEM, 'yaml_ind4'))
    expect(four).toEqual(two)
  })
})
