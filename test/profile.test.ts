// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import { PROFILE_CORE, PROFILE_FULL } from '../src/index'

describe('package skeleton', () => {
  it('declares both conformance profiles', () => {
    expect(PROFILE_CORE).toBe('core-0.1')
    expect(PROFILE_FULL).toBe('full')
  })
})
