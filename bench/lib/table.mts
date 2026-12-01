// SPDX-License-Identifier: Apache-2.0
/**
 * Fixed-width text tables. Every table the bench prints goes through this so that two scripts
 * cannot disagree about column padding, and so a pasted table still aligns in a terminal, a log
 * file and a paper appendix.
 */

/** `row | row`, every cell padded to its column width (including the last column) */
export function printTable(rows: (string | number)[][]): string {
  if (!rows.length) return ''
  const width = rows[0].map((_, i) => Math.max(...rows.map(r => String(r[i] ?? '').length)))
  return rows.map(r => r.map((c, i) => String(c ?? '').padEnd(width[i])).join(' | ')).join('\n')
}

/** Which way a column hugs its edge; `none` writes a plain `---` separator. */
export type MdAlign = 'left' | 'right' | 'none'

/**
 * A markdown table in the layout this repository's formatter keeps: one space around a cell, every
 * column padded to its widest cell, the separator sized to that width, alignment markers preserved.
 * `prettier-plugin-markdown-table-layout` (`tableLayout: "fixed"`) produces exactly this, and generated
 * tables are committed files — so a generator that writes another layout is rewritten on every
 * `pnpm format` run, and a 160-line formatting diff hides the one line that actually changed.
 * `bench/lib/table.test.mts` pins the layout to the formatter's, including a run of prettier itself.
 *
 * A `|` inside a cell is escaped, because a cell id like `hazard|json` would otherwise open a column.
 */
export function mdTable(
  header: (string | number)[],
  rows: (string | number)[][],
  align: MdAlign[] = header.map(() => 'none')
): string {
  const cell = (v: unknown) => String(v ?? '').replace(/\|/g, '\\|')
  const at = (i: number) => align[i] ?? 'none'
  const width = header.map((h, i) => Math.max(3, cell(h).length, ...rows.map((r) => cell(r[i] ?? '').length)))
  const line = (r: (string | number)[]) =>
    `| ${r.map((v, i) => (at(i) === 'right' ? cell(v).padStart(width[i]) : cell(v).padEnd(width[i]))).join(' | ')} |`
  const sep = `| ${header
    .map((_, i) => {
      const dashes = '-'.repeat(width[i])
      return at(i) === 'left' ? `:${dashes.slice(1)}` : at(i) === 'right' ? `${dashes.slice(0, -1)}:` : dashes
    })
    .join(' | ')} |`
  return [line(header), sep, ...rows.map(line)].join('\n')
}
