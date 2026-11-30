// SPDX-License-Identifier: Apache-2.0
// Render a CSRecordSet with the same arm definitions as records.ts (the list marker itself
// is part of the treatment: YAML uses a `- ` sequence, NObj uses labelled blocks).
import { indentUnit, render, separatorOf, type FormatName, type Lang } from './serialization-arms.mts'
import type { CSRecordSet } from './corpus-commonsense-records.mts'

const CONT_ZH: Record<string, string> = {
  record: '记录',
  detail: '明细',
  shipping: '运输',
  billing: '账务',
  audit: '审计',
  misc: '其他',
  extra: '附加',
  deep: '深层',
}

function containersFor(depth: number): string[] {
  return ['record', 'detail', 'shipping', 'billing', 'audit', 'misc', 'extra', 'deep'].slice(
    0,
    Math.max(0, depth - 1)
  )
}
function seqEntry(s: string, pad: string): string {
  return s
    .split('\n')
    .map((l, i) => (i === 0 ? `${pad}- ${l.trimStart()}` : `${pad}  ${l}`))
    .join('\n')
}
function indent(s: string, pad: string): string {
  return s
    .split('\n')
    .map((l) => pad + l)
    .join('\n')
}

/** the mark on the line that names a record: the ASCII header every pass was collected with, unless the
 *  corpus says the header is part of its own treatment */
function headerMark(rs: CSRecordSet, lang: Lang): string {
  return rs.wrapperMark === 'lang' ? (lang === 'zh' ? '：' : ':') : ':'
}

export function renderSet(rs: CSRecordSet, fmt: FormatName, lang: Lang = 'en'): string {
  const cont = containersFor(rs.depth).map((c) => (lang === 'zh' ? (CONT_ZH[c] ?? c) : c))
  const parts = rs.records.map((leaves, k) =>
    render({ index: k, depth: rs.depth, containers: cont, leaves }, fmt, lang)
  )
  switch (fmt) {
    case 'json':
      return JSON.stringify(
        parts.map((p) => JSON.parse(p)),
        null,
        2
      )
    case 'xml':
      return `<dossiers>\n${parts.map((p) => indent(p, '  ')).join('\n')}\n</dossiers>`
    case 'yaml':
    case 'yaml_hazard':
    case 'yaml_ind4':
      return `${lang === 'zh' ? '档案' : 'dossiers'}:\n${parts
        .map((p, k) =>
          seqEntry(
            fmt === 'yaml_hazard' ? p.replace(/&rec\b/g, `&rec${k}`).replace(/\*rec\b/g, `*rec${k}`) : p,
            indentUnit(fmt)
          )
        )
        .join('\n')}`
    case 'nobj_verbose':
    case 'nobj_abbrev':
    case 'nobj_opaque':
    case 'nobj_camel':
    case 'nobj_rare':
    case 'nobj_pinyin':
    case 'nobj_cjkstack':
    case 'nobj_snake':
    case 'nobj':
    case 'nobj_bullet':
    case 'nobj_bold':
    case 'nobj_quoted':
    case 'nobj_equal':
    case 'nobj_ascii':
    case 'nobj_ind0':
    case 'nobj_ind1':
    case 'nobj_ind4':
    case 'nobj_indtab':
    case 'nobj_rup':
    case 'nobj_rdown':
    case 'nobj_raggedmix':
    case 'nobj_term_fullstop':
    case 'nobj_term_semicolon':
    case 'nobj_term_comma':
    case 'nobj_term_exclaim':
    case 'nobj_term_space':
    case 'nobj_term_ascii':
    case 'nobj_sep_tight':
    case 'nobj_sep_wide':
    case 'nobj_ascii_tight':
      return parts.map((p, k) => `${rs.containerLabel(k, lang)}${headerMark(rs, lang)}\n${indent(p, indentUnit(fmt))}`).join('\n')
    case 'rel_nomark':
    case 'rel_copula':
    case 'rel_comma':
    case 'rel_explicit':
      return parts.map((p, k) => `${rs.containerLabel(k, lang)}${headerMark(rs, lang)}\n${indent(p, indentUnit(fmt))}`).join('\n')
    case 'nobj_sep_fw':
    case 'nobj_term_fw':
    case 'nobj_x_fw':
    case 'nobj_x_cross':
    case 'nobj_x_ascii':
      // the coherence arms carry their separator onto the wrapper line too: the treatment is the
      // register of the whole block. The older arms above keep the ASCII wrapper they were COLLECTED
      // with - re-rendering them would put the manuscript's numbers behind bytes no model read.
      return parts
        .map(
          (p, k) =>
            `${rs.containerLabel(k, lang)}${separatorOf(fmt, lang) ?? (lang === 'zh' ? '：' : ':')}\n${indent(p, indentUnit(fmt))}`
        )
        .join('\n')
    case 'nobj_wrap_fw':
      // one character per record: ONLY the wrapper line's mark moves, every byte inside the record is
      // the baseline's. This is what separates "the block reads as another register" from "the line
      // that names the record uses another mark" - the first coherence arm changed both at once.
      return parts.map((p, k) => `${rs.containerLabel(k, lang)}：\n${indent(p, indentUnit(fmt))}`).join('\n')
    case 'prose':
      return parts
        .map((p, k) => (lang === 'zh' ? `第 ${k + 1} 条档案。${p}` : `Dossier ${k + 1}. ${p}`))
        .join('\n\n')
  }
}
