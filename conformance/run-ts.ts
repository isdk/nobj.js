// SPDX-License-Identifier: Apache-2.0
// Conformance runner (reference implementation): feeds every case in
// conformance/cases/*.json to the ISDK NObj parser and records the actual result.
//
// Run: npx tsx conformance/run-ts.ts [outfile]
// Output: JSON {impl, version, results:[{id, profile, match, expected, actual, error}]}

import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

// tsx may load this as CJS or ESM depending on the caller; support both.
const HERE = typeof __dirname !== 'undefined' ? __dirname : import.meta.dirname;

type Case = {
  id: string;
  profile: string;
  title: string;
  schema: any;
  input: string;
  options?: any;
  expected?: any;
  probe?: string;
  descriptive?: boolean;
};

function canon(v: any): any {
  if (Array.isArray(v)) return v.map(canon);
  if (v && typeof v === 'object') {
    const out: Record<string, any> = {};
    for (const k of Object.keys(v).sort()) out[k] = canon(v[k]);
    return out;
  }
  return v;
}

function deepEqual(a: any, b: any): boolean {
  return JSON.stringify(canon(a)) === JSON.stringify(canon(b));
}

/** The corpus stores x-sep as text ("/pat/flags"); revive it for this implementation. */
function reviveSchema(v: any): any {
  if (Array.isArray(v)) return v.map(reviveSchema);
  if (v && typeof v === 'object') {
    const out: any = {};
    for (const [k, val] of Object.entries(v)) out[k] = reviveSchema(val);
    if (typeof out['x-sep'] === 'string' && /^\/.*\/[a-z]*$/.test(out['x-sep'])) {
      const last = out['x-sep'].lastIndexOf('/');
      out['x-sep'] = new RegExp(out['x-sep'].slice(1, last), out['x-sep'].slice(last + 1));
    }
    return out;
  }
  return v;
}

/**
 * The reference implementation currently lives in the engine repository
 * (programable-prompt-engine/nobj-parse.next.ts) and has not yet been moved into
 * this package's src/. Point at it with NOBJ_REF, or pass the module path as
 * --impl <path>. Once it moves to src/nobj-parse.ts this default goes away.
 */
async function loadRef(modPath: string) {
  // --impl paths are given relative to the shell's cwd, but dynamic import()
  // resolves relative to this module — normalise to an absolute path first.
  const abs = modPath.startsWith('/') ? modPath : join(process.cwd(), modPath);
  const mod: any = await import(abs);
  const fn = mod.NObjParseNext;
  if (typeof fn !== 'function') throw new Error(`NObjParseNext not exported by ${modPath}`);
  return fn;
}

async function main() {
  const dir = join(HERE, 'cases');
  const files = readdirSync(dir).filter(f => f.endsWith('.json')).sort();
  const cases: Case[] = [];
  for (const f of files) {
    const doc = JSON.parse(readFileSync(join(dir, f), 'utf-8'));
    cases.push(...doc.cases);
  }

  const argv = process.argv.slice(2);
  const flag = (n: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  const refPath = flag('--impl') ?? process.env.NOBJ_REF
    ?? '../../ai-tool-agent/src/libs/ai-script/nobj-parse.next.ts';
  const label = flag('--label') ?? 'isdk-nobj-parse.next';
  const NObjParseNext = await loadRef(refPath);
  const results: any[] = [];
  for (const c of cases) {
    const entry: any = { id: c.id, profile: c.profile, title: c.title, probe: c.probe ?? null };
    const isProbe = c.expected === 'DIVERGENCE_PROBE' || c.descriptive === true;
    if (!isProbe) entry.expected = c.expected;
    try {
      const actual = await NObjParseNext(c.input, reviveSchema(c.schema), c.options ?? {});
      entry.actual = actual;
      if (!isProbe) entry.match = deepEqual(actual, c.expected);
    } catch (e: any) {
      entry.error = String(e?.message ?? e);
      if (!isProbe) entry.match = false;
    }
    results.push(entry);
  }

  const out = { impl: label, version: '0.1.0', suite: 'nobj-conformance/0.1.0', ref: refPath, results };
  const outPath = flag('--out') ?? join(HERE, `results-${label}.json`);
  writeFileSync(outPath, JSON.stringify(out, null, 2));

  const graded = results.filter(r => r.match !== undefined);
  const pass = graded.filter(r => r.match).length;
  console.log(`${out.impl}: ${pass}/${graded.length} graded cases pass`);
  for (const r of graded.filter(x => !x.match)) {
    console.log(`  FAIL ${r.id}  ${r.title}`);
    console.log(`    expected: ${JSON.stringify(r.expected)}`);
    console.log(`    actual:   ${JSON.stringify(r.actual)}${r.error ? `  error=${r.error}` : ''}`);
  }
  for (const r of results.filter(x => x.match === undefined)) {
    console.log(`  PROBE ${r.id}  actual=${JSON.stringify(r.actual)}${r.error ? ` error=${r.error}` : ''}`);
  }
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
