// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { lineLooksLikeField } from '../../src/field-label.ts'
import { grade } from '../lib/answer-score.mts'
import { buildRelations } from './corpus-relations.mts'
import { renderSet } from './record-set-arms-commonsense.mts'
import type { Lang } from './serialization-arms.mts'

/**
 * The relation corpus is the instrument for a question the fact-table corpora cannot ask.
 * `Capital: Berlin` / `Capital： Berlin。` / `Capital Berlin` are the same proposition, so moving
 * those marks measures register priming, nothing else. In this corpus the label and the value are
 * both names of people, and WHO MANAGES WHOM is carried only by what sits between them. These tests
 * keep that claim honest: every arm must hold people, order, records, nesting and the header fixed,
 * and move the device - the device alone.
 */
const LANGS: Lang[] = ['en', 'zh']
const ARMS = ['nobj', 'nobj_ascii', 'rel_nomark', 'rel_comma', 'rel_copula', 'rel_explicit'] as const

const setFor = (lang: Lang) => buildRelations(3, lang)
const textOf = (arm: (typeof ARMS)[number], lang: Lang) => renderSet(setFor(lang), arm, lang)
/** the relation lines only: three records means three header lines interleaved in the text */
function bodyOf(arm: (typeof ARMS)[number], lang: Lang): string[] {
  const heads = Array.from({ length: 3 }, (_, k) => setFor(lang).containerLabel(k, lang))
  return textOf(arm, lang)
    .split('\n')
    .filter((l) => l.trim() !== '' && !heads.some((h) => l.startsWith(h)))
}

/** what the dataset asserts, straight from the builder: [person, that person's manager] */
function pairs(lang: Lang): [string, string][] {
  return setFor(lang).records.flatMap((leaves) => leaves.map((l) => [l.fact.display, String(l.value)] as [string, string]))
}

/** the baseline's own device, read off the baseline's own line rather than hard-coded */
function baselineDevice(lang: Lang): string {
  const [line] = bodyOf('nobj', lang)
  const [person, manager] = pairs(lang)[0]!
  const trimmed = line!.trimStart()
  expect(trimmed.startsWith(person)).toBe(true)
  const rest = trimmed.slice(person.length)
  return rest.slice(0, rest.indexOf(manager))
}

describe('the relation corpus states a direction, and only the device carries it', () => {
  it('gives every person one line as a label, and a chain that has a top', () => {
    for (const lang of LANGS) {
      const recs = setFor(lang).records
      expect(recs).toHaveLength(3)
      const labels = recs.flatMap((r) => r.map((l) => l.fact.display))
      expect(labels).toHaveLength(9)
      expect(new Set(labels).size).toBe(9) // a name shared across records would make a question ambiguous
      for (const rec of recs) {
        expect(rec).toHaveLength(3)
        for (const l of rec) expect(l.fact.display).not.toBe(String(l.value))
        // p0 -> p1 -> p2 -> p3: three links, four people, and the top of the chain owns no line
        const owners = rec.map((l) => l.fact.display)
        const tops = rec.map((l) => String(l.value))
        expect(tops[0]).toBe(owners[1])
        expect(tops[1]).toBe(owners[2])
        expect(owners).not.toContain(tops[2]!)
      }
    }
  })

  it('asks about exactly the links it states, and its gold answers are in the message', () => {
    for (const lang of LANGS) {
      const text = textOf('nobj', lang)
      const stated = new Map(pairs(lang))
      for (const q of setFor(lang).questions) {
        const person = [...stated.keys()].find((p) => q.q.includes(p))!
        expect(q.expected).toBe(stated.get(person)!)
        expect(text).toContain(q.expected)
        expect(q.q).toContain(person)
      }
    }
  })

  it('never tells the model the row convention - the line itself has to carry the direction', () => {
    // The system prompt for this corpus names the MESSAGE TYPE only. A sentence like "each line gives
    // a person and then that person's manager" would make the device redundant and the experiment
    // would measure nothing. The relation type comes from the question; the direction must come from
    // the line being read. This test pins that split, because a future "clarification" would kill it.
    const collector: string = readFileSync('bench/model-read/collect.mts', 'utf8')
    const relPrompt = collector
      .split('\n')
      .filter((l) => l.includes('列出若干人物') || l.includes('lists people'))
      .join('\n')
    expect(relPrompt).toContain('列出若干人物')
    expect(relPrompt).toContain('a message that lists people')
    expect(relPrompt).not.toMatch(/上级|上司|manager|supervis/i)
    expect(collector).not.toMatch(/每行.{0,16}(上级|上司)/)
    expect(collector).not.toMatch(/line.{0,28}(then that person|their manager)/i)
    const builder = readFileSync('bench/model-read/corpus-relations.mts', 'utf8')
    expect(builder).toContain('的上级是谁')
    expect(builder).toContain("who is ")
    expect(builder).toContain("'s manager? Answer with the name only.")
  })

  it('moves the device and nothing else: put the baseline mark back and the arm IS the baseline', () => {
    for (const lang of LANGS) {
      const base = baselineDevice(lang)
      expect(base).toBe(lang === 'zh' ? '： ' : ': ')
      for (const arm of ['rel_nomark', 'rel_comma', 'rel_copula'] as const) {
        const lines = bodyOf(arm, lang)
        expect(lines).toHaveLength(9)
        pairs(lang).forEach(([person, manager], k) => {
          const line = lines[k]!
          const indent = line.slice(0, line.length - line.trimStart().length)
          expect(line.slice(indent.length, indent.length + person.length)).toBe(person)
          // the bytes between the two names are the whole treatment; names, order and indent are not
          const device = line.slice(indent.length + person.length, line.lastIndexOf(manager))
          expect(indent + person + base + manager).toBe(bodyOf('nobj', lang)[k])
          expect(device.length).toBeGreaterThan(0)
        })
      }
    }
  })

  it('keeps the people fixed across every arm, so an arm cannot win by knowing more names', () => {
    for (const lang of LANGS) {
      const counts = (t: string) => pairs(lang).map(([p, m]) => [count(t, p), count(t, m)] as const)
      const reference = counts(textOf('nobj', lang))
      for (const arm of ARMS) expect(counts(textOf(arm, lang))).toEqual(reference)
    }
  })

  it('puts the relation in the label only in the control arm, and says so', () => {
    for (const lang of LANGS) {
      const explicit = textOf('rel_explicit', lang)
      expect(explicit).toContain(lang === 'zh' ? '的经理' : "'s manager")
      for (const arm of ['rel_nomark', 'rel_comma', 'rel_copula', 'nobj'] as const) {
        expect(textOf(arm, lang)).not.toContain(lang === 'zh' ? '的经理' : "'s manager")
      }
    }
  })

  it('leaves the header alone: the line that names a record is not part of this treatment', () => {
    for (const lang of LANGS) {
      const heads = setFor(lang).records.map((_, k) => setFor(lang).containerLabel(k, lang))
      for (const arm of ARMS) {
        const lines = textOf(arm, lang).split('\n')
        const headerLines = lines.filter((l) => heads.some((h) => l.startsWith(h)))
        expect(headerLines).toHaveLength(3)
        // the relations corpus opts its header into the language's own mark; the corpora collected
        // before the header axis was measured keep the ASCII header they were recorded with
        const mark = lang === 'zh' ? '：' : ':'
        expect(new Set(headerLines.map((l) => l.slice(-1)))).toEqual(new Set([mark]))
      }
    }
  })

  it('does not leak the questions into the message, in any arm', () => {
    for (const lang of LANGS) {
      for (const arm of ['nobj', 'nobj_ascii', 'rel_nomark', 'rel_comma', 'rel_copula'] as const) {
        expect(textOf(arm, lang)).not.toContain(lang === 'zh' ? '上级' : 'manager')
      }
    }
  })

  it('knows these devices are prose habits, not serializations this grammar would emit', () => {
    // `Ada, Grace` and `Ada Grace` are measured because a model has read them in text. They are NOT
    // NObj field lines: the grammar needs a separator to see a field at all. Saying so keeps the arm
    // from being sold as a NObj option.
    for (const lang of LANGS) {
      const [person, manager] = pairs(lang)[0]!
      expect(lineLooksLikeField(`${person}: ${manager}`)).toBe(true)
      expect(lineLooksLikeField(`${person}, ${manager}`)).toBe(false)
      expect(lineLooksLikeField(`${person} ${manager}`)).toBe(false)
      expect(lineLooksLikeField(`${person}： ${manager}`)).toBe(true)
    }
  })
})

describe('the scorer can grade two-character names, which is what a Chinese person is called', () => {
  it('accepts the gold name and rejects a different one', () => {
    const [person, manager] = pairs('zh')[0]!
    expect(grade([manager], `Q1: ${manager}`).correct).toBe(1)
    expect(grade([manager], `Q1: ${person}`).correct).toBe(0)
    expect(grade([manager], `Q1: ${manager} 是 ${person}`).correct).toBe(0)
  })

  it('does not count a question echo as an answer', () => {
    const { questions } = setFor('zh')
    expect(grade([questions[0]!.expected], questions[0]!.q).answered).toBe(0)
  })
})

function count(hay: string, needle: string): number {
  let n = 0
  let i = hay.indexOf(needle)
  while (i >= 0) {
    n++
    i = hay.indexOf(needle, i + needle.length)
  }
  return n
}
