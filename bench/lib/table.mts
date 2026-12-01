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

/** markdown variant, for a README or a paper appendix */
export function mdTable(header: (string | number)[], rows: (string | number)[][]): string {
  const line = (r: (string | number)[]) => `| ${r.map(c => String(c ?? '')).join(' | ')} |`
  return [line(header), `| ${header.map(() => '---').join(' | ')} |`, ...rows.map(line)].join('\n')
}
