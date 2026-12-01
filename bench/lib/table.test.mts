// SPDX-License-Identifier: Apache-2.0
/**
 * The table layout the repo's formatter keeps.
 *
 * `pnpm format` checks every committed markdown, and the generated tables (`paper/tables/`,
 * `bench/tolerance/RESULTS.md`) are committed. With `prettier-plugin-markdown-table-layout` and
 * `tableLayout: "fixed"`, the house layout is one space around a cell and a three-hyphen separator
 * carrying the alignment marker — not padding to the widest value. A generator that writes `|:---|---:|`
 * is rewritten on the next format run, which puts a formatting diff over the line that actually moved.
 * These tests pin the emitted layout, the last one against prettier itself.
 */
import { describe, it, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { mdTable } from './table.mts'

describe('markdown tables come out in the layout the formatter keeps', () => {
  it('puts one space around each cell and marks alignment in the separator', () => {
    expect(
      mdTable(
        ['arm', 'acc%', 'Δpp'],
        [
          ['display', '91.4', '-37.8'],
          ['snake', '85.6', '-27.8'],
        ],
        ['left', 'right', 'right']
      )
    ).toBe(
      [
        '| arm | acc% | Δpp |',
        '| :--- | ---: | ---: |',
        '| display | 91.4 | -37.8 |',
        '| snake | 85.6 | -27.8 |',
      ].join('\n')
    )
  })

  it('leaves alignment markers off when the caller asks for none', () => {
    expect(mdTable(['name', 'n'], [['alpha', '3']])).toBe(
      ['| name | n |', '| --- | --- |', '| alpha | 3 |'].join('\n')
    )
  })

  it('escapes a pipe inside a cell so it cannot open a column', () => {
    expect(mdTable(['group', 'L7'], [['hazard|json', '81.3']], ['left', 'right'])).toBe(
      ['| group | L7 |', '| :--- | ---: |', '| hazard\\|json | 81.3 |'].join('\n')
    )
  })

  it('writes the blank cells a ragged table leaves the way the formatter does', () => {
    expect(
      mdTable(
        ['a', 'b', 'c'],
        [
          ['x', '', ''],
          ['y', '1', '2'],
        ],
        ['left', 'right', 'right']
      )
    ).toBe(['| a | b | c |', '| :--- | ---: | ---: |', '| x | | |', '| y | 1 | 2 |'].join('\n'))
  })

  it('does not pad: a cell of one character and a cell of thirty share one layout', () => {
    const table = mdTable(
      ['a', 'b'],
      [['x', 'a very long value indeed, over thirty characters']],
      ['left', 'right']
    )
    expect(table.split('\n').every((l) => l.startsWith('| ') && l.endsWith(' |'))).toBe(true)
    expect(table).toContain('| a | b |')
  })

  it('what the generator writes is what prettier writes back', () => {
    const table = mdTable(
      ['output group', 'L0', 'L7'],
      [
        ['hazard|json', '0.0', '81.3'],
        ['plain|freeform', '0.0', '100.0'],
        ['spread (max − min)', '', ''],
      ],
      ['left', 'right', 'right']
    )
    // inside this package, so `.prettierrc` (and the table plugin) applies to the run
    const dir = mkdtempSync(join(import.meta.dirname, '.layout-'))
    const file = join(dir, 't.md')
    try {
      writeFileSync(file, `${table}\n`)
      execFileSync('npx', ['prettier', '--write', file], { stdio: 'ignore' })
      expect(readFileSync(file, 'utf-8')).toBe(`${table}\n`)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
