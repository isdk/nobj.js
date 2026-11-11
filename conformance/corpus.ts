// SPDX-License-Identifier: Apache-2.0
/**
 * One reader for the conformance corpus, shared by every consumer:
 * the vitest runner, the report, the round-trip property and the validator.
 *
 * Two things used to be restated in three places and drifted apart (ISSUES I-6 and the
 * Python runner's grading rule), so they are defined once, here:
 *
 *   graded    — the case has an expectation, so a runner must assert it. A case whose
 *               expected value is `null` IS graded; only probes and descriptive cases are not.
 *   probe     — recorded but not adjudicated: `expected: "DIVERGENCE_PROBE"`, `probe: true`
 *               or `descriptive: true`. Its observed value still goes into the report.
 *   skipped   — a runner chose not to run it (profile not covered, kind not covered).
 *               A skipped graded case is a coverage gap and must be visible, never silent.
 *
 * The fingerprint (`corpusSha`) exists because a stale results file looks exactly like a
 * fresh one. Three bugs of that shape are on record (I-16, I-17, I-22), and mtime-based
 * guards survive neither a fresh checkout nor a different machine. Runners stamp the
 * fingerprint of what they actually read; the report refuses to merge anything else.
 *
 * The fingerprint algorithm is specified here and reimplemented in the other language:
 *   per file, sorted by path relative to the hashed directory:  "<path>\t<sha256-hex(bytes)>\n"
 *   the fingerprint is the sha256-hex of that concatenation.
 */
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

export const SUITE_ID = 'nobj-conformance'
export const SUITE_VERSION = '0.1.0'
export const SUITE = `${SUITE_ID}/${SUITE_VERSION}`

const HERE = typeof __dirname !== 'undefined' ? __dirname : import.meta.dirname!
export const CASES_DIR = join(HERE, 'cases')
export const PKG_ROOT = join(HERE, '..')

export type Case = {
  id: string
  profile: string
  title: string
  /** parse examples carry input text; render examples carry a value */
  input?: string
  value?: any
  kind?: string
  options?: any
  schema?: any
  expected?: any
  expectedDiagnostics?: any[]
  descriptive?: boolean
  /** recorded, not adjudicated: its value goes to the report, no assertion */
  probe?: boolean
  /** implementations this case does not apply to, e.g. render examples */
  skip_implementations?: string[]
  /** provenance: which ruling or issue adjudicated this expectation */
  ruling?: string
  source?: string
}

/** Corpus files are read in name order so the case order — and the report diff — is stable. */
export function caseFiles(dir = CASES_DIR): string[] {
  return readdirSync(dir)
    .filter(f => f.endsWith('.json'))
    .sort()
}

export function loadCases(dir = CASES_DIR): Case[] {
  return caseFiles(dir).flatMap(f => (JSON.parse(readFileSync(join(dir, f), 'utf-8')).cases as Case[]))
}

/** The corpus stores `x-sep` as text ("/pat/flags") because JSON has no RegExp. */
export function revive(v: any): any {
  if (Array.isArray(v))
    return v.map(revive)
  if (v && typeof v === 'object') {
    const out: any = {}
    for (const [k, val] of Object.entries(v))
      out[k] = revive(val)
    if (typeof out['x-sep'] === 'string' && /^\/.*\/[a-z]*$/.test(out['x-sep'])) {
      const last = out['x-sep'].lastIndexOf('/')
      out['x-sep'] = new RegExp(out['x-sep'].slice(1, last), out['x-sep'].slice(last + 1))
    }
    return out
  }
  return v
}

export function isProbe(c: Case): boolean {
  return c.probe === true || c.descriptive === true || c.expected === 'DIVERGENCE_PROBE'
}

/** `expected: null` is graded. Treating it as "no expectation" is how a runner silently stops testing. */
export function isGraded(c: Case): boolean {
  return 'expected' in c && c.expected !== undefined && !isProbe(c)
}

/** Profile-gated options: the corpus declares the profile, the parser honours it. */
export function caseOptions(c: Case): any {
  return { profile: c.profile, ...(c.options ?? {}) }
}

function sha256(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex')
}

/** Every file under `dir`, as [path relative to dir, bytes], sorted by path. */
function hashedFiles(dir: string): Array<[string, Buffer]> {
  const out: Array<[string, Buffer]> = []
  for (const f of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!f.isFile())
      continue
    const p = join(f.parentPath ?? dir, f.name)
    out.push([relative(dir, p).split(sep).join('/'), readFileSync(p)])
  }
  return out.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
}

export function fingerprint(files: Array<[string, Buffer]>): string {
  return sha256(files.map(([name, bytes]) => `${name}\t${sha256(bytes)}\n`).join(''))
}

export function corpusSha(dir = CASES_DIR): string {
  return fingerprint(hashedFiles(dir))
}

/** The JS runner also reads the implementation it tests; the Python core does not. */
export function srcSha(root = join(PKG_ROOT, 'src')): string {
  return fingerprint(hashedFiles(root))
}

export function currentStamps(): { corpus: string; src: string } {
  return { corpus: corpusSha(), src: srcSha() }
}

/**
 * Third-party dependencies whose behaviour is observable through NObj — so that a report the
 * paper quotes says which build of them it describes (the lesson in ISSUES I-22, applied to the
 * conformance report: `@isdk/json-repair`'s JSON fast path is on the read path since I-6).
 */
export function implDeps(root = PKG_ROOT): Record<string, string> {
  const deps: Record<string, string> = {}
  try {
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf-8'))
    for (const name of Object.keys({ ...(pkg.dependencies ?? {}) })) {
      try {
        deps[name] = JSON.parse(readFileSync(join(root, 'node_modules', name, 'package.json'), 'utf-8')).version
      } catch {
        deps[name] = 'unknown'
      }
    }
  } catch {
    /* no package.json: nothing to stamp */
  }
  return deps
}
