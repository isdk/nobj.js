// SPDX-License-Identifier: Apache-2.0
/**
 * How far the benchmark's read-side renderings are from the package writer's output.
 *
 * The read-side arms of §5 are produced by `bench/model-read/serialization-arms.mts`, not by
 * `stringifyNObj`: the collector's arm renderer is a second implementation of the same shape, pinned
 * byte for byte by `serialization-arms.test.mts`. The manuscript names which renderer produced a byte,
 * so the distance between the two has to be asserted rather than assumed. It is one decision wide:
 * the package quotes a string that looks like a number (`0644` -> `"0644"`), which is exactly the
 * hazard the hostile-construct arm creates on purpose. Both profiles quote it, so it is a writer
 * choice, not a profile choice — and `core-0.1` additionally writes the canonical key instead of the
 * schema `name`, which is what keeps a core rendering re-readable by a core reader.
 */
import { expect, it } from 'vitest'
import { buildItems, FACTS } from '../bench/model-read/corpus-synthetic.mts'
import { render } from '../bench/model-read/serialization-arms.mts'
import { stringifyNObj } from '../src'

/** the depth-1 snake arm and the value+schema that would produce it, from one source of facts */
function pair(nFacts = 8) {
  const [item] = buildItems(1, 1, FACTS, nFacts)
  const properties: Record<string, any> = {}
  const value: Record<string, any> = {}
  for (const leaf of item.leaves) {
    properties[leaf.fact.key] = {
      type:
        typeof leaf.value === 'number' ? 'number' : typeof leaf.value === 'boolean' ? 'boolean' : 'string',
    }
    value[leaf.fact.key] = leaf.value
  }
  return {
    arm: render(item, 'nobj_snake', 'en').trim().split('\n'),
    value,
    schema: { type: 'object', properties },
  }
}

it('the arm renderer and the package writer differ only by quoting a numeric-looking string', () => {
  const { arm, value, schema } = pair()
  for (const profile of ['full', 'core-0.1'] as const) {
    const pkg = stringifyNObj(value, schema, { profile }).trim().split('\n')
    expect(pkg.length, `${profile}: line count`).toBe(arm.length)
    const differ = arm
      .map((line, i) => ({ armLine: line, pkgLine: pkg[i] }))
      .filter((d) => d.armLine !== d.pkgLine)
    // every difference is the writer protecting a value that would re-read as a number
    for (const d of differ) {
      expect(d.armLine, `${profile}: unexpected difference ${d.armLine}`).toMatch(/^[\w ]+: [\d._-]+$/)
      expect(d.pkgLine, `${profile}: the writer should only add quotes`).toBe(
        d.armLine.replace(/: (.+)$/, ': "$1"')
      )
    }
    expect(differ.length, `${profile}: at least one quoted value is expected`).toBeGreaterThan(0)
  }
})

it('only the full profile writes the schema name; core writes the canonical key', () => {
  const value = { customer_name: 'Grace Hopper' }
  const schema = {
    type: 'object',
    properties: { customer_name: { type: 'string', name: 'Customer name' } },
  }
  expect(stringifyNObj(value, schema)).toBe('Customer name: Grace Hopper')
  expect(stringifyNObj(value, schema, { profile: 'core-0.1' })).toBe('customer_name: Grace Hopper')
})
