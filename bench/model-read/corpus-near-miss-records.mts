// SPDX-License-Identifier: Apache-2.0
// Multi-record payloads: the target record plus near-miss decoys, so that answering
// requires *attribute binding* (scope to the right record), not just reading a leaf.
// Depth is manipulated on the target record only; decoys stay flat, so the fact count
// across depths is constant.

import { answerOf, buildItems, type Fact, type Leaf } from './corpus-synthetic.mts'
import { render, type FormatName, type Lang } from './serialization-arms.mts'

export interface RecordSet {
  depth: number
  /** index 0 is the target; the rest are near-miss decoys */
  records: Leaf[][]
  anchor: Leaf
  containerLabel: (i: number, lang: Lang) => string
}

function perturb(l: Leaf, j: number): Leaf {
  const f = l.fact
  let v: string | number | boolean = l.value
  if (f.kind === 'number') v = Math.round((Number(l.value) + 0.125 * (j + 1)) * 1000) / 1000
  else if (f.kind === 'integer') v = Number(l.value) + (j + 1) * 3
  else if (f.kind === 'boolean') v = !l.value
  else if (f.kind === 'date') v = String(l.value).slice(0, 8) + String(10 + j * 7).slice(0, 2)
  else if (f.kind === 'code') v = `${String(l.value)}${j + 1}`
  else {
    // realistic interference: a *different* plausible value from the same field's pool
    const pool = f.pool.filter(x => String(x) !== String(l.value))
    v = pool.length ? pool[j % pool.length] : `${String(l.value)} ${j + 1}`
  }
  return { ...l, value: v, path: `decoy${j}.${l.path}` }
}

export function buildRecordSets(items: number, depth: number, decoys: number, nFacts?: number): RecordSet[] {
  const out: RecordSet[] = []
  for (let i = 0; i < items; i++) {
    const target = buildItems(i + 1, depth, undefined, nFacts)[0].leaves
    const records: Leaf[][] = [target]
    for (let j = 0; j < decoys; j++) records.push(target.map(l => perturb(l, j)).map(l => ({ ...l, level: 0 })))
    const anchor = target.find(l => l.fact.key === 'customer_name') ?? target[0]
    out.push({
      depth, records, anchor,
      containerLabel: (k: number, lang: Lang) => (lang === 'zh' ? `订单_${k + 1}` : `order_${k + 1}`),
    })
  }
  return out
}

export function bindQuestions(rs: RecordSet, lang: Lang): { q: string; expected: string }[] {
  const a = rs.anchor
  const av = answerOf(a)
  const mk = (f: Fact, v: string | number | boolean) => ({
    q: lang === 'zh'
      ? `客户姓名为 ${av} 的那条记录，它的${f.displayZh}是什么？`
      : `For the record whose customer name is ${av}, what is the ${f.display}?`,
    expected: typeof v === 'boolean' ? (v ? 'yes' : 'no') : String(v),
  })
  return [
    { q: lang === 'zh' ? '第一条记录的客户姓名是谁？' : 'Who is the customer of the first record?', expected: av },
    ...rs.records[0].filter(l => l.fact.key !== a.fact.key).map(l => mk(l.fact, l.value)),
  ]
}

function indent(s: string, pad: string): string {
  return s.split('\n').map(l => pad + l).join('\n')
}

/** YAML block sequence entry: `- ` before the first key, continuation keys aligned to it */
function seqEntry(s: string, pad: string): string {
  const lines = s.split('\n')
  return lines.map((l, i) => (i === 0 ? `${pad}- ${l.trimStart()}` : `${pad}  ${l}`)).join('\n')
}

/** render a whole record set: the list/sequence marker is itself part of the treatment */
export function renderSet(rs: RecordSet, fmt: FormatName, lang: Lang = 'en'): string {
  const parts = rs.records.map((leaves, k) =>
    render({ index: k, depth: rs.depth, containers: containersFor(rs.depth), leaves }, fmt, lang))
  switch (fmt) {
    case 'json':
      return JSON.stringify(parts.map(p => JSON.parse(p)), null, 2)
    case 'xml':
      return `<orders>\n${parts.map(p => indent(p, '  ')).join('\n')}\n</orders>`
    case 'yaml':
    case 'yaml_hazard':
      // canonical YAML block sequence: `- ` on the first line of each entry
      return `${lang === 'zh' ? '订单' : 'orders'}:\n${parts.map((p, k) => seqEntry(fmt === 'yaml_hazard' ? p.replace(/&rec\b/g, `&rec${k}`).replace(/\*rec\b/g, `*rec${k}`) : p, '  ')).join('\n')}`
    case 'nobj':
    case 'nobj_snake':
    case 'nobj_verbose':
    // the key-name arms hold the structure fixed and change only the labels, so the set-level shape
    // is NObj's; render() applies the per-arm key map
    case 'nobj_abbrev':
    case 'nobj_opaque':
    case 'nobj_camel':
    case 'nobj_rare':
    case 'nobj_pinyin':
    case 'nobj_cjkstack':
      // NObj's natural idiom for a record list: a labeled block per record, no list markers
      return parts.map((p, k) => `${rs.containerLabel(k, lang)}:\n${indent(p, '  ')}`).join('\n')
    case 'prose':
      return parts.map((p, k) => (lang === 'zh' ? `第 ${k + 1} 条记录。${p}` : `Record ${k + 1}. ${p}`)).join('\n\n')
    default:
      throw new Error(`renderSet: format ${fmt} has no multi-record rendering`)
  }
}

function containersFor(depth: number): string[] {
  return ['record', 'detail', 'shipping', 'billing', 'audit', 'misc', 'extra', 'deep'].slice(0, Math.max(0, depth - 1))
}
