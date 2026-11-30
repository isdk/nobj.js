// SPDX-License-Identifier: Apache-2.0
// Judge-free scoring: normalized exact match, numeric-aware, boolean-aware.
// No LLM judge anywhere — a paper number that needs a judge to be believed is not a number.

export const BOOL_TRUE = new Set(['true', 'yes', 'y', '是', '对', '有', '已', '已发货'])
export const BOOL_FALSE = new Set(['false', 'no', 'n', '否', '不', '无', '未', '未发货'])

/** Chinese numerals -> digits: without this, gold "十一" vs answer "11" is scored wrong.
 *  Genuine scorer artifact found in the zh arm (see RESULTS.md). */
const ZH_NUM: Record<string, number> = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 百: 100, 千: 1000 }
export function zhToDigits(s: string): string {
  if (!/[零一二两三四五六七八九十百千]/.test(s)) return s
  // tens form: 十一 = 11, 二十三 = 23
  const m = /^(?:([一二两三四五六七八九])?十([一二三四五六七八九])?)$/.exec(s.trim())
  if (m) {
    const t = m[1] ? ZH_NUM[m[1]] : 1
    const o = m[2] ? ZH_NUM[m[2]] : 0
    return String(t * 10 + o)
  }
  return s.replace(/[零一二两三四五六七八九十百千]/g, c => String(ZH_NUM[c] ?? c))
}

export function normalize(s: string): string {
  let t = String(s).trim().toLowerCase()
  t = t.replace(/^["'`]+|["'`]+$/g, '')
  // A trailing terminator is not part of a value here. Two measured reasons:
  //  - the reading-prompt terminator arms put `.`/`。`/`,`/`，`/`;`/`；`/`!`/`！` at the end of every
  //    value line, and the model mirrors the mark it read into its own reply (`Q1: 柏林！`);
  //  - the substring forgiveness below needs `expected.length >= 3`, which a two-character CJK value
  //    can never reach, so an unforgiven mark made the Chinese `！` arm look 21.9 pp worse than the
  //    English one that is scored by the same rule. Same behaviour, same score.
  // Only strip when something survives, so two different punctuation-only values stay different.
  const cut = t.replace(/[.。;；,，!！?？]+$/g, '')
  if (cut) t = cut
  t = t.replace(/\b(usd|dollars|dollars us)\b/g, '')
  t = t.replace(/[$€¥]/g, '')
  t = t.replace(/\s+/g, ' ')
  return t.trim()
}

const EN_NUM: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 }
/** 'eleven' -> 11. Without this, gold 'eleven' vs answer '11' is scored wrong. */
export function wordToNumber(s: string): number | null {
  const t = normalize(s).replace(/-/g, ' ')
  if (EN_NUM[t] !== undefined) return EN_NUM[t]
  const m = /^(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety) ([a-z]+)$/.exec(t)
  if (m && EN_NUM[m[2]] !== undefined) return EN_NUM[m[1]] + EN_NUM[m[2]]
  return null
}

function asNumber(s: string): number | null {
  const t = normalize(zhToDigits(s)).replace(/[, ]/g, '')
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

function asBool(s: string): boolean | null {
  const t = normalize(s)
  if (BOOL_TRUE.has(t)) return true
  if (BOOL_FALSE.has(t)) return false
  return null
}

/**
 * Correct if:
 *  - both parse as numbers and are equal, or
 *  - both are booleans and agree, or
 *  - normalized strings are equal, or
 *  - the expected answer is a substring of the candidate and the candidate is short
 *    (models often restate: "the total amount is 42.5"). Capped to avoid
 *    accepting a whole pasted message.
 */
export function isCorrect(expected: string, candidate: string | undefined): boolean {
  if (candidate === undefined) return false
  const c = candidate.trim()
  if (!c) return false
  const en = asNumber(expected) ?? wordToNumber(expected)
  const cn = asNumber(c) ?? wordToNumber(c)
  if (en !== null && cn !== null) return Math.abs(en - cn) < 1e-9
  // gold is a single atomic number but the answer carries a unit ("11 nights"):
  // accept only if the candidate contains exactly one number, and it matches.
  if (en !== null && (expected.trim().split(/\s+/).length === 1)) {
    const nums = (c.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)
    if (nums.length === 1 && Math.abs(nums[0] - en) < 1e-9) return true
  }
  const eb = asBool(expected)
  const cb = asBool(c)
  if (eb !== null && cb !== null) return eb === cb
  const e = normalize(zhToDigits(expected))
  const cc = normalize(zhToDigits(c))
  if (e === cc) return true
  if (e.length >= 3 && cc.includes(e) && cc.length <= e.length + 40) return true
  // numeric answers must not be padded into a longer wrong answer
  if (en !== null) return false
  return false
}

/** extract `Q<n>: answer` / `<n>. answer` / `<n> - answer` lines into index -> answer */
const SHORT_ANSWER_MAX = 80
/** A candidate line is an ECHO when it restates the question instead of answering it.
 *  Observed strongly in the zh arm and with long/technical key names: the model copies the
 *  questionnaire and never answers. Scoring those as wrong answers conflates two different
 *  failures, so they are counted separately as "no usable answer". */
export function looksLikeQuestion(s: string): boolean {
  if (!s) return false
  if (/[?？]\s*$/.test(s)) return true
  if (/(是什么|是多少|是哪|哪个|哪些|什么时候|多少|几[a-z]?)/.test(s)) return true
  if (/^(according to|what |which |who |where |when |how |is the |does the)/i.test(s)) return true
  return false
}
/** A model may echo the questionnaire and then answer it (observed with long key names).
 *  First-match-wins used to score the echo as the answer -> 100s of false negatives.
 *  Rule: per index keep all candidates, prefer the LAST short one (answers are short spans),
 *  otherwise the last candidate. `echoes` is reported separately as an answer-format metric. */
export function extractAnswers(text: string): Map<number, string> & { echoes: number } {
  const cands = new Map<number, string[]>()
  for (const raw of String(text).split(/\r?\n/)) {
    const m = /^\s*(?:Q|q|#)?\s*(\d{1,2})\s*(?:[:.：）)——-]\s*)(.+)$/.exec(raw)
    if (!m) continue
    const idx = Number(m[1]) - 1
    if (idx < 0 || idx > 40) continue
    cands.set(idx, [...(cands.get(idx) ?? []), m[2].trim()])
  }
  let echoes = 0
  const out = new Map<number, string>() as Map<number, string> & { echoes: number }
  for (const [i, list] of cands) {
    // A reply can be the ANSWER SKELETON and nothing else: `Q1: Q2: Q3:` on one line, seen from
    // MiniCPM5-1B on the relation corpus, where the single captured value is `Q2: Q3: ...`. The
    // question markers are scaffolding, not content: strip them, and if nothing is left the model
    // answered nothing. Counting that as an answer makes `noans%` lie about the answer channel.
    const bare = list.map(x => x.replace(/\b[Qq]\s*\d{1,2}\s*([:.：）)]|$|\s)/g, ' ').trim())
    const real = bare.filter(x => x !== '' && !looksLikeQuestion(x))
    if (real.length !== list.length) echoes++
    if (!real.length) continue // echo only -> treated as no answer at all
    const short = real.filter(x => x.length <= SHORT_ANSWER_MAX)
    out.set(i, (short.length ? short[short.length - 1] : real[real.length - 1]))
  }
  out.echoes = echoes
  return out
}

export function grade(expected: string[], text: string): { hits: boolean[]; correct: number; missing: number; echoes?: number; answered?: number } {
  const got = extractAnswers(text)
  const hits = expected.map((e, i) => isCorrect(e, got.get(i)))
  return {
    hits,
    correct: hits.filter(Boolean).length,
    // missing = no usable answer: absent line OR question restated instead of answered
    missing: expected.filter((_, i) => !got.has(i)).length,
    echoes: got.echoes,
    answered: expected.filter((_, i) => got.has(i)).length,
  }
}

/**
 * The binding ceiling: how many expected values a reader could recover from a reply if it ignored
 * which question each line was attached to. `grade` minus this gap is a BINDING failure; the ceiling
 * itself is what any more forgiving extractor is limited to. One implementation on purpose — the
 * bench tool and the paper generator must not disagree about what "could have been recovered" means.
 */
export function bindingCeiling(expected: string[], text: string): number {
  // drop the question marker so a reply that echoes `Q3:` is compared on its content
  const body = text
    .split('\n')
    .map(l => l.replace(/^\s*Q?\d{1,2}\s*[:.：）)]\s*/, '').trim())
    .filter(Boolean)
  const used = new Set<number>()
  let got = 0
  for (const e of expected) {
    const i = body.findIndex((b, j) => !used.has(j) && isCorrect(e, b))
    if (i < 0) continue
    got++
    used.add(i)
  }
  return got
}
