// SPDX-License-Identifier: Apache-2.0
/**
 * The table layout the repo's formatter expects.
 *
 * `prettier-plugin-markdown-table-layout` with `tableLayout: "fixed"` pads each column to its widest
 * cell, sizes the separator to that width, and keeps alignment markers. Generated tables are committed
 * files (`paper/tables/`, `bench/tolerance/RESULTS.md`), so a generator that writes another layout is
 * rewritten on every `pnpm format` run — 160 lines of churn per round trip, which is how a formatting
 * run comes to hide a real diff. These tests pin the emitted layout to the formatter's, so generating
 * a table is idempotent under `pnpm format`. The expected strings were read out of `prettier --write`
 * output, not invented; the last test says so in the only way that counts.
 */
import { describe, it, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mdTable } from './table.mts'

describe('markdown tables come out in the layout the formatter keeps', () => {
  it('pads each column to its widest cell and sizes the separator to it', () => {
    expect(mdTable(['a', 'b'], [['x', '1'], ['wide cell', '22']], ['left', 'right'])).toBe(
      ['| a         |   b |', '| :-------- | --: |', '| x         |   1 |', '| wide cell |  22 |'].join('\n')
    )
  })

  it('never lets a column narrower than three characters set a separator below three', () => {
    expect(mdTable(['a', 'b'], [['x', '1']], ['left', 'right'])).toBe(
      ['| a   |   b |', '| :-- | --: |', '| x   |   1 |'].join('\n')
    )
  })

  it('leaves alignment markers off when the caller asks for none', () => {
    expect(mdTable(['name', 'n'], [['alpha', '3']])).toBe(['| name  | n   |', '| ----- | --- |', '| alpha | 3   |'].join('\n'))
  })

  it('escapes a pipe inside a cell and pads as the formatter does', () => {
    expect(mdTable(['g', 'v'], [['hazard|json', '1']], ['left', 'right'])).toBe(
      ['| g            |   v |', '| :----------- | --: |', '| hazard\\|json |   1 |'].join('\n')
    )
  })

  it('what the generator writes is what prettier writes back', () => {
    const table = mdTable(
      ['output group', 'L0', 'L7'],
      [
        ['hazard|json', '0.0', '81.3'],
        ['plain|freeform', '0.0', '100.0'],
      ],
      ['left', 'right', 'right']
    )
    const dir = mkdtempSync(join(tmpdir(), 'mdtable-'))
    const file = join(dir, 't.md')
    writeFileSync(file, `${table}\n`)
    execFileSync('npx', ['prettier', '--write', file], { stdio: 'ignore' })
    expect(readFileSync(file, 'utf-8')).toBe(`${table}\n`)
  })
})
