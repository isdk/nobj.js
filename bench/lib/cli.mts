// SPDX-License-Identifier: Apache-2.0
/**
 * Command-line options.
 *
 * Both collectors and most analyzers take options in two spellings (`--x y` and `--x=y`). Accepting
 * only one was a real bug class here: an option typed the other way was silently ignored and the run
 * silently used the default, which reads like a measured result (ISSUES I-17).
 */

/** value of `--name`, or `dflt`; accepts `--name value` and `--name=value` */
export function flag(name: string, dflt: string): string {
  return flagOpt(name) ?? dflt
}

/** value of `--name` when present. `--name --other` is NOT a value: the next option, not a string. */
export function flagOpt(name: string): string | undefined {
  const eq = process.argv.find(a => a.startsWith(`--${name}=`))
  if (eq) return eq.slice(name.length + 3)
  const i = process.argv.indexOf(`--${name}`)
  if (i < 0) return undefined
  const next = process.argv[i + 1]
  return next === undefined || next.startsWith('--') ? undefined : next
}

/** numeric option; a non-numeric value is an error, not a silent NaN */
export function numFlag(name: string, dflt: number): number {
  const v = flagOpt(name)
  if (v === undefined) return dflt
  const n = Number(v)
  if (!Number.isFinite(n)) throw new Error(`--${name} expects a number, got ${JSON.stringify(v)}`)
  return n
}

/** comma-separated list option */
export function listFlag(name: string, dflt: string[]): string[] {
  return (flag(name, dflt.join(',')))
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)
}

/** bare `--name` switch */
export function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`) || process.argv.includes(`--${name}=1`)
}

/** everything that is not an option: the input files */
export function positional(): string[] {
  return process.argv.slice(2).filter(a => !a.startsWith('--'))
}

/** refuse to run on an option name the script does not know (typo != default) */
export function knownFlags(known: string[]): void {
  const unknown = process.argv
    .slice(2)
    .filter(a => a.startsWith('--'))
    .map(a => a.split('=')[0].slice(2))
    .filter(n => !known.includes(n))
  if (unknown.length) throw new Error(`unknown option(s): ${unknown.map(u => `--${u}`).join(', ')}`)
}
