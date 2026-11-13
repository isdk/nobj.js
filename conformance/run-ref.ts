// SPDX-License-Identifier: Apache-2.0
/**
 * The engineering implementation's results envelope, built in memory.
 *
 * Two consumers, and the split is the point:
 *   - `conformance.test.ts` asserts each case and then drops the envelope into the git-ignored
 *     run-log directory, where `report.ts` can merge it;
 *   - `report.test.ts` merges envelopes it obtained by *executing* the implementations, so it
 *     cannot pass on a run log somebody committed earlier (see I-31 and run-logs.test.ts).
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  SUITE,
  type Case,
  type Result,
  type Run,
  caseMatches,
  caseOptions,
  isGraded,
  loadCases,
  revive,
} from '@isdk/nobj-conformance'
import { currentStamps, implDeps } from './stamps'
import { NObjParseNext, stringifyNObj } from '../src'

/**
 * Run logs live in *this* package: the envelope describes the implementation this repository runs,
 * and it is regenerable, therefore not version-controlled (I-31). The suite package keeps its own
 * `.out/` for the core-profile implementation it runs.
 */
const HERE = typeof __dirname !== 'undefined' ? __dirname : import.meta.dirname!
export const OUT_DIR = join(HERE, '.out')

export type Row = Result & { diagnostics?: unknown[] }

/** One execution path per example kind; both share the profile-gated options. */
export async function runRefCase(c: Case): Promise<{ actual: any; diagnostics: unknown[] }> {
  const diagnostics: unknown[] = []
  const options = { ...caseOptions(c), onDiagnostic: (d: unknown) => diagnostics.push(d) }
  if (c.kind === 'render') {
    if (c.value === undefined) throw new Error(`${c.id}: a render case needs \`value\` (validateCorpus agrees)`)
    return { actual: stringifyNObj(c.value, revive(c.schema), options), diagnostics }
  }
  if (typeof c.input !== 'string') throw new Error(`${c.id}: a parse case needs \`input\` (validateCorpus agrees)`)
  return { actual: await NObjParseNext(c.input, revive(c.schema), options), diagnostics }
}

export function refLabel(): string {
  return process.env.NOBJ_LABEL ?? 'nobj-ref'
}

/** The row shape report.ts expects: `match` exists only for graded cases. */
export function refRow(c: Case, actual: any, diagnostics: unknown[] = [], error?: string): Row {
  const row: Row = {
    id: c.id,
    profile: c.profile,
    title: c.title,
    kind: c.kind ?? 'object',
    probe: c.probe ?? null,
    expected: c.expected,
    actual,
    diagnostics,
    ...(error !== undefined ? { error } : {})
  }
  if (isGraded(c)) row.match = caseMatches(actual, c.expected)
  return row
}

export function refEnvelopeOf(label: string, rows: Row[]): Run {
  return {
    impl: label,
    role: 'reference',
    version: '0.1.0',
    suite: SUITE,
    profiles: ['core-0.1', 'full'],
    kinds: ['object', 'render'],
    via: 'in-process',
    stamps: currentStamps(),
    deps: implDeps(),
    results: rows
  }
}

/** Execute every case (never used by the assertion suite — that reports per case). */
export async function refEnvelope(cases: Case[] = loadCases()): Promise<Run> {
  const rows: Row[] = []
  for (const c of cases) {
    try {
      const { actual, diagnostics } = await runRefCase(c)
      rows.push(refRow(c, actual, diagnostics))
    } catch (e: any) {
      rows.push(refRow(c, undefined, [], String(e?.message ?? e)))
    }
  }
  return refEnvelopeOf(refLabel(), rows)
}

export function writeEnvelope(env: Run, dir = OUT_DIR): string {
  mkdirSync(dir, { recursive: true })
  const path = join(dir, `results-${env.impl}.json`)
  writeFileSync(path, JSON.stringify(env, null, 2) + '\n')
  return path
}
