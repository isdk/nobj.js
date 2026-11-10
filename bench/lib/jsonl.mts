// SPDX-License-Identifier: Apache-2.0
/**
 * JSONL row store. Every collector writes one row per call; every analyzer reads rows back.
 * A malformed line is a hard error naming the file and line: a truncated experiment file that
 * silently grades as "fewer rows" is the failure class recorded in ISSUES I-17.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

/** parse one file into typed rows; throws with file:line on a bad line */
export function readRows<T = Record<string, any>>(file: string): T[] {
  const out: T[] = []
  const text = readFileSync(file, 'utf8')
  text.split('\n').forEach((line, i) => {
    if (!line.trim()) return
    try {
      out.push(JSON.parse(line) as T)
    } catch (e: any) {
      throw new Error(`${file}:${i + 1}: not a JSON line (${e?.message ?? e})`)
    }
  })
  return out
}

/** several files (or a glob expanded by the shell) into one row list */
export function readMany<T = Record<string, any>>(files: string[]): T[] {
  return files.flatMap(f => readRows<T>(f))
}

/** the experiment rows a directory holds (`.jsonl` only; `.log` files are regenerable noise) */
export function outFiles(dir: string): string[] {
  if (!existsSync(dir)) throw new Error(`no such directory: ${dir}`)
  return readdirSync(dir)
    .filter(f => f.endsWith('.jsonl'))
    .sort()
    .map(f => `${dir}/${f}`)
}

/** write rows atomically enough for a bench: one file, one write, trailing newline */
export function writeRows(file: string, rows: unknown[]): void {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, rows.map(r => JSON.stringify(r)).join('\n') + '\n')
}

/**
 * Describe what a re-run is about to truncate. The JSONL files *are* the evidence, so a collector
 * prints this before writing instead of silently replacing a previous run (a smoke run once
 * clobbered a real one through the default --out path).
 */
export function describeExisting(file: string): string | null {
  if (!existsSync(file)) return null
  let rows: Record<string, any>[]
  try {
    rows = readRows(file)
  } catch (e: any) {
    return `${file} exists but does not parse (${e?.message ?? e}); it will be replaced`
  }
  if (!rows.length) return `${file} exists and holds 0 rows`
  const first = rows[0]
  const design = ['model', 'corpus', 'arm', 'format', 'qstyle', 'lang']
    .filter(k => first[k] !== undefined)
    .map(k => `${k}=${first[k]}`)
    .join(' ')
  const blocks = [...new Set(rows.map(r => r.block).filter(x => x !== undefined))].join('|')
  return `${file} exists: ${rows.length} rows (${design}${blocks ? `, blocks=${blocks}` : ''})`
}
