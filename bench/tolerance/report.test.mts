// SPDX-License-Identifier: Apache-2.0
/**
 * A ladder result must say which code produced it — and must stop being renderable when that code
 * can no longer be checked out. `RESULTS.md` feeds the paper's C2/C3 numbers, so "we ran it
 * somewhere" is not good enough.
 */
import { describe, expect, it } from 'vitest'
import type { SerialisableProvenance } from '../../conformance/provenance.ts'
import type { LadderRun } from './collect.mts'
import { render } from './report.mts'

const code = (over: Partial<SerialisableProvenance> = {}): SerialisableProvenance => ({
  commit: 'aaa1111',
  dirtyPaths: [],
  srcSha: 's'.repeat(64),
  deps: { '@isdk/json-repair': '0.1.2' },
  corpus: 'c'.repeat(64),
  scorerSha: 'k'.repeat(64),
  scorerDirtyPaths: [],
  suite: { commit: 'bbb2222', dirtyPaths: [], sha: 'g'.repeat(64) },
  ...over,
})

const run = (over: Partial<LadderRun> = {}): LadderRun =>
  ({
    file: 'bench/model-write/out/writer-1b.jsonl',
    inputSha: 'i'.repeat(64),
    cells: [],
    exactCells: [],
    deltas: [],
    distance: [],
    compliance: [],
    maps: [],
    provenance: { rows: 64, fenced: 9, strictJsonParses: 0 },
    ...over,
  }) as LadderRun

const current = { corpus: 'c'.repeat(64), commit: 'zzz9999' }
/** never hash the real recorded replies in a unit test: the byte check is what is under test */
const bytes =
  (sha: string | null = 'i'.repeat(64)) =>
  () =>
    sha
const ok = (over: Partial<LadderRun> = {}, stamps = code(), hash: string | null = 'i'.repeat(64)) =>
  render([run({ code: stamps, ...over })], current, bytes(hash))

describe('a ladder result carries the code that scored it', () => {
  it('a clean, matching stamp renders, and names the collection commit — not the render commit', () => {
    const { lines, refused } = ok()
    expect(refused).toEqual([])
    expect(lines.join('\n')).toContain('采数时实现 commit `aaa1111`')
    expect(lines.join('\n')).toContain('判据包 commit `bbb2222`')
    expect(lines.join('\n')).toContain('输入字节 sha `iiiiiiiiiiii`')
    expect(lines.join('\n')).toContain('本次生成时 HEAD 是 `zzz9999`')
    // the fingerprints are what a re-run is compared against
    expect(lines.join('\n')).toContain('评分代码')
  })

  it('scoring code that was uncommitted stops the render', () => {
    const { lines, refused } = ok({}, code({ dirtyPaths: ['bench/tolerance/ladder.mts'] }))
    expect(lines).toEqual([])
    expect(refused.join('\n')).toContain('未提交')
    expect(refused.join('\n')).toContain('writer-1b.jsonl')
  })

  it('uncommitted scoring code stops the render, even when the implementation is committed', () => {
    const { lines, refused } = ok({}, code({ scorerDirtyPaths: ['bench/tolerance/ladder.mts'] }))
    expect(lines).toEqual([])
    expect(refused.join('\n')).toContain('评分代码未提交')
    expect(refused.join('\n')).toContain('bench/tolerance/ladder.mts')
  })

  it('numbers measured against an older corpus are refused, with both fingerprints named', () => {
    const { refused } = ok({}, code({ corpus: 'oldcorpus'.padEnd(64, '0') }))
    expect(refused.join('\n')).toContain('判据已变')
    expect(refused.join('\n')).toContain('oldcorpus')
  })

  it('a recorded set with no stamp at all cannot be rendered — silence is not a result', () => {
    const { lines, refused } = ok({ code: undefined })
    expect(lines).toEqual([])
    expect(refused.join('\n')).toContain('没有记录代码状态')
  })

  it('the recorded model output is hashed, and a changed byte set is refused with both hashes', () => {
    const { refused } = ok({}, code(), 'changed'.padEnd(64, '0'))
    expect(refused.join('\n')).toContain('模型输出字节已变')
    expect(refused.join('\n')).toContain('iiiiiiiiiiii')
    expect(refused.join('\n')).toContain('changed00000')
  })

  it('a recorded set with no byte hash cannot be rendered: "some replies" is not an input', () => {
    const { lines, refused } = ok({ inputSha: undefined })
    expect(lines).toEqual([])
    expect(refused.join('\n')).toContain('没有记录输入字节')
  })

  it('a missing input file is named, not hidden: the hash stays the citation, but nobody can re-check it', () => {
    const { lines, refused, uncheckable } = ok({}, code(), null)
    expect(refused).toEqual([])
    expect(uncheckable.join('\n')).toContain('不在本地')
    expect(uncheckable.join('\n')).toContain('iiiiiiiiiiii')
    expect(lines.join('\n')).toContain('输入字节 sha `iiiiiiiiiiii`')
  })

  it('one dirty set out of two stops the whole report: the numbers are paired across sets', () => {
    const { refused } = render(
      [run({ code: code() }), run({ file: 'other.jsonl', code: code({ dirtyPaths: ['src/x.ts'] }) })],
      current,
      bytes()
    )
    expect(refused.length).toBe(1)
    expect(refused[0]).toContain('other.jsonl')
  })

  it('uncommitted dependency code at capture stops the render — the reader IS that dependency (I-39)', () => {
    const { lines, refused } = ok({}, code({ depDirty: { '@isdk/json-repair': ['src/repair.ts'] } }))
    expect(lines).toEqual([])
    expect(refused.join('\n')).toContain('@isdk/json-repair')
    expect(refused.join('\n')).toContain('src/repair.ts')
  })

  it('a stamp whose dependency line names only a version is reported against what is installed now', () => {
    const { lines, refused } = render(
      [run({ code: code() })],
      { ...current, deps: { '@isdk/json-repair': '0.1.3+cd01877' } },
      bytes()
    )
    // an old stamp is not voided after the fact, but it must not read as a guarantee either
    expect(refused).toEqual([])
    expect(lines.join('\n')).toContain('0.1.2')
    expect(lines.join('\n')).toContain('0.1.3+cd01877')
  })

  it('a dependency line that matches what is installed says nothing extra', () => {
    const { lines } = render(
      [run({ code: code({ deps: { '@isdk/json-repair': '0.1.3+cd01877' } }) })],
      { ...current, deps: { '@isdk/json-repair': '0.1.3+cd01877' } },
      bytes()
    )
    expect(lines.join('\n')).not.toContain('采数时记的是')
  })
})
