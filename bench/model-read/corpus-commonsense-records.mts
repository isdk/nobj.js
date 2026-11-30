// SPDX-License-Identifier: Apache-2.0
// Build renderable records out of the commonsense corpus (CS_FACTS).
// Values are category-plausible but PRIOR-VIOLATING, and every record names its entity,
// so binding a field to the right record requires reading the message.

import { chunk, type Fact, type Leaf } from './corpus-synthetic.mts'
import { CS_ENTITIES, CS_FACTS, CS_PRIOR, type CSFact } from './corpus-commonsense-facts.mts'
import { setKeyMap, setVerboseKeys, type Lang } from './serialization-arms.mts'

export interface CSRecordSet {
  depth: number
  records: Leaf[][]
  questions: { q: string; expected: string; factKey: string }[]
  containerLabel: (i: number, lang: Lang) => string
  entity: { en: string; zh: string }
  /** which mark the record header carries; 'ascii' is what every pass recorded before the header axis
   *  was measured, so it stays the default and only new corpora opt out */
  wrapperMark?: 'ascii' | 'lang'
}

function asFact(f: CSFact): Fact {
  return {
    key: f.key, display: f.en, displayZh: f.zh, kind: f.kind === 'long' ? 'note' : 'string',
    question: f.qEn, pool: f.pool.map(x => x.en),
  }
}

// Self-explanatory keys: does MORE naming information help, or only overlap with the question?
export const CS_VERBOSE: Record<string, string> = {
  capital: 'country_capital_city', language: 'country_official_language', currency: 'country_currency',
  continent: 'country_continent', mountain: 'country_highest_mountain', river: 'country_longest_river',
  population_m: 'country_total_population_millions', area_km2: 'country_total_area_km2',
  calling_code: 'international_phone_calling_code', animal: 'country_symbol_animal',
  republic_year: 'country_founding_year', flag_colors: 'flag_number_of_colors', // was `colors:` -> silently fell back to `flag_colors_value`
  note_boil: 'report_water_boiling_temperature', note_stay: 'report_number_of_nights_stayed',
  note_bridge: 'report_bridge_second_rebuild_year', country: 'country_name',
}
// short-but-not-self-descriptive: length is NOT the variable here (all keys <= 8 chars)
export const CS_ABBREV: Record<string, string> = {
  capital: 'cap', language: 'lang', currency: 'curr', continent: 'cont', mountain: 'mtn', river: 'riv',
  population_m: 'pop', area_km2: 'area', calling_code: 'cc', animal: 'anim', republic_year: 'yr',
  flag_colors: 'ncolors', note_boil: 'nb', note_stay: 'ns', note_bridge: 'nr', country: 'name',
}
// zero self-description, formulaic, short: separates "meaning in the name" from name length
export const CS_OPAQUE: Record<string, string> = {
  capital: 'attr_01', language: 'attr_02', currency: 'attr_03', continent: 'attr_04', mountain: 'attr_05',
  river: 'attr_06', population_m: 'attr_07', area_km2: 'attr_08', calling_code: 'attr_09', animal: 'attr_10',
  republic_year: 'attr_11', flag_colors: 'attr_12', note_boil: 'attr_13', note_stay: 'attr_14',
  note_bridge: 'attr_15', country: 'attr_00',
}
// same words as the display labels, different naming convention (camelCase marker)
export const CS_CAMEL: Record<string, string> = {
  capital: 'capital', language: 'officialLanguage', currency: 'currency', continent: 'continent',
  mountain: 'highestMountain', river: 'longestRiver', population_m: 'populationMillions',
  area_km2: 'areaKm2', calling_code: 'callingCode', animal: 'nationalAnimal', republic_year: 'republicYear',
  flag_colors: 'flagColors', note_boil: 'noteBoil', note_stay: 'noteStay', note_bridge: 'noteBridge',
  country: 'countryName',
}
// rare-synonym arm: same self-descriptiveness as the canonical keys, but the WORDS are rare in
// general text. This is the direct test of "rare phrasing hurts" with meaning held constant.
export const CS_RARE: Record<string, string> = {
  capital: 'administrative_seat', language: 'vernacular_tongue', currency: 'legal_tender',
  continent: 'landmass_grouping', mountain: 'highest_summit', river: 'principal_watercourse',
  population_m: 'inhabitant_count_millions', area_km2: 'territorial_extent_km2',
  calling_code: 'telephonic_dialling_prefix', animal: 'national_faunal_emblem',
  republic_year: 'year_of_republican_constitution', flag_colors: 'vexillary_colour_count',
  note_boil: 'remark_on_ebullition_point', note_stay: 'remark_on_nights_sojourn',
  note_bridge: 'remark_on_reconstruction_iterum', country: 'nation_state',
}
// Key axes for the *Chinese* run. MiniCPM/Qwen CJK corpora are huge on CJK labels, but tool/JSON
// output in CJK projects is mostly English keys, so "which key language wins for a zh prompt" is
// an empirical question, not a convention question.
export const CS_PINYIN: Record<string, string> = {
  capital: 'shoudu', language: 'guanfangyuyan', currency: 'huobi', continent: 'dazhou',
  mountain: 'zuigaofeng', river: 'zuichangheliu', population_m: 'renkou', area_km2: 'mianji',
  calling_code: 'dianhuaquhao', animal: 'symbl_dongwu', republic_year: 'jianlignian',
  flag_colors: 'yanse', note_boil: 'beizhu_wendu', note_stay: 'fuzhu_wanshu',
  note_bridge: 'baogao_nianfen', country: 'guojia',
}
// long CJK labels: tests key *length* in the model's own language (counterpart of the EN stack arm)
export const CS_CJKSTACK: Record<string, string> = {
  capital: '国家首都城市', language: '国家官方语言', currency: '国家流通货币', continent: '所属大洲',
  mountain: '最高山峰名称', river: '最长河流名称', population_m: '人口数量_百万',
  area_km2: '面积_千平方公里', calling_code: '国际电话区号', animal: '国家象征动物',
  republic_year: '共和国成立年份', flag_colors: '国旗颜色数量', note_boil: '备注_水沸点',
  note_stay: '附注_停留夜数', note_bridge: '报告_二次重建年份', country: '国家名称',
}
export type QStyle = 'natural' | 'fieldref' | 'instr'
/** `fieldref` asks BY FIELD NAME, so the question wording is identical across key styles.
 *  Without this arm a display-name advantage cannot be separated from plain wording overlap. */
function ask(style: QStyle, q: string, entity: string, field: string, lang: Lang): string {
  // 'instr' is the confound control for 'fieldref': same per-question instruction, but the
  // question stays natural (no field name quoted). fieldref - instr = the field-name effect;
  // instr - natural = the cost of repeating an instruction 15 times.
  if (style === 'instr') return q + (lang === 'zh' ? ' 只写值本身。' : ' Answer with the value only.')
  if (style !== 'fieldref') return q
  // fixed field name (the snake_case one) for EVERY key style: so any remaining difference between
  // display / snake / verbose keys is name quality, not overlap with the question wording.
  return lang === 'zh'
    ? `在关于 ${entity} 的记录里，字段 ` + '`' + field + '`' + ` 记录的是什么？只写值本身。`
    : `In the record about ${entity}, what is written in the field ` + '`' + field + '`' + `? Answer with the value only.`
}

export function buildCS(items: number, depth: number, decoys: number, lang: Lang, qstyle: QStyle = 'natural'): CSRecordSet[] {
  const out: CSRecordSet[] = []
  const facts = CS_FACTS.map(asFact)
  for (let i = 0; i < items; i++) {
    const groups = chunk(facts, depth)
    const mkRecord = (r: number): Leaf[] => {
      const leaves: Leaf[] = []
      const ent = CS_ENTITIES[(i + r) % CS_ENTITIES.length]
      // the entity leaf is the anchor that makes binding possible
      leaves.push({
        fact: { key: 'country', display: 'country', displayZh: '国家', kind: 'string', question: '', pool: [] },
        value: lang === 'zh' ? ent.zh : ent.en, level: 0, path: `r${r}.country`,
      })
      groups.forEach((g, level) => {
        for (const f of g) {
          const cs = CS_FACTS[CS_FACTS.findIndex(x => x.key === f.key)]
          // never assign a value the model already knows as the true one: that measures memory
          let idx = (r + f.key.length + i) % cs.pool.length
          const prior = CS_PRIOR[f.key]
          if (prior !== undefined && cs.pool[idx].en === prior) idx = (idx + 1) % cs.pool.length
          const v = cs.pool[idx]
          leaves.push({ fact: f, value: lang === 'zh' ? v.zh : v.en, level, path: `r${r}.${f.key}` })
        }
      })
      return leaves
    }
    const target = mkRecord(0)
    const records = [target, ...Array.from({ length: decoys }, (_, r) => mkRecord(r + 1))]
    const questions = target.filter(l => l.fact.key !== 'country').map(l => {
      const cs = CS_FACTS.find(x => x.key === l.fact.key)!
      const ent = CS_ENTITIES[i % CS_ENTITIES.length]
      const gold = goldFor(cs, String(l.value), lang)
      const q = (lang === 'zh' ? cs.qZh : cs.qEn).replaceAll('{e}', lang === 'zh' ? ent.zh : ent.en)
      return {
        q: ask(qstyle, q, lang === 'zh' ? ent.zh : ent.en, l.fact.key, lang),
        expected: gold, factKey: l.fact.key,
      }
    })
    out.push({
      depth, records, questions,
      entity: CS_ENTITIES[i % CS_ENTITIES.length],
      containerLabel: (k: number, lg: Lang) => (lg === 'zh' ? `档案_${k + 1}` : `dossier_${k + 1}`),
    })
  }
  return out
}

/**
 * The answer a question expects. For a `gold` fact (capital, language, currency) the corpus stores
 * the public name of each pool value, so the question can be checked against something a model may
 * know; the value itself stays prior-violating. A missing table entry is a corpus bug, so it throws.
 */
function goldFor(cs: CSFact, value: string, lang: Lang): string {
  if (!cs.gold) return value
  const idx = cs.pool.findIndex(x => (lang === 'zh' ? x.zh : x.en) === value)
  const pair = idx >= 0 ? cs.gold[idx]?.split('|') : undefined
  if (!pair) throw new Error(`corpus: no gold name for ${cs.key}=${JSON.stringify(value)}`)
  return lang === 'zh' ? pair[1] : pair[0]
}

/**
 * The key-style arms (`nobj_abbrev`, `nobj_opaque`, ...) get their key maps from the corpus, not
 * from the renderer. Every entry point must call this: `nobj_verbose` once ran with the renderer's
 * `${key}_value` fallback and silently measured a suffix arm instead of a self-explanatory-name arm
 * (RESULTS.md bug #6).
 */
export function useCommonsenseKeyMaps(): void {
  setVerboseKeys(k => CS_VERBOSE[k] ?? `${k}_value`)
  const maps: Array<[string, Record<string, string>]> = [
    ['abbrev', CS_ABBREV], ['opaque', CS_OPAQUE], ['camel', CS_CAMEL],
    ['rare', CS_RARE], ['pinyin', CS_PINYIN], ['cjkstack', CS_CJKSTACK],
  ]
  for (const [arm, map] of maps) setKeyMap(arm, k => map[k] ?? k)
}
