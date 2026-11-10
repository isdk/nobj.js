// SPDX-License-Identifier: Apache-2.0
// Reader suite. Every reader is applied to the SAME raw model output; readers differ only in how
// forgiving and how semantic their interpretation is. Because pairing is by output, comparisons
// between readers are perfectly paired (McNemar, no independence assumption).
//
// A reader must return a flat leaf map {key: stringValue} or null when it cannot produce a value.
// Values are stringified so that silent type coercion is visible as a wrong value
// (`no` -> `false`, `0644` -> `420`, `null` -> empty), which is what separates
// "parses more" from "parses right".

import { createRequire } from 'node:module'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
// js-yaml ships CJS only (no ESM entry) -> load it through require.
// paths are anchored to THIS file, never to the shell cwd: bench commands are copy-pasted from
// both the package root and this directory, and a cwd-relative module id silently becomes a bare
// package specifier that fails to resolve (which reads like a reader failure and is not one).
const HERE = dirname(fileURLToPath(import.meta.url))
const PKG = join(HERE, '..', '..')
const require_ = createRequire(join(PKG, 'noop.js'))
const loadYaml: (t: string) => any = require_('js-yaml').load

/**
 * Lazy ESM loading. `@isdk/json-repair` (and therefore src/nobj-parse) pulls in `eld`, which uses
 * top-level await; a static import in a file tsx compiles to CJS dies with
 * "Top-level await is currently not supported with the cjs output format".
 * Dynamic import of an ABSOLUTE path keeps ESM semantics — same trick conformance/run-ts.ts uses.
 */
const MODS: Record<string, any> = {}
async function loadAbs(spec: string): Promise<any> {
  if (MODS[spec]) return MODS[spec]
  // cwd-relative path if the file exists, otherwise a bare package specifier
  const abs = spec.startsWith('/') ? spec : (spec.startsWith('.') ? join(HERE, spec) : require_.resolve(spec))
  return (MODS[spec] = await import(abs))
}
/**
 * The bench must exercise the SHIPPED reference parser, and it must refuse to run against a stale
 * build (benching an old parser silently is the worst failure mode here). Loading: dynamic import of
 * the ESM build by ABSOLUTE path. The CJS build cannot be required at all - @isdk/json-repair pulls
 * in `eld`, which has top-level await in a CJS-classified file, so any require() dies inside esbuild.
 */
/** NObj with no schema returns the INPUT STRING when nothing can be inferred (a documented
 *  behaviour, but in this bench it must not look like "0 fields parsed"): that is a refusal, and it
 *  happens on inputs the model produces constantly — multi-word display keys (`Official language:`)
 *  and a leading `---`. Reported as a distinct outcome so the table says why. */
function scalarOr(v: any): { map?: LeafMap; error?: string } {
  if (v !== null && typeof v === 'object') { const map = flattenKeys(v); return map && Object.keys(map).length ? { map } : { error: 'parsed to an empty object' } }
  return { error: `refused: returned ${typeof v} (schema-less inference found no key it accepts)` }
}

export async function nobjParse(): Promise<(t: string, s: any, o: any) => Promise<any>> {
  const dist = join(PKG, 'dist', 'index.mjs')
  if (!existsSync(dist)) throw new Error('packages/nobj/dist/index.mjs missing - run `npx tsup` first')
  const built = statSync(dist).mtimeMs
  const stale = readdirSync(join(PKG, 'src')).filter(f => statSync(join(PKG, 'src', f)).mtimeMs > built)
  if (stale.length) throw new Error(`stale build: src/${stale[0]} is newer than dist/index.mjs - run \`npx tsup\``)
  const m: any = await import(dist)
  if (typeof m.NObjParseNext !== 'function') throw new Error(`NObjParseNext not exported by ${dist}`)
  return m.NObjParseNext
}
async function repairJson(text: string): Promise<any> {
  const m = await loadAbs('@isdk/json-repair')
  const fn = m.jsonRepair ?? m.default?.jsonRepair ?? m.default
  if (typeof fn !== 'function') throw new Error(`jsonRepair not exported (${Object.keys(m).join(',')})`)
  return fn(text, {}, {})
}

export type LeafMap = Record<string, string>

export interface ReaderResult { map: LeafMap | null; error?: string }

export interface Reader { name: string; read(text: string): Promise<ReaderResult> }

const str = (v: any): string => {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  return String(v)
}

/**
 * Flatten to leaf keys. Wrapper containers (`record:` / `{"dossier": {...}}`) disappear, which is
 * exactly the tolerance under test: the bench asks for one record, models wrap it in random names.
 * Repeated leaf keys keep the LAST occurrence (a model that restates a field overwrites itself).
 */
function flatten(v: any, out: LeafMap = {}): LeafMap {
  if (Array.isArray(v)) { for (const x of v) flatten(x, out); return out }
  if (v && typeof v === 'object') { for (const [k, x] of Object.entries(v)) flatten(x, out); return out }
  return out
}

/** flatten that also records primitive leaves by their key name (used for array-of-pairs shapes) */
export function flattenKeys(v: any, out: LeafMap = {}): LeafMap {
  if (Array.isArray(v)) { for (const x of v) flattenKeys(x, out); return out }
  if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) {
      if (x !== null && typeof x === 'object') flattenKeys(x, out)
      else out[k] = str(x)
    }
    return out
  }
  return out
}

/** Fence removal must tolerate junk after the fence marker: MiniCPM5-1B writes ```france:  as the
 * opening tag, and a fence left in the text makes every strict parser fail on an otherwise valid doc. */
/** Fence removal must tolerate junk after the fence marker: MiniCPM5-1B writes ```france:  as the
 * opening tag. It must NOT trim the remainder: the model also indents the whole block, and removing
 * the first line's indentation makes an otherwise valid YAML sequence fail on its second entry. */
const stripFence = (t: string) => t
  .split('\n')
  .filter((l, i, a) => !/^\s*```/.test(l) || (i > 0 && /^\s*```\s*$/.test(l) && false))
  .join('\n')
  .replace(/^\n+|\n+$/g, '')

/** first balanced {...} or [...] span in the text — a minimal "find the object" pre-reader */
function firstJsonSpan(t: string): string | null {
  const s = stripFence(t)
  const open = s.search(/[[{]/)
  if (open < 0) return null
  const stack: string[] = []
  let inStr = false, esc = false
  for (let i = open; i < s.length; i++) {
    const c = s[i]
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue }
    if (c === '"') inStr = true
    else if (c === '{' || c === '[') stack.push(c)
    else if (c === '}' || c === ']') {
      const want = c === '}' ? '{' : '['
      if (stack.pop() !== want) return null
      if (stack.length === 0) return s.slice(open, i + 1)
    }
  }
  return null
}

const LINE = /^\s*(?:[-*•]>?|\d+[.)])?\s*([^:：]{1,64}?)\s*[:：]\s*(.*)$/
const unq = (s: string) => s.trim().replace(/^["'`]|["'`]$/g, '').trim()

export const READERS: Reader[] = [
  {
    name: 'json_strict',
    async read(text) {
      try { return { map: flattenKeys(JSON.parse(stripFence(text))) } } catch (e: any) { return { map: null, error: String(e?.message ?? e).slice(0, 80) } }
    },
  },
  {
    name: 'json_extract',
    async read(text) {
      const span = firstJsonSpan(text)
      if (!span) return { map: null, error: 'no json span' }
      try { return { map: flattenKeys(JSON.parse(span)) } } catch (e: any) { return { map: null, error: String(e?.message ?? e).slice(0, 80) } }
    },
  },
  {
    name: 'json_repair',
    async read(text) {
      try {
        const v: any = await repairJson(stripFence(text))
        const map = typeof v === 'string' ? flattenKeys(JSON.parse(v)) : flattenKeys(v)
        return Object.keys(map).length ? { map } : { map: null, error: 'repair produced no fields' }
      } catch (e: any) { return { map: null, error: String(e?.message ?? e).slice(0, 80) } }
    },
  },
  {
    name: 'yaml',
    async read(text) {
      try {
        const v: any = loadYaml(stripFence(text))
        const map = flattenKeys(v)
        return Object.keys(map).length ? { map } : { map: null, error: 'refused: yaml produced a scalar' }
      } catch (e: any) { return { map: null, error: String(e?.message ?? e).slice(0, 80) } }
    },
  },
  {
    name: 'nobj',
    async read(text) {
      try {
        const v: any = await (await nobjParse())(text, {}, { profile: 'full' })
        const r = scalarOr(v)
        return r.map ? { map: r.map } : { map: null, error: r.error! }
      } catch (e: any) { return { map: null, error: String(e?.message ?? e).slice(0, 80) } }
    },
  },
  {
    name: 'nobj_core',
    async read(text) {
      try {
        const v: any = await (await nobjParse())(text, {}, { profile: 'core-0.1' })
        const r = scalarOr(v)
        return r.map ? { map: r.map } : { map: null, error: r.error! }
      } catch (e: any) { return { map: null, error: String(e?.message ?? e).slice(0, 80) } }
    },
  },
  // The production path: the caller HAS a schema (it printed the labels in the prompt), so the
  // reader gets it. This is what tests the claim that "no schema" is not a real deployment case:
  // display keys with spaces are only decodable when the contract declares them.
  {
    name: 'nobj_schema',
    async read(text, ctx) {
      const r = scalarOr(await (await nobjParse())(text, ctx?.schema ?? {}, { profile: 'full' }))
      return r.map ? { map: r.map } : { map: null, error: r.error! }
    },
  },
  {
    name: 'nobj_schema_core',
    async read(text, ctx) {
      const r = scalarOr(await (await nobjParse())(text, ctx?.schema ?? {}, { profile: 'core-0.1' }))
      return r.map ? { map: r.map } : { map: null, error: r.error! }
    },
  },
  {
    // The `boundaries` switch alone (ISSUES I-11): an undeclared field-shaped line still ends the
    // value above it. Compared against `line_clean`, which re-implements the same idea in the bench.
    name: 'nobj_bounded',
    async read(text, ctx) {
      const r = scalarOr(await (await nobjParse())(text, ctx?.schema ?? {}, { profile: 'full', boundaries: 'any-field-line' }))
      return r.map ? { map: r.map } : { map: null, error: r.error! }
    },
  },
  {
    name: 'regex_line',
    async read(text) {
      const map: LeafMap = {}
      for (const line of text.split('\n')) {
        const m = LINE.exec(line)
        if (m && m[1].trim() && m[2].trim()) map[m[1].trim()] = unq(m[2])
      }
      return Object.keys(map).length ? { map } : { map: null, error: 'no `key: value` line' }
    },
  },
  {
    // EXPERIMENT ONLY (ISSUES I-11 / I-12): "every key-shaped line is a boundary" + value cleanup.
    // Bench-side emulation so the ruling is made on measured numbers, not on design intuition.
    // NOT implemented in src/ - the spec boundary question is still open.
    name: 'line_clean',
    async read(text) {
      const map: LeafMap = {}
      for (const raw of text.split('\n')) {
        const line = raw.replace(/^[{[]\s*/, '').replace(/[,{}[\]]+\s*$/, '')
        const m = LINE.exec(line)
        if (!m) continue
        const key = m[1].trim().replace(/^["'`]/, '').replace(/["'`]$/, '').trim()
        let v = m[2].replace(/[,{}[\]]+$/, '').trim()
        v = unq(v)
        if (key && v) map[key] = v
      }
      return Object.keys(map).length ? { map } : { map: null, error: 'no `key: value` line' }
    },
  },
]

/** Not a reader: does the value appear anywhere in the raw reply? Upper bound on what ANY reader
 *  could recover, i.e. how much of the gap is comprehension vs interpretation. */
export function rawPresence(gold: string, text: string): boolean {
  const g = gold.trim()
  if (!g) return false
  return text.includes(g) || text.toLowerCase().includes(g.toLowerCase())
}

export { flatten }
