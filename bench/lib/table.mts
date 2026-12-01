// SPDX-License-Identifier: Apache-2.0
/**
 * Fixed-width text tables. Every table the bench prints goes through this so that two scripts
 * cannot disagree about column padding, and so a pasted table still aligns in a terminal, a log
 * file and a paper appendix.
 */

/** `row | row`, every cell padded to its column width (including the last column) */
export function printTable(rows: (string | number)[][]): string {
  if (!rows.length) return ''
  const width = rows[0].map((_, i) => Math.max(...rows.map((r) => String(r[i] ?? '').length)))
  return rows.map((r) => r.map((c, i) => String(c ?? '').padEnd(width[i])).join(' | ')).join('\n')
}

/** Which way a column hugs its edge; `none` writes a plain `---` separator. */
export type MdAlign = 'left' | 'right' | 'none'

/**
 * A markdown table in the layout this repository's formatter keeps: one space around a cell, a
 * three-hyphen separator carrying the alignment marker, no padding to the widest value — that is
 * `prettier-plugin-markdown-table-layout` with `tableLayout: "fixed"`, which `pnpm format` checks every
 * committed generated table against. A generator that writes `|:---|---:|` instead of `| :--- | ---: |`
 * is rewritten by the next format run, and a formatting diff that size hides the one line that moved.
 * `bench/lib/table.test.mts` pins the layout by running prettier on what this function returns, inside
 * this package so the repo's own `.prettierrc` applies.
 *
 * A `|` inside a cell is escaped, because a cell id like `hazard|json` would otherwise open a column.
 */
export function mdTable(
  header: (string | number)[],
  rows: (string | number)[][],
  align: MdAlign[] = header.map(() => 'none')
): string {
  const cell = (v: unknown) => String(v ?? '').replace(/\|/g, '\\|')
  // a cell carries one space on each side; an empty one carries a single space, which is how the
  // formatter writes the trailing blank cells a ragged arm table leaves (e.g. the spread row that
  // only applies to some tiers) — `| x | | |`, not `| x |  |  |`
  const line = (r: (string | number)[]) => `|${r.map((v) => (cell(v) ? ` ${cell(v)} ` : ' ')).join('|')}|`
  const sep = `| ${header
    .map((_, i) => {
      const a = align[i] ?? 'none'
      return a === 'left' ? ':---' : a === 'right' ? '---:' : '---'
    })
    .join(' | ')} |`
  return [line(header), sep, ...rows.map(line)].join('\n')
}
