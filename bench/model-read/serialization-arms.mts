// SPDX-License-Identifier: Apache-2.0
// Render the same payload into competing serializations.
// The fact set and the fact values are identical across renderers; only the syntax differs.
// Character counts differ by design (markup cost is part of the treatment) and are reported.
//
// lang='zh' swaps *keys* into CJK (and questions, see run.ts). Values stay as generated —
// the CJK claim under test is "CJK keys/labels are understood", not "CJK values".

import type { Fact, Leaf, PayloadItem } from './corpus-synthetic.mts'

export type FormatName =
  | 'json'
  | 'xml'
  | 'yaml'
  | 'yaml_hazard'
  | 'nobj'
  | 'nobj_snake'
  | 'nobj_verbose'
  | 'nobj_abbrev'
  | 'nobj_opaque'
  | 'nobj_camel'
  | 'nobj_rare'
  | 'nobj_pinyin'
  | 'nobj_cjkstack'
  | 'nobj_bullet'
  | 'nobj_bold'
  | 'nobj_quoted'
  | 'nobj_equal'
  | 'nobj_ascii'
  | 'nobj_ind0'
  | 'nobj_ind1'
  | 'nobj_ind4'
  | 'nobj_indtab'
  | 'yaml_ind4'
  | 'nobj_rup'
  | 'nobj_rdown'
  | 'nobj_raggedmix'
  | 'nobj_term_fullstop'
  | 'nobj_term_semicolon'
  | 'nobj_term_comma'
  | 'nobj_term_exclaim'
  | 'nobj_term_space'
  | 'nobj_term_ascii'
  | 'nobj_sep_tight'
  | 'nobj_sep_wide'
  | 'nobj_ascii_tight'
  | 'nobj_sep_fw'
  | 'nobj_term_fw'
  | 'nobj_x_fw'
  | 'nobj_x_ascii'
  | 'nobj_x_cross'
  | 'nobj_wrap_fw'
  | 'rel_nomark'
  | 'rel_copula'
  | 'rel_comma'
  | 'rel_explicit'
  | 'prose'
// REGISTER arms: identical keys, identical values, identical order, identical nesting — only the
// punctuation of the line differs. This is the hypothesis that "what matters is how close the layout
// is to the post-training register" is actually about: `- k: v`, `**k**: v`, `k: "v"`, `k = v`, and
// the full-width vs ASCII colon in Chinese. Nothing here changes token count much, so a difference
// cannot be waved away as length.
const REGISTER: FormatName[] = ['nobj_bullet', 'nobj_bold', 'nobj_quoted', 'nobj_equal', 'nobj_ascii']
// TERMINATOR arms: keys, values, order, nesting and the separator are the baseline's; what changes is
// the mark that says "this value ends here". This is the axis the write-side probes keep hitting
// (dropped fields, quote debris, looping replies) but the register pass never varied: register changed
// how a label is decorated, not where a value stops. Each arm is the baseline once its mark is cut
// (`serialization-arms.test.mts`), so no cell here is a content change wearing punctuation disguise.
//
//   fullstop  `.` / `。`   the language's own sentence terminator: stop, matched to the language
//   semicolon `;` / `；`  stop for this field, continuation for the record
//   comma     `,` / `，`   a continuation cue wearing a stop's position: predicts worst
//   exclaim   `!` / `！`   a stop mark no data-interchange format uses as a boundary: is the effect
//                         about stop semantics, or about any mark at line end?
//   space     two spaces, no mark: whitespace control for "any junk at the end of the line"
//   ascii     `.` in Chinese text: the width mismatch that `nobj_ascii` measures for the colon
//   sep_tight no space after the separator: where the VALUE begins, the other edge of the same boundary
//   sep_wide  two spaces after the separator: is what costs anything the separator or the gap?
//   ascii_tight (Chinese only) ASCII colon with no space: completes the 2x2 of {full-width, ASCII} x
//               {space, no space}, so "width" and "gap" cannot be reported as one effect
export const TERMINATOR_ARMS: FormatName[] = [
  'nobj_term_fullstop',
  'nobj_term_semicolon',
  'nobj_term_comma',
  'nobj_term_exclaim',
  'nobj_term_space',
  'nobj_term_ascii',
  'nobj_sep_tight',
  'nobj_sep_wide',
  'nobj_ascii_tight',
]
// arms whose difference from the baseline is the separator or the gap after it, not a mark at the end
export const GAP_ARMS: FormatName[] = ['nobj_sep_tight', 'nobj_sep_wide', 'nobj_ascii_tight']
/**
 * COHERENCE arms: separator width x terminator width, crossed in BOTH languages. `nobj_ascii` can only
 * say "ASCII colon hurts Chinese content"; it cannot say whether an ASCII mark is universally safe
 * (every model saw a lot of English) or whether the right mark follows the language of the CONTENT.
 * The mirror cell was never run: a full-width `：` inside English text. These arms change the register
 * of the WHOLE block, record wrapper included - that is the treatment, a block that reads as one
 * register versus one whose marks disagree with each other. In each language one of these arms collapses
 * onto an arm already run, which is a free measurement of the serving stack's own jitter.
 */
/**
 * RELATION arms. The coherence grid moves a mark that carries NOTHING: `Capital: Berlin`,
 * `Capital： Berlin。` and `Capital Berlin` are the same proposition, so that grid can only measure
 * register priming. These arms run on a payload where the mark IS the relation - the label and the
 * value are both names, and which one manages which is stated nowhere except by what sits between them.
 * The ladder goes from "the mark is the only cue" to "no mark is needed":
 *
 *   nomark    `Ada Grace`        no device at all: the direction is gone, only adjacency remains
 *   comma     `Ada, Grace`       apposition: an identity reading competes with the role reading, and in
 *                                NObj a bare `,` also ENDS the value, so this arm is deliberately not a
 *                                legal NObj serialization - it measures what a device the grammar
 *                                forbids would have bought
 *   copula    `Ada is Grace` / `陈静是李伟`  a sentence, not a field: identity competes again, and the
 *                                Chinese form carries no spaces at all, which is how it is written
 *   explicit  `Ada's manager: Grace` / `陈静 的经理： 李伟`  CONTROL: the relation is spelled out in the
 *                                label, so comprehension - not the device - is the ceiling
 *
 * Everything else (people, order, records, nesting, questions, gold answers) is identical across arms.
 */
export const RELATION_ARMS: FormatName[] = ['rel_nomark', 'rel_copula', 'rel_comma', 'rel_explicit']
export const COHERENCE_ARMS: FormatName[] = [
  'nobj_x_cross',
  'nobj_wrap_fw',
  'nobj_sep_fw',
  'nobj_term_fw',
  'nobj_x_fw',
  'nobj_x_ascii',
]
const GAP: Partial<Record<FormatName, { en: string; zh: string }>> = {
  nobj_sep_tight: { en: ':', zh: '：' },
  nobj_sep_wide: { en: ':  ', zh: '：  ' },
  nobj_ascii_tight: { en: ':', zh: ':' },
  nobj_sep_fw: { en: '：', zh: '：' },
  nobj_x_fw: { en: '：', zh: '：' },
  nobj_x_ascii: { en: ':', zh: ':' },
  // the other diagonal: full-width separator with an ASCII stop (English), ASCII separator with a
  // full-width stop (Chinese)
  nobj_x_cross: { en: '：', zh: ':' },
}
const TERMINATOR: Partial<Record<FormatName, { en: string; zh: string }>> = {
  nobj_term_fullstop: { en: '.', zh: '。' },
  nobj_term_semicolon: { en: ';', zh: '；' },
  nobj_term_comma: { en: ',', zh: '，' },
  nobj_term_exclaim: { en: '!', zh: '！' },
  nobj_term_space: { en: '  ', zh: '  ' },
  // ASCII `.` in Chinese: the mismatch. In English there is nothing to mismatch, and this arm is the
  // fullstop arm byte for byte — the contrast is Chinese-only, exactly like `nobj_ascii`.
  nobj_term_ascii: { en: '.', zh: '.' },
  // and its mirror: a full-width terminator on an English value
  nobj_term_fw: { en: '。', zh: '。' },
  nobj_x_fw: { en: '。', zh: '。' },
  nobj_x_ascii: { en: '.', zh: '.' },
  nobj_x_cross: { en: '.', zh: '。' },
}
/** the string an arm appends to each value line; '' for arms that do not terminate */
export function terminatorMark(fmt: FormatName, lang: Lang): string {
  const t = TERMINATOR[fmt]
  return t ? (lang === 'zh' ? t.zh : t.en) : ''
}
/** the separator+gap an arm puts between label and value; null when the arm keeps the baseline's */
export function separatorOf(fmt: FormatName, lang: Lang): string | null {
  const g = GAP[fmt]
  return g ? (lang === 'zh' ? g.zh : g.en) : null
}
// INDENT arms: identical keys, values, order, nesting and line punctuation — only the unit that
// carries the nesting changes (0, 1, 2, 4 spaces, tab). This is the mechanism check behind the depth
// cost: a format where indentation IS the structure (YAML) and a format where markers carry it
// (label-per-line) should not react the same way to the width of the left margin, and "depth costs
// tokens" is only an explanation if the two separate.
export const INDENT: FormatName[] = [
  'nobj_ind0',
  'nobj_ind1',
  'nobj_ind4',
  'nobj_indtab',
  'yaml_ind4',
  'nobj_rup',
  'nobj_rdown',
  'nobj_raggedmix',
]
// The ragged arms ask the question a uniform width cannot: a document whose siblings do NOT agree on
// the indent unit. `nobj_rup` widens with depth (3, 4, 5 ...), `nobj_rdown` narrows with depth
// (4, 3, 2), and `nobj_raggedmix` puts siblings of the SAME level under different whitespace (two
// spaces, then a tab). Every one of them is byte-identical to the baseline once the margin is
// stripped, so any difference is the reader's nesting inference, not the document's content.
// Key-name arms (structure held fixed = NObj). The three axes that `nobj_verbose` used to conflate:
//   self-descriptiveness | corpus naturalness | length.
//   nobj        display labels ("Capital")          self-descriptive, natural, short
//   nobj_snake  canonical keys (capital)            self-descriptive, natural, shortest
//   nobj_abbrev abbreviations (cap)                 SHORT but not self-descriptive
//   nobj_opaque formulaic (attr_01)                 SHORT, zero self-description, formulaic
//   nobj_camel  same words, camelCase marker        information identical to display, marker differs
//   nobj_verbose low-frequency 3-word stacks (country_capital_city)  long AND rare: the strawman
// nobj_snake isolates KEY STYLE from STRUCTURE: identical layout to `nobj`, snake_case keys.
// Without it we cannot say whether a NObj/YAML difference comes from display-name keys or not.
export const FORMATS: FormatName[] = [
  'json',
  'xml',
  'yaml',
  'yaml_hazard',
  'nobj',
  'nobj_snake',
  'nobj_verbose',
  'prose',
]
// verbose key map supplied by the corpus builder (self-explanatory names)
let verboseKey: (key: string) => string = (k) => `${k}_value`
export function setVerboseKeys(fn: (key: string) => string): void {
  verboseKey = fn
}
// key maps for the other key-style arms, keyed by arm suffix (`abbrev` -> nobj_abbrev)
const KEYMAPS: Record<string, (key: string) => string> = {}
export function setKeyMap(arm: string, fn: (key: string) => string): void {
  KEYMAPS[arm] = fn
}
export type Lang = 'en' | 'zh'

const IND = '  '
/** the whitespace unit a given arm uses for one level of nesting (`nobj` and `yaml` are the 2-space arms) */
const INDUNIT: Partial<Record<FormatName, string>> = {
  nobj_ind0: '',
  nobj_ind1: ' ',
  nobj_ind4: '    ',
  nobj_indtab: '\t',
  yaml_ind4: '    ',
}
export function indentUnit(fmt: FormatName): string {
  return INDUNIT[fmt] ?? IND
}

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

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** the key/label a given arm prints for a fact — this *is* one of the treatments */
function keyOf(f: Fact, fmt: FormatName, lang: Lang): string {
  if (fmt === 'nobj_verbose') return verboseKey(f.key)
  if (fmt.startsWith('nobj_')) {
    const m = KEYMAPS[fmt.slice(5)]
    if (m) return m(f.key)
  }
  if (fmt === 'nobj_snake') return f.key
  if (lang === 'zh') return f.displayZh
  // the indent arms deliberately keep the baseline's display keys: only the left margin may differ
  return (
    fmt === 'nobj' ||
    REGISTER.includes(fmt) ||
    TERMINATOR_ARMS.includes(fmt) ||
    COHERENCE_ARMS.includes(fmt) ||
    RELATION_ARMS.includes(fmt) ||
    (fmt.startsWith('nobj_') && INDENT.includes(fmt))
  )
    ? cap(f.display)
    : f.key
}

function cname(name: string, lang: Lang): string {
  return lang === 'zh' ? (CONT_ZH[name] ?? name) : name
}

function jsonValue(l: Leaf): string | number | boolean {
  if (l.fact.kind === 'number' || l.fact.kind === 'integer') return Number(l.value)
  if (l.fact.kind === 'boolean') return Boolean(l.value)
  return String(l.value)
}

/** YAML plain scalar: what a model typically emits — no tags, no anchors, no block scalars. */
function scalarYamlPlain(l: Leaf): string {
  if (typeof l.value === 'boolean') return l.value ? 'true' : 'false'
  return String(l.value)
}

function xmlEscape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** XML names may contain CJK letters — do not sanitize them away or the zh arm is fake */
function tagOf(s: string): string {
  return s.replace(/[^\p{L}\p{N}_.-]/gu, '_')
}

/** chain nesting: open containers as we descend, close them in reverse order at the end */
function walk(
  item: PayloadItem,
  emit: (leaf: Leaf, level: number) => string,
  open: (level: number) => string | null,
  close: (level: number) => string | null
): string {
  const lines: string[] = []
  const maxLevel = Math.max(...item.leaves.map((l) => l.level))
  for (let level = 0; level <= maxLevel; level++) {
    if (level > 0) {
      const o = open(level)
      if (o) lines.push(o)
    }
    for (const l of item.leaves.filter((x) => x.level === level)) lines.push(emit(l, level))
  }
  for (let level = maxLevel; level >= 1; level--) {
    const c = close(level)
    if (c) lines.push(c)
  }
  return lines.join('\n')
}

/** NObj rendered in snake_case keys: byte-identical to plain YAML for this shape.
 *  Kept as a diagnostic, and quoted in the paper as the answer to "isn't this just YAML?". */
export function renderNobjSnake(item: PayloadItem, lang: Lang = 'en'): string {
  return walk(
    item,
    (l) => `${IND.repeat(l.level)}${keyOf(l.fact, 'yaml', lang)}: ${l.value}`,
    (lv) => `${IND.repeat(lv - 1)}${cname(item.containers[lv - 1], lang)}:`,
    () => null
  )
}

export function render(item: PayloadItem, fmt: FormatName, lang: Lang = 'en'): string {
  switch (fmt) {
    case 'json': {
      // build a real nested object and let JSON.stringify guarantee validity
      const root: any = {}
      let node = root
      item.leaves
        .filter((l) => l.level === 0)
        .forEach((l) => {
          node[keyOf(l.fact, fmt, lang)] = jsonValue(l)
        })
      for (
        let lv = 1;
        lv < item.containers.length + 1 && lv <= Math.max(...item.leaves.map((l) => l.level));
        lv++
      ) {
        const child: any = {}
        node[cname(item.containers[lv - 1], lang)] = child
        node = child
        item.leaves
          .filter((l) => l.level === lv)
          .forEach((l) => {
            node[keyOf(l.fact, fmt, lang)] = jsonValue(l)
          })
      }
      return JSON.stringify(root, null, 2)
    }

    case 'xml': {
      const body = walk(
        item,
        (l) =>
          `${IND.repeat(l.level + 1)}<${tagOf(keyOf(l.fact, fmt, lang))}>${xmlEscape(String(l.value))}</${tagOf(keyOf(l.fact, fmt, lang))}>`,
        (lv) => `${IND.repeat(lv)}<${tagOf(cname(item.containers[lv - 1], lang))}>`,
        (lv) => `${IND.repeat(lv)}</${tagOf(cname(item.containers[lv - 1], lang))}>`
      )
      // one root element: multiple top-level elements is not well-formed XML
      return `<order>\n${body}\n</order>`
    }

    case 'nobj_rup':
    case 'nobj_rdown':
    case 'nobj_raggedmix': {
      // ragged margins: the nesting cue is no longer a constant, so the reader has to decide what is
      // a sibling and what is a child. Keys, values, order and line punctuation stay the baseline's.
      const sep = lang === 'zh' ? '：' : ':'
      const seen = new Map<number, number>()
      const unit = (level: number) => {
        if (fmt === 'nobj_rup') return ' '.repeat(2 + level)
        if (fmt === 'nobj_rdown') return ' '.repeat(Math.max(1, 5 - level))
        const n = (seen.get(level) ?? 0) + 1
        seen.set(level, n)
        return n % 2 === 1 ? '  ' : '\t'
      }
      return walk(
        item,
        (l) => `${unit(l.level)}${keyOf(l.fact, fmt, lang)}${sep} ${l.value}`,
        (lv) => `${unit(lv - 1)}${cname(item.containers[lv - 1], lang)}${sep}`,
        () => null
      )
    }

    case 'yaml':
    case 'yaml_ind4': {
      // YAML carries its structure in the left margin, so the width of that margin is not decoration
      // here: 4 spaces is legal YAML, 2 is the house style, and the reader has to track it either way.
      const ind = indentUnit(fmt)
      return walk(
        item,
        (l) => `${ind.repeat(l.level)}${keyOf(l.fact, fmt, lang)}: ${scalarYamlPlain(l)}`,
        (lv) => `${ind.repeat(lv - 1)}${cname(item.containers[lv - 1], lang)}:`,
        () => null
      )
    }

    case 'yaml_hazard': {
      // YAML's "not human friendly" feature set, on the SAME facts:
      //  - a block scalar for the long note
      //  - an explicit tag on a numeric-looking code
      //  - YAML 1.1 style bare booleans
      //  - an anchor + alias and a merge key that *duplicate* (never replace) a fact,
      //    so every fact still appears literally at least once
      const hasContainers = Math.max(...item.leaves.map((l) => l.level)) > 0
      let anchored = false
      const text = walk(
        item,
        (l) => {
          const pad = IND.repeat(l.level)
          const k = keyOf(l.fact, fmt, lang)
          if (!hasContainers && !anchored) {
            anchored = true
            return `${pad}${k}: &rec ${l.value}`
          }
          if (l.fact.kind === 'note') return `${pad}${k}: |\n${pad}${IND}${String(l.value)}`
          if (l.fact.kind === 'code') return `${pad}${k}: !!str ${l.value}`
          if (typeof l.value === 'boolean') return `${pad}${k}: ${l.value ? 'yes' : 'no'}`
          return `${pad}${k}: ${l.value}`
        },
        (lv) => {
          const pad = IND.repeat(lv - 1)
          const anchor = lv === 1 && !hasContainers ? '' : lv === 1 ? ' &rec' : ''
          return `${pad}${cname(item.containers[lv - 1], lang)}:${anchor}`
        },
        () => null
      )
      // append the merge-key / alias block (redundant restatement of two root facts)
      const root = item.leaves.filter((l) => l.level === 0).slice(0, 2)
      const merged = root
        .map(
          (l) =>
            `  ${keyOf(l.fact, fmt, lang)}: ${l.fact.kind === 'note' ? (lang === 'zh' ? '见上文' : 'See above') : String(l.value)}`
        )
        .join('\n')
      // merge keys need a mapping anchor; with no containers the anchor sits on a scalar,
      // so depth-1 gets the alias without the merge (still an indirection hazard)
      return hasContainers
        ? `${text}\n${lang === 'zh' ? '已确认' : 'confirmed'}:\n  <<: *rec\n${merged}\n  ${lang === 'zh' ? '引用' : 'reference'}: *rec`
        : `${text}\n${lang === 'zh' ? '已确认' : 'confirmed'}:\n${merged}\n  ${lang === 'zh' ? '引用' : 'reference'}: *rec`
    }

    case 'nobj_verbose':
    case 'nobj_abbrev':
    case 'nobj_opaque':
    case 'nobj_camel':
    case 'nobj_rare':
    case 'nobj_pinyin':
    case 'nobj_cjkstack':
    case 'nobj_snake':
    case 'nobj_ind0':
    case 'nobj_ind1':
    case 'nobj_ind4':
    case 'nobj_indtab':
    case 'nobj': {
      // NObj's own stance: keys close to how humans write them (spec display names),
      // `:` separator (U+FF1A in the zh arm), 2-space indent, no quotes, no closing markers.
      // The `nobj_ind*` arms are those bytes with a different nesting unit.
      const sep = lang === 'zh' ? '：' : ':'
      const ind = indentUnit(fmt)
      return walk(
        item,
        (l) => `${ind.repeat(l.level)}${keyOf(l.fact, fmt, lang)}${sep} ${l.value}`,
        (lv) => `${ind.repeat(lv - 1)}${cname(item.containers[lv - 1], lang)}${sep}`,
        () => null
      )
    }

    case 'nobj_bullet': {
      // the chat/markdown register: what a model is rewarded for writing in an assistant turn
      const sep = lang === 'zh' ? '：' : ':'
      return walk(
        item,
        (l) => `${IND.repeat(l.level)}- ${keyOf(l.fact, fmt, lang)}${sep} ${l.value}`,
        (lv) => `${IND.repeat(lv - 1)}${cname(item.containers[lv - 1], lang)}${sep}`,
        () => null
      )
    }

    case 'nobj_bold': {
      // markdown emphasis around the label, keys and values untouched
      const sep = lang === 'zh' ? '：' : ':'
      return walk(
        item,
        (l) => `${IND.repeat(l.level)}**${keyOf(l.fact, fmt, lang)}**${sep} ${l.value}`,
        (lv) => `${IND.repeat(lv - 1)}${cname(item.containers[lv - 1], lang)}${sep}`,
        () => null
      )
    }

    case 'nobj_quoted': {
      // values quoted the way JSON quotes them, layout still label-per-line
      const sep = lang === 'zh' ? '：' : ':'
      return walk(
        item,
        (l) => `${IND.repeat(l.level)}${keyOf(l.fact, fmt, lang)}${sep} "${l.value}"`,
        (lv) => `${IND.repeat(lv - 1)}${cname(item.containers[lv - 1], lang)}${sep}`,
        () => null
      )
    }

    case 'nobj_equal': {
      // env / ini / .properties register
      return walk(
        item,
        (l) => `${IND.repeat(l.level)}${keyOf(l.fact, fmt, lang)} = ${l.value}`,
        (lv) => `${IND.repeat(lv - 1)}${cname(item.containers[lv - 1], lang)} =`,
        () => null
      )
    }

    case 'nobj_ascii': {
      // the zh-only pair: full-width `：` (what Chinese text uses) vs ASCII `:` (what code uses)
      return walk(
        item,
        (l) => `${IND.repeat(l.level)}${keyOf(l.fact, fmt, lang)}: ${l.value}`,
        (lv) => `${IND.repeat(lv - 1)}${cname(item.containers[lv - 1], lang)}:`,
        () => null
      )
    }

    case 'nobj_term_fullstop':
    case 'nobj_term_semicolon':
    case 'nobj_term_comma':
    case 'nobj_term_exclaim':
    case 'nobj_term_space':
    case 'nobj_term_ascii': {
      // the baseline's bytes, plus one mark that closes every value line. Container lines keep the
      // baseline: the treatment is where a VALUE stops, not how a section is announced.
      const sep = lang === 'zh' ? '：' : ':'
      const mark = terminatorMark(fmt, lang)
      return walk(
        item,
        (l) => `${IND.repeat(l.level)}${keyOf(l.fact, fmt, lang)}${sep} ${l.value}${mark}`,
        (lv) => `${IND.repeat(lv - 1)}${cname(item.containers[lv - 1], lang)}${sep}`,
        () => null
      )
    }

    case 'nobj_sep_tight':
    case 'nobj_sep_wide':
    case 'nobj_ascii_tight': {
      // the other edge of the same boundary: nothing between the separator and the first value token.
      // `nobj_ascii_tight` is the Chinese-only half of a 2x2: ASCII colon AND no gap, so the width of
      // the mark and the width of the gap are separate factors and not one "spacing" effect.
      const sep = separatorOf(fmt, lang)!
      return walk(
        item,
        (l) => `${IND.repeat(l.level)}${keyOf(l.fact, fmt, lang)}${sep}${l.value}`,
        (lv) => `${IND.repeat(lv - 1)}${cname(item.containers[lv - 1], lang)}${lang === 'zh' ? '：' : ':'}`,
        () => null
      )
    }

    case 'rel_nomark':
    case 'rel_copula':
    case 'rel_comma':
    case 'rel_explicit': {
      // the device between a name and the name that manages it. Container lines keep the baseline's
      // separator: a record header is not the treatment, the relation is.
      const sep = lang === 'zh' ? '：' : ':'
      const dev = (k: string, v: string) =>
        fmt === 'rel_nomark'
          ? `${k} ${v}`
          : fmt === 'rel_comma'
            ? `${k}, ${v}`
            : fmt === 'rel_copula'
              ? lang === 'zh'
                ? `${k}是${v}`
                : `${k} is ${v}`
              : lang === 'zh'
                ? `${k} 的经理${sep} ${v}`
                : `${k}'s manager${sep} ${v}`
      return walk(
        item,
        (l) => `${IND.repeat(l.level)}${dev(keyOf(l.fact, fmt, lang), String(l.value))}`,
        (lv) => `${IND.repeat(lv - 1)}${cname(item.containers[lv - 1], lang)}${sep}`,
        () => null
      )
    }

    case 'nobj_sep_fw':
    case 'nobj_term_fw':
    case 'nobj_x_fw':
    case 'nobj_x_cross':
    case 'nobj_wrap_fw':
    case 'nobj_x_ascii': {
      // the coherence grid: which WIDTH the separator has, and which WIDTH closes the value. The two
      // factors cross in both directions, so the arms come in four cells: the baseline's own marks,
      // the whole block in the other script's marks, and the two crossed shapes. Unlike the terminator
      // arms above, container lines follow the separator here - a register that half-changes is not a
      // register, it is a confound.
      const sep = separatorOf(fmt, lang) ?? (lang === 'zh' ? '：' : ':')
      const mark = terminatorMark(fmt, lang)
      return walk(
        item,
        (l) => `${IND.repeat(l.level)}${keyOf(l.fact, fmt, lang)}${sep} ${l.value}${mark}`,
        (lv) => `${IND.repeat(lv - 1)}${cname(item.containers[lv - 1], lang)}${sep}`,
        () => null
      )
    }

    case 'prose':
      // depth-free control: same facts, no structure at all
      return item.leaves.map((l) => sentence(l, lang)).join(lang === 'zh' ? '' : ' ')
  }
}

function sentence(l: Leaf, lang: Lang): string {
  const boolV = typeof l.value === 'boolean' ? l.value : null
  if (lang === 'zh') {
    const v = boolV === null ? String(l.value) : l.value ? '是' : '否'
    return `${l.fact.displayZh}是${v}。`
  }
  const v = boolV === null ? String(l.value) : l.value ? 'yes' : 'no'
  switch (l.fact.kind) {
    case 'boolean':
      return `The ${l.fact.display} is set to ${v}.`
    case 'note':
      return `The note reads: ${v}.`
    default:
      return `The ${l.fact.display} is ${v}.`
  }
}

export function questions(item: PayloadItem, lang: Lang, zh?: Record<string, string>): string[] {
  return item.leaves.map(
    (l, i) => `Q${i + 1}: ${lang === 'zh' ? (zh?.[l.fact.key] ?? l.fact.question) : l.fact.question}`
  )
}

export function factKeys(item: PayloadItem): string[] {
  return item.leaves.map((l) => l.fact.key)
}

export function _factsOf(item: PayloadItem): Fact[] {
  return item.leaves.map((l) => l.fact)
}
