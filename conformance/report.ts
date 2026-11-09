// SPDX-License-Identifier: Apache-2.0
/**
 * Merge conformance results from every implementation and produce a divergence report.
 *
 *   npx tsx conformance/run-ts.ts conformance/results-ts.json
 *   npx tsx conformance/report.ts                 # -> conformance/REPORT.md / REPORT.json
 */
import { readFileSync, readdirSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const HERE = typeof __dirname !== 'undefined' ? __dirname : import.meta.dirname;

type Result = { id: string; profile: string; title: string; match?: boolean; expected?: any; actual?: any; error?: string; probe?: string | null; skipped?: string };
type Run = { impl: string; version: string; results: Result[] };

/**
 * A stale results file looks exactly like a fresh one, and a runner that fails quietly (bad `--impl`
 * path, missing module) leaves the previous run's file in place. Measured cost: a report claiming
 * "0 divergences" while the reference results predated the changes being checked. Guard: compare
 * each results file against the newest source / corpus file it depends on.
 */
function newestMtime(dir: string): number {
  let m = 0
  for (const f of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!f.isFile()) continue
    const t = statSync(join(f.parentPath ?? dir, f.name)).mtimeMs
    if (t > m) m = t
  }
  return m
}

function loadRuns(): Array<Run & { file: string; mtime: number }> {
  const inputs = Math.max(newestMtime(join(HERE, '..', 'src')), newestMtime(join(HERE, 'cases')))
  return readdirSync(HERE)
    .filter(f => /^results-.*\.json$/.test(f))
    .sort()
    .map(f => {
      const p = join(HERE, f)
      const mtime = statSync(p).mtimeMs
      if (mtime < inputs)
        console.error(`STALE: ${f} is older than src/ or conformance/cases/ - re-run its runner before reading this report`)
      return { ...JSON.parse(readFileSync(p, 'utf-8')) as Run, file: f, mtime }
    })
}

const j = (v: any) => (v === undefined ? '—' : JSON.stringify(v));

function main() {
  const runs = loadRuns();
  if (!runs.length) {
    console.error('no results-*.json found; run the runners first');
    process.exit(1);
  }
  const ids = [...new Set(runs.flatMap(r => r.results.map(x => x.id)))].sort();
  const byId = new Map<string, Map<string, Result>>();
  for (const r of runs) for (const x of r.results) {
    if (!byId.has(x.id)) byId.set(x.id, new Map());
    byId.get(x.id)!.set(r.impl, x);
  }

  const graded = runs.map(r => ({
    impl: r.impl,
    pass: r.results.filter(x => x.match === true).length,
    fail: r.results.filter(x => x.match === false).length,
    ungraded: r.results.filter(x => x.match === undefined).length,
    skipped: r.results.filter(x => x.skipped !== undefined).length
  }));

  // A case is a divergence when any implementation disagrees with the expectation,
  // or when implementations disagree with each other.
  const divergences: any[] = [];
  for (const id of ids) {
    const per = byId.get(id)!;
    const fails = [...per.entries()].filter(([, x]) => x.match === false);
    const ran = [...per.entries()].filter(([, x]) => x.skipped === undefined);
    const skipped = [...per.entries()].filter(([, x]) => x.skipped !== undefined);
    const actuals = ran.map(([impl, x]) => ({ impl, key: JSON.stringify(x.actual ?? null), error: x.error }));
    const implMismatch = new Set(actuals.map(a => a.key)).size > 1;
    if (skipped.length && !fails.length && !implMismatch) continue; // profile coverage gap, not a divergence
    if (fails.length || implMismatch) {
      const first = [...per.values()][0];
      divergences.push({
        id,
        profile: first.profile,
        title: first.title,
        kind: fails.length ? (implMismatch ? 'both' : 'vs-expectation') : 'impl-vs-impl',
        expected: first.expected,
        impls: [...per.entries()].map(([impl, x]) => ({ impl, actual: x.skipped !== undefined ? `skipped (${x.skipped})` : JSON.stringify(x.actual ?? null), error: x.error }))
      });
    }
  }

  const md: string[] = [];
  md.push('# NObj conformance report (generated — do not edit)\n');
  md.push(`Suite: nobj-conformance/0.1.0 · Cases: ${ids.length} · Implementations: ${runs.map(r => r.impl).join(', ')}\n`);
  md.push('| implementation | pass | fail | ungraded (probe / descriptive) | skipped (profile not covered) |');
  md.push('|---|---|---|---|---|');
  for (const g of graded) md.push(`| ${g.impl} | ${g.pass} | ${g.fail} | ${g.ungraded} | ${g.skipped} |`);
  md.push('');
  if (!divergences.length) {
    md.push('**No divergences.**\n');
  } else {
    md.push(`## Divergences (${divergences.length})\n`);
    for (const d of divergences) {
      md.push(`### ${d.id} — ${d.title}`);
      md.push(`- profile: \`${d.profile}\` · kind: ${d.kind}`);
      if (d.expected !== undefined) md.push(`- expected: \`${j(d.expected)}\``);
      for (const a of d.impls) md.push(`- ${a.impl}: \`${a.actual}\`${a.error ? ` · error: ${a.error}` : ''}`);
      md.push('');
    }
  }

  writeFileSync(join(HERE, 'REPORT.md'), md.join('\n') + '\n');
  writeFileSync(join(HERE, 'REPORT.json'), JSON.stringify({ graded, divergences }, null, 2) + '\n');
  console.log(md.slice(0, 12).join('\n'));
  console.log(`\nwrote REPORT.md / REPORT.json — ${divergences.length} divergence(s)`);
}

main();
