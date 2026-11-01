// SPDX-License-Identifier: Apache-2.0
/** Tests for the empty-value pruning helper (data-level cleanup, not spec semantics). */
import { describe, expect, it } from 'vitest'
import { pruneEmptyValues } from '../src'

describe('pruneEmptyValues', () => {
  it('removes undefined, empty strings, empty arrays and empty objects', () => {
    expect(pruneEmptyValues({ a: undefined, b: '', c: [], d: {}, e: 'x' })).toEqual({ e: 'x' })
  })

  it('keeps false and 0 by default; removes them on request', () => {
    expect(pruneEmptyValues({ f: false, n: 0, s: '' })).toEqual({ f: false, n: 0 })
    expect(pruneEmptyValues({ f: false, n: 0, s: '' }, { includeFalse: true, includeZero: true })).toEqual({})
  })

  it('keeps null by default (null means "explicitly empty")', () => {
    expect(pruneEmptyValues({ a: null, b: 'x' })).toEqual({ a: null, b: 'x' })
    expect(pruneEmptyValues({ a: null, b: 'x' }, { includeNull: true })).toEqual({ b: 'x' })
  })

  it('recurses, and a container emptied by pruning is itself pruned', () => {
    expect(pruneEmptyValues({ outer: { inner: { deep: '' } }, list: [{ note: '' }] })).toEqual({})
  })

  // root container = level 1, its direct values level 2, …
  it('stops descending at maxDepth', () => {
    const value = { a: { b: { c: '', d: 'x' } } }
    expect(pruneEmptyValues(value, { maxDepth: 0 })).toEqual({ a: { b: { c: '', d: 'x' } } })
    expect(pruneEmptyValues(value, { maxDepth: 1 })).toEqual({ a: { b: { c: '', d: 'x' } } })
    expect(pruneEmptyValues(value, { maxDepth: 2 })).toEqual({ a: { b: { c: '', d: 'x' } } })
    expect(pruneEmptyValues(value, { maxDepth: 3 })).toEqual({ a: { b: { d: 'x' } } })
  })

  it('prunes empty array elements', () => {
    expect(pruneEmptyValues(['x', '', [], 'y'])).toEqual(['x', 'y'])
  })

  it('never prunes keys listed in keep', () => {
    expect(pruneEmptyValues({ id: '', name: '' }, { keep: ['id'] })).toEqual({ id: '' })
  })

  it('treats whitespace-only strings as blank by default', () => {
    expect(pruneEmptyValues({ a: '   ' })).toEqual({})
    expect(pruneEmptyValues({ a: '   ' }, { whitespaceIsBlank: false })).toEqual({ a: '   ' })
  })

  it('does not mutate the input', () => {
    const value = { a: '', b: { c: '' } }
    pruneEmptyValues(value)
    expect(value).toEqual({ a: '', b: { c: '' } })
  })
})
