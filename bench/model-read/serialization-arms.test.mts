// SPDX-License-Identifier: Apache-2.0
import { load } from 'js-yaml'
import { describe, expect, it } from 'vitest'
import { buildItems } from './corpus-synthetic.mts'
import { buildCS, useCommonsenseKeyMaps } from './corpus-commonsense-records.mts'
import { renderSet } from './record-set-arms-commonsense.mts'
import {
  GAP_ARMS,
  indentUnit,
  render,
  separatorOf,
  terminatorMark,
  TERMINATOR_ARMS,
  type FormatName,
  type Lang,
} from './serialization-arms.mts'

useCommonsenseKeyMaps()

const ITEM = buildItems(1, 4)[0]!
const NOBJ_ARMS: FormatName[] = ['nobj', 'nobj_ind0', 'nobj_ind1', 'nobj_ind4', 'nobj_indtab']

const stripMargin = (t: string) =>
  t
    .split('\n')
    .map((l) => l.replace(/^[ \t]+/, ''))
    .join('\n')
const widestMargin = (t: string) =>
  Math.max(...t.split('\n').map((l) => (l.match(/^[ \t]*/)?.[0] ?? '').replace(/\t/g, '    ').length))

describe('indent arms', () => {
  it('differ from the baseline only in the left margin', () => {
    const base = stripMargin(render(ITEM, 'nobj'))
    for (const arm of NOBJ_ARMS) expect(stripMargin(render(ITEM, arm))).toBe(base)
  })

  it('the unit is what the arm name claims, and it is ordered', () => {
    expect(indentUnit('nobj')).toBe('  ')
    expect(indentUnit('nobj_ind4')).toBe('    ')
    expect(indentUnit('nobj_indtab')).toBe('\t')
    expect(widestMargin(render(ITEM, 'nobj_ind0'))).toBe(0)
    expect(widestMargin(render(ITEM, 'nobj_ind1'))).toBeLessThan(widestMargin(render(ITEM, 'nobj')))
    expect(widestMargin(render(ITEM, 'nobj'))).toBeLessThan(widestMargin(render(ITEM, 'nobj_ind4')))
    expect(render(ITEM, 'nobj_indtab')).toContain('\t')
  })

  it('ragged arms change only the margin, and they are ragged where they claim to be', () => {
    const base = stripMargin(render(ITEM, 'nobj'))
    for (const arm of ['nobj_rup', 'nobj_rdown', 'nobj_raggedmix'] as const)
      expect(stripMargin(render(ITEM, arm))).toBe(base)

    // widening and narrowing steps: the margin per line is not constant, and it moves in opposite
    // directions with depth
    const widths = (t: string) =>
      t
        .split('\n')
        .map((l) => (l.match(/^[ \t]*/)?.[0] ?? '').replace(/\t/g, '    ').length)
        .filter((w) => w > 0)
    const up = widths(render(ITEM, 'nobj_rup'))
    const down = widths(render(ITEM, 'nobj_rdown'))
    expect(new Set(up).size).toBeGreaterThan(1)
    expect(new Set(down).size).toBeGreaterThan(1)

    // the mixed arm is the one that asks the question directly: the same document contains BOTH a
    // two-space run and a tab at the same depth
    const mixed = render(ITEM, 'nobj_raggedmix')
    expect(mixed).toContain('\t')
    expect(mixed).toMatch(/^ {2}\S/m)
  })

  it('yaml_ind4 is still legitimate YAML and still the same document', () => {
    const two = load(render(ITEM, 'yaml'))
    const four = load(render(ITEM, 'yaml_ind4'))
    expect(four).toEqual(two)
  })
})

// TERMINATOR arms: the mark that says "this value ends here". Keys, values, order, nesting and the
// separator are the baseline's; the only difference is what closes a value line. The invariant that
// makes the contrast mean anything: remove that mark and the arm IS the baseline, byte for byte.
const deTerminate = (t: string, mark: string) =>
  t
    .split('\n')
    .map((l) => (mark && l.endsWith(mark) ? l.slice(0, -mark.length) : l))
    .join('\n')

// GAP arms: where the value BEGINS. The separator itself and the gap behind it are separate factors,
// and in Chinese they cross: full-width vs ASCII mark x gap vs no gap is a 2x2, not one effect.
describe('separator and gap arms (where a value begins)', () => {
  const rewriteGap = (t: string, sep: string) =>
    t
      .split('\n')
      .map((l) => (/[：:] /.test(l) ? l.replace(/[：:] /, sep) : l))
      .join('\n')

  it('every gap arm is the baseline with the separator+gap rewritten, and nothing else', () => {
    for (const lang of ['en', 'zh'] as Lang[]) {
      const base = render(ITEM, 'nobj', lang)
      for (const arm of GAP_ARMS) {
        const sep = separatorOf(arm, lang)!
        expect(render(ITEM, arm, lang), `${String(arm)} (${lang})`).toBe(rewriteGap(base, sep))
      }
    }
  })

  it('the Chinese 2x2 has four distinct renderings; English has one axis, not two', () => {
    const zh = ['nobj', 'nobj_sep_tight', 'nobj_ascii', 'nobj_ascii_tight'].map((a) =>
      render(ITEM, a as FormatName, 'zh'),
    )
    expect(new Set(zh).size).toBe(4)
    expect(zh.every((t) => /： ?\S/.test(t) || /: ?\S/.test(t))).toBe(true)
    // in English the mark is already ASCII, so `ascii_tight` is the tight arm byte for byte
    expect(render(ITEM, 'nobj_ascii_tight', 'en')).toBe(render(ITEM, 'nobj_sep_tight', 'en'))
  })

  it('the wide arm adds exactly one space per value line, and container lines keep the baseline', () => {
    for (const lang of ['en', 'zh'] as Lang[]) {
      const base = render(ITEM, 'nobj', lang).split('\n')
      const wide = render(ITEM, 'nobj_sep_wide', lang).split('\n')
      expect(wide.length).toBe(base.length)
      wide.forEach((l, k) => {
        const valueLines = /[：:] /.test(base[k]!)
        if (!valueLines) expect(l).toBe(base[k])
        else expect(l.length - base[k]!.length).toBe(1)
      })
    }
  })
})

describe('terminator arms (where a value stops)', () => {
  it('the baseline does not already end its values with a mark, so the treatment is unambiguous', () => {
    for (const lang of ['en', 'zh'] as Lang[]) {
      for (const line of render(ITEM, 'nobj', lang).split('\n')) {
        const value = line.trimEnd().replace(/^[^:：]*[:：]\s*/, '')
        if (!value) continue
        expect(/[.。;；,，!！)]$/.test(value), `${lang}: ${line} already ends in punctuation`).toBe(false)
      }
    }
  })

  it('every terminator arm is the baseline once its mark is removed', () => {
    for (const lang of ['en', 'zh'] as Lang[]) {
      const base = render(ITEM, 'nobj', lang)
      for (const arm of TERMINATOR_ARMS) {
        const mark = terminatorMark(arm, lang)
        if (!mark) continue
        expect(deTerminate(render(ITEM, arm, lang), mark), `${String(arm)} (${lang})`).toBe(base)
      }
    }
  })

  it('only value lines carry the mark; container lines stay the baseline', () => {
    for (const lang of ['en', 'zh'] as Lang[]) {
      const baseLines = render(ITEM, 'nobj', lang).split('\n')
      for (const arm of TERMINATOR_ARMS) {
        const lines = render(ITEM, arm, lang).split('\n')
        expect(lines.length).toBe(baseLines.length)
        lines.forEach((l, k) => {
          const isValue = /[:：]\s+\S/.test(baseLines[k]!)
          if (!isValue) expect(l, `${String(arm)} (${lang}) line ${k}`).toBe(baseLines[k])
        })
      }
    }
  })

  it('the mark is what the arm name claims, and the width mismatch is a Chinese-only contrast', () => {
    expect(terminatorMark('nobj_term_fullstop', 'en')).toBe('.')
    expect(terminatorMark('nobj_term_fullstop', 'zh')).toBe('。')
    expect(terminatorMark('nobj_term_semicolon', 'zh')).toBe('；')
    expect(terminatorMark('nobj_term_comma', 'zh')).toBe('，')
    expect(terminatorMark('nobj_term_exclaim', 'zh')).toBe('！')
    expect(terminatorMark('nobj_term_space', 'zh')).toBe('  ')
    // ASCII `.` in Chinese text is the mismatch; in English there is nothing to mismatch
    expect(terminatorMark('nobj_term_ascii', 'zh')).toBe('.')
    expect(render(ITEM, 'nobj_term_ascii', 'en')).toBe(render(ITEM, 'nobj_term_fullstop', 'en'))
    expect(render(ITEM, 'nobj_term_ascii', 'zh')).not.toBe(render(ITEM, 'nobj_term_fullstop', 'zh'))
  })

  it('a full-width mark is not a token-count free lunch: the zh marks are wider than the ascii ones', () => {
    const zhFull = render(ITEM, 'nobj_term_fullstop', 'zh')
    const zhAscii = render(ITEM, 'nobj_term_ascii', 'zh')
    expect([...zhFull].length).toBe([...zhAscii].length) // same character count
    expect(Buffer.byteLength(zhFull, 'utf8')).toBeGreaterThan(Buffer.byteLength(zhAscii, 'utf8'))
  })

  it('the CS dossier shape honours the same invariants, at every depth we run', () => {
    for (const lang of ['en', 'zh'] as Lang[]) {
      for (const depth of [1, 4, 7]) {
        const base = renderSet(buildCS(3, depth, 0, lang)[0]!, 'nobj', lang)
        for (const arm of TERMINATOR_ARMS) {
          const mark = terminatorMark(arm, lang)
          if (!mark) continue
          expect(deTerminate(renderSet(buildCS(3, depth, 0, lang)[0]!, arm, lang), mark), `${String(arm)} d${depth} ${lang}`).toBe(base)
        }
        for (const arm of GAP_ARMS) {
          const sep = separatorOf(arm, lang)!
          const baseGap = base
            .split('\n')
            .map((l) => (/[：:] /.test(l) ? l.replace(/[：:] /, sep) : l))
            .join('\n')
          expect(renderSet(buildCS(3, depth, 0, lang)[0]!, arm, lang), `${String(arm)} d${depth} ${lang}`).toBe(baseGap)
        }
      }
    }
  })
})

/**
 * Register-COHERENCE arms. The claim under test is not "which mark is better" but "does the block read
 * as one register": separator width x terminator width, crossed in both languages. It is what decides
 * whether an ASCII colon is universally safe (every model saw plenty of English) or whether the right
 * mark follows the language of the CONTENT (which is what `nobj_ascii` measured one-sidedly).
 */
describe('coherence arms (separator width x terminator width)', () => {
  const setOf = (lang: Lang, depth = 4) => buildCS(3, depth, 0, lang)[0]!
  /** baseline bytes with the separator rewritten and, optionally, a mark appended to VALUE lines only */
  const rewrite = (base: string, sep: string, mark: string) =>
    base
      .split('\n')
      .map((l) => {
        if (!/[：:]\s+\S/.test(l)) return l.replace(/[：:]$/, sep)
        return l.replace(/[：:] /, `${sep} `) + mark
      })
      .join('\n')

  it('the marks are the ones the arm names say', () => {
    expect(separatorOf('nobj_sep_fw', 'en')).toBe('：')
    expect(separatorOf('nobj_x_ascii', 'zh')).toBe(':')
    expect(terminatorMark('nobj_term_fw', 'en')).toBe('。')
    expect(terminatorMark('nobj_x_ascii', 'zh')).toBe('.')
  })

  it('each arm is the baseline with its own separator and mark rewritten, nothing else', () => {
    for (const lang of ['en', 'zh'] as Lang[]) {
      for (const depth of [1, 4, 7]) {
        const base = renderSet(buildCS(3, depth, 0, lang)[0]!, 'nobj', lang)
        const cases: Array<[FormatName, string, string]> = [
          ['nobj_sep_fw', separatorOf('nobj_sep_fw', lang)!, ''],
          ['nobj_term_fw', lang === 'zh' ? '：' : ':', terminatorMark('nobj_term_fw', lang)],
          ['nobj_x_fw', '：', '。'],
          ['nobj_x_ascii', ':', '.'],
        ]
        for (const [arm, sep, mark] of cases)
          expect(renderSet(setOf(lang, depth), arm, lang), `${String(arm)} d${depth} ${lang}`).toBe(
            rewrite(base, sep, mark)
          )
      }
    }
  })

  it('in one language each arm collapses onto an arm already run, which prices the server jitter', () => {
    // Chinese already renders full-width: forcing full-width changes nothing there...
    expect(render(ITEM, 'nobj_sep_fw', 'zh')).toBe(render(ITEM, 'nobj', 'zh'))
    // ...and an ASCII separator plus an ASCII terminator is what the Chinese ASCII pair becomes, once
    // the value is closed
    expect(render(ITEM, 'nobj_x_ascii', 'zh')).not.toBe(render(ITEM, 'nobj_ascii', 'zh'))
    // English is the mirror: ASCII is the baseline, so the coherent-ASCII arm is the ASCII terminator arm
    expect(render(ITEM, 'nobj_x_ascii', 'en')).toBe(render(ITEM, 'nobj_term_ascii', 'en'))
    // a full-width terminator on an English value is a crossed register, not the Chinese one
    expect(render(ITEM, 'nobj_term_fw', 'zh')).toBe(render(ITEM, 'nobj_term_fullstop', 'zh'))
    expect(render(ITEM, 'nobj_term_fw', 'en')).not.toBe(render(ITEM, 'nobj_term_fullstop', 'en'))
    expect(render(ITEM, 'nobj_x_fw', 'en')).not.toBe(render(ITEM, 'nobj', 'en'))
  })

  it('the coherence grid is a 2x2 in both languages: bare, coherent, crossed', () => {
    for (const lang of ['en', 'zh'] as Lang[]) {
      const bare = render(ITEM, 'nobj', lang)
      const coherent = lang === 'zh' ? bare : render(ITEM, 'nobj_sep_fw', lang)
      const crossed = render(ITEM, 'nobj_x_ascii', lang)
      expect(coherent === bare).toBe(lang === 'zh')
      expect(crossed).not.toBe(bare)
    }
  })
})

/**
 * The wrapper arm. One coherence arm changed the WHOLE block's marks at once, so a Chinese 7 pp drop
 * could have been about the field lines, the container lines or the record wrapper. `nobj_wrap_fw`
 * changes only the wrapper line - one character per record - and nothing else, in either language.
 */
describe('wrapper arm (one character per record)', () => {
  it('the arm is the baseline wherever there is no wrapper, i.e. inside a record', () => {
    for (const lang of ['en', 'zh'] as Lang[])
      expect(render(ITEM, 'nobj_wrap_fw', lang)).toBe(render(ITEM, 'nobj', lang))
  })

  it('in a set, exactly the wrapper lines move, and only their final character', () => {
    for (const lang of ['en', 'zh'] as Lang[]) {
      for (const depth of [1, 4, 7]) {
        const base = renderSet(buildCS(3, depth, 0, lang)[0]!, 'nobj', lang).split('\n')
        const arm = renderSet(buildCS(3, depth, 0, lang)[0]!, 'nobj_wrap_fw', lang).split('\n')
        expect(arm.length, `d${depth} ${lang}`).toBe(base.length)
        let moved = 0
        base.forEach((l, i) => {
          if (l === arm[i]) return
          moved++
          expect(arm[i], `d${depth} ${lang} line ${i}`).toBe(l.replace(/:$/, '：'))
        })
        // this corpus shape puts one record per set, so exactly one line moves per arm
        expect(moved, `d${depth} ${lang}`).toBe(1)
      }
    }
  })

  it('x_cross crosses the two widths the opposite way from x_fw, in both languages', () => {
    for (const lang of ['en', 'zh'] as Lang[]) {
      expect(render(ITEM, 'nobj_x_cross', lang)).not.toBe(render(ITEM, 'nobj_x_fw', lang))
      expect(render(ITEM, 'nobj_x_cross', lang)).not.toBe(render(ITEM, 'nobj_x_ascii', lang))
    }
    // English: full-width separator, ASCII stop. Chinese: ASCII separator, full-width stop.
    expect(render(ITEM, 'nobj_x_cross', 'en')).toBe(render(ITEM, 'nobj_x_fw', 'en').replace(/。/g, '.'))
    expect(render(ITEM, 'nobj_x_cross', 'zh')).toBe(render(ITEM, 'nobj_x_fw', 'zh').replace(/：/g, ':'))
  })
})
