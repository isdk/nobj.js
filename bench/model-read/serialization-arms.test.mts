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

  it('yaml_ind4 is still legitimate YAML and still the same document', () => {
    const two = load(render(ITEM, 'yaml'))
    const four = load(render(ITEM, 'yaml_ind4'))
    expect(four).toEqual(two)
  })
})
