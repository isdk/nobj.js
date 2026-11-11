// SPDX-License-Identifier: Apache-2.0
/**
 * Extract the normative example files (examples/nobj/*.md) into the conformance
 * corpus (conformance/cases/20-doc-examples.json).
 *
 *   npx tsx conformance/extract-examples.ts            # write the corpus
 *   npx tsx conformance/extract-examples.ts --check     # fail if the corpus is out of date
 *
 * Format of an example file (see examples/nobj/README.md):
 *   <!-- nobj-example
 *        profile: core-0.1 | full
 *        kind: object | result
 *        source: nobj-parse.next.cn.md §1
 *   -->
 *   # Title
 *   ```text            <- implicit "Text" section; backtick-wrapped template literal
 *   `...`
 *   ```
 *   ## Schema
 *   ```json {...} ```
 *   ## Expected        (json, `text` for a render example, or `result` for no expectation)
 *   ## Options         (optional)
 *   ## Value           (optional, json; with it the example is a WRITE example: kind: render)
 *   ## Diagnostics     (optional, json; compared against onDiagnostic payloads)
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import { SUITE_ID, SUITE_VERSION } from './corpus';

// tsx may load this as CJS or ESM depending on the caller; support both.
const HERE = typeof __dirname !== 'undefined' ? __dirname : import.meta.dirname;
const EXAMPLES_DIR = join(HERE, '..', 'examples', 'nobj');
const OUT = join(HERE, 'cases', '20-doc-examples.json');

type Meta = Record<string, string>;

function parseMeta(src: string): Meta {
  const m = /<!--\s*nobj-example([\s\S]*?)-->/.exec(src);
  const meta: Meta = {};
  if (!m) return meta;
  for (const line of m[1].split('\n')) {
    const kv = /^\s*([a-z-]+)\s*:\s*(.+?)\s*$/.exec(line);
    if (kv) meta[kv[1]] = kv[2];
  }
  return meta;
}

type Section = { name: string; lang: string; body: string };

function splitSections(src: string): Section[] {
  const lines = src.split('\n');
  const sections: Section[] = [];
  let current: { name: string; buf: string[] } | null = null;
  let inFence = false;
  for (const line of lines) {
    if (/^```/.test(line)) inFence = !inFence;
    if (!inFence && /^## /.test(line)) {
      if (current) sections.push({ name: current.name, ...finish(current.buf) });
      current = { name: line.slice(3).trim(), buf: [] };
      continue;
    }
    if (!current) current = { name: 'Text', buf: [] };
    current.buf.push(line);
  }
  if (current) sections.push({ name: current.name, ...finish(current.buf) });
  return sections;
}

function finish(buf: string[]): { lang: string; body: string } {
  const joined = buf.join('\n');
  const m = /```([^\n]*)\n([\s\S]*?)```/.exec(joined);
  if (!m) return { lang: '', body: '' };
  return { lang: m[1].trim().toLowerCase(), body: m[2] };
}

/** Template-literal body: drop the wrapping backticks and the newline each side. */
function normalizeText(body: string): string {
  let t = body.replace(/^\n+/, '').replace(/\s+$/, '');
  if (t.startsWith('`') && t.endsWith('`')) t = t.slice(1, -1);
  if (t.startsWith('\n')) t = t.slice(1);
  if (t.endsWith('\n')) t = t.slice(0, -1);
  return t;
}

// JSON cannot hold a RegExp. The corpus stores the textual form "/pat/flags";
// every implementation's own runner is responsible for reviving it.

function main() {
  const check = process.argv.includes('--check');
  const files = readdirSync(EXAMPLES_DIR).filter(f => f.endsWith('.md') && f !== 'README.md').sort();
  const cases: any[] = [];
  for (const f of files) {
    const src = readFileSync(join(EXAMPLES_DIR, f), 'utf-8');
    const meta = parseMeta(src);
    const heading = /^# (.+)$/m.exec(src);
    const title = heading ? heading[1] : '';
    const secs = splitSections(src);
    const get = (n: string) => secs.find(s => s.name.toLowerCase() === n.toLowerCase());
    const textSec = get('Text');
    const schemaSec = get('Schema');
    const expSec = get('Expected');
    const optSec = get('Options');
    if (!schemaSec) {
      console.error(`skip (missing Schema section): ${f}`);
      continue;
    }
    const valueSec = get('Value');
    const diagSec = get('Diagnostics');
    if (!textSec && !valueSec) {
      console.error(`skip (needs a Text section, or a Value section for a render example): ${f}`);
      continue;
    }
    const c: any = {
      id: `doc-${basename(f, '.md')}`,
      profile: meta.profile ?? 'full',
      kind: meta.kind ?? (valueSec ? 'render' : 'object'),
      title,
      source: meta.source ?? `examples/nobj/${f}`,
      schema: JSON.parse(schemaSec.body)
    };
    if (valueSec) {
      c.value = JSON.parse(valueSec.body);
      // the second implementation is a reader only; the writer is graded against
      // the reference implementation until it grows one
      c.skip_implementations = ['nobj-py'];
    } else {
      c.input = normalizeText(textSec!.body);
    }
    if (optSec) c.options = JSON.parse(optSec.body);
    if (expSec && expSec.lang === 'json') c.expected = JSON.parse(expSec.body);
    else if (expSec && expSec.lang === 'text') c.expected = normalizeText(expSec.body);
    else c.descriptive = true;
    if (diagSec) c.expectedDiagnostics = JSON.parse(diagSec.body);
    cases.push(c);
  }

  const out = {
    suite: SUITE_ID,
    version: SUITE_VERSION,
    generated_from: 'examples/nobj/*.md',
    generated_by: 'conformance/extract-examples.ts',
    note: 'GENERATED — edit the example files, not this file.',
    cases
  };
  const serialized = JSON.stringify(out, null, 2) + '\n';
  if (check) {
    const cur = existsSync(OUT) ? readFileSync(OUT, 'utf-8') : '';
    if (cur !== serialized) {
      console.error('conformance corpus is out of date; run: npx tsx conformance/extract-examples.ts');
      process.exit(1);
    }
    console.log('conformance corpus up to date');
    return;
  }
  writeFileSync(OUT, serialized);
  console.log(`wrote ${OUT} (${cases.length} cases from ${files.length} example files)`);
}

main();
