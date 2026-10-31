// SPDX-License-Identifier: Apache-2.0
/**
 * The conformance corpus, executed as ordinary unit tests so that the same
 * command verifies unit tests and spec conformance.
 *
 * Right now the reference implementation still lives in ai-tool-agent (step S2
 * moves it into ../src). Override with NOBJ_REF if you want to test another copy.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';

// step S2: import { NObjParseNext } from '../src/index'
// @ts-expect-error moved by step S2; path is intentional until then
import { NObjParseNext } from '../../ai-tool-agent/src/libs/ai-script/nobj-parse.next'

type Case = {
  id: string;
  profile: string;
  title: string;
  schema: any;
  input: string;
  options?: any;
  expected?: any;
  descriptive?: boolean;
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
function record(c: Case, actual: any, error?: string) {
  observed.push({ id: c.id, profile: c.profile, title: c.title, probe: (c as any).probe ?? null, expected: c.expected, actual, error });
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

const graded = cases.filter(c => c.expected !== undefined && c.expected !== 'DIVERGENCE_PROBE' && !c.descriptive);
const probes = cases.filter(c => !graded.includes(c));

describe('conformance: graded cases', () => {
  it.each(graded)('$id — $title', async c => {
    let actual: any;
    try {
      actual = await NObjParseNext(c.input, revive(c.schema), c.options ?? {});
    } catch (e: any) {
      record(c, undefined, String(e?.message ?? e));
      throw e;
    }
    record(c, actual);
    expect(actual).toEqual(c.expected);
  });
});

describe('conformance: open questions (recorded, not judged)', () => {
  it.each(probes)('$id — $title', async c => {
    // a probe only has to not throw; its value goes into the report
    const probeActual = await NObjParseNext(c.input, revive(c.schema), c.options ?? {});
    record(c, probeActual);
    expect(probeActual).toBeDefined();
  });
});
