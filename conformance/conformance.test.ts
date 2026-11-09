// SPDX-License-Identifier: Apache-2.0
/**
 * The conformance corpus, executed as ordinary unit tests so that the same
 * command verifies unit tests and spec conformance.
 *
 * The reference implementation lives in ../src/nobj-parse.ts. Override the
 * implementation under test with conformance/run-ts.ts --impl <path> --label <name>.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';

// the implementation now lives in this package (step S2 done)
import { NObjParseNext, stringifyNObj } from '../src'

type Case = {
  id: string;
  profile: string;
  title: string;
  schema: any;
  /** parse examples carry input text; render examples carry a value */
  input?: string;
  value?: any;
  kind?: string;
  options?: any;
  expected?: any;
  expectedDiagnostics?: any[];
  descriptive?: boolean;
  /** true when the case is recorded but not adjudicated (its value goes to the report, no assert) */
  probe?: boolean;
};

const dir = join(import.meta.dirname!, 'cases');
const cases: Case[] = readdirSync(dir)
  .filter(f => f.endsWith('.json'))
  .sort()
  .flatMap(f => JSON.parse(readFileSync(join(dir, f), 'utf-8')).cases);

/** The corpus stores x-sep as text ("/pat/flags"). */
function revive(v: any): any {
  if (Array.isArray(v)) return v.map(revive);
  if (v && typeof v === 'object') {
    const out: any = {};
    for (const [k, val] of Object.entries(v)) out[k] = revive(val);
    if (typeof out['x-sep'] === 'string' && /^\/.*\/[a-z]*$/.test(out['x-sep'])) {
      const last = out['x-sep'].lastIndexOf('/');
      out['x-sep'] = new RegExp(out['x-sep'].slice(1, last), out['x-sep'].slice(last + 1));
    }
    return out;
  }
  return v;
}

const IMPL_LABEL = process.env.NOBJ_LABEL ?? 'nobj-ref'
const observed: any[] = [];
function record(c: Case, actual: any, error?: string, diagnostics?: any[]) {
  observed.push({ id: c.id, profile: c.profile, title: c.title, kind: c.kind ?? 'object', probe: (c as any).probe ?? null, expected: c.expected, actual, diagnostics, error });
}

/** One execution path per example kind; both share the profile-gated options. */
async function runCase(c: Case): Promise<{ actual: any; diagnostics: any[] }> {
  const diagnostics: any[] = [];
  const options = { ...caseOptions(c), onDiagnostic: (d: any) => diagnostics.push(d) };
  if (c.kind === 'render')
    return { actual: stringifyNObj(c.value, revive(c.schema), options), diagnostics };
  return { actual: await NObjParseNext(c.input!, revive(c.schema), options), diagnostics };
}

/** Text comparison ignores trailing whitespace only — indentation is normative. */
function sameText(actual: any, expected: any) {
  return typeof actual === 'string' && actual.replace(/\s+$/, '') === String(expected).replace(/\s+$/, '');
}

afterAll(() => {
  // mirror what the CLI runner produces so conformance/report.ts can merge both
  const results = observed.map(x => ({
    ...x,
    match:
      x.expected === undefined || x.expected === 'DIVERGENCE_PROBE'
        ? undefined
        : JSON.stringify(x.actual ?? null) === JSON.stringify(x.expected)
  }));
  writeFileSync(
    join(import.meta.dirname!, `results-${IMPL_LABEL}.json`),
    JSON.stringify({ impl: IMPL_LABEL, version: '0.1.0', suite: 'nobj-conformance/0.1.0', via: 'vitest', results }, null, 2) + '\n'
  );
});

/** Profile-gated options: the corpus declares the profile, the parser honours it. */
function caseOptions(c: Case): any {
  return { profile: c.profile, ...(c.options ?? {}) }
}

const graded = cases.filter(c => c.expected !== undefined && c.expected !== 'DIVERGENCE_PROBE' && !c.descriptive);
const probes = cases.filter(c => !graded.includes(c));

describe('conformance: graded cases', () => {
  it.each(graded)('$id — $title', async c => {
    let actual: any;
    let diagnostics: any[] = [];
    try {
      ({ actual, diagnostics } = await runCase(c));
    } catch (e: any) {
      record(c, undefined, String(e?.message ?? e));
      throw e;
    }
    record(c, actual, undefined, diagnostics);
    if (c.kind === 'render') {
      expect(sameText(actual, c.expected)).toBe(true);
    } else {
      expect(actual).toEqual(c.expected);
    }
    if (c.expectedDiagnostics !== undefined)
      expect(diagnostics).toEqual(c.expectedDiagnostics);
  });
});

describe('conformance: open questions (recorded, not judged)', () => {
  if (!probes.length) {
    // Every case is adjudicated. Kept as an assertion so an unadjudicated case cannot
    // slip in silently: it re-opens this suite the moment a probe appears.
    it('no open probes remain in the corpus', () => {
      expect(cases.filter(c => c.probe || c.expected === 'DIVERGENCE_PROBE' || c.descriptive)).toEqual([])
    })
  }
  it.each(probes)('$id — $title', async c => {
    // a probe only has to not throw; its value goes into the report
    const { actual: probeActual, diagnostics } = await runCase(c);
    record(c, probeActual, undefined, diagnostics);
    expect(probeActual).toBeDefined();
  });
});
