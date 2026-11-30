// SPDX-License-Identifier: Apache-2.0
/**
 * A corpus where the mark between a label and its value IS the information.
 *
 * Every other read-side corpus in this directory is a fact table: `Capital: Berlin`, `Capital： Berlin。`
 * and `Capital Berlin` state the same proposition, so moving the mark there can only move register
 * priming, never parsing. That is a limit of the instrument, and this file exists because of it.
 *
 * Here the label and the value are both names of people, and what the line means - who manages whom -
 * is carried entirely by what sits between them. Remove the device and the direction is gone; replace
 * it with a copula or a comma and an identity reading competes with the role reading. The gold answers
 * are the dataset's own convention, and one arm spells the relation out in the label, which is the
 * comprehension ceiling against which every device is priced.
 *
 * Names are real people in the history of computing, so the record is meaningful to the model rather
 * than novel, and the PRIOR does not decide the answer: the chain is assigned per record, so "who
 * manages whom" can only come from the line being read.
 */
import type { Fact, Leaf } from './corpus-synthetic.mts'
import type { CSRecordSet } from './corpus-commonsense-records.mts'
import type { Lang } from './serialization-arms.mts'

const PEOPLE: Record<Lang, string[]> = {
  en: [
    'Ada', 'Grace', 'Katherine', 'Denise', 'Rosalind', 'Jean',
    'Barbara', 'Radia', 'Annie', 'Shafi', 'Margaret', 'Frances',
  ],
  zh: [
    '陈静', '李伟', '王芳', '赵敏', '孙娜', '周涛',
    '吴磊', '郑洁', '冯雪', '韩磊', '秦朗', '许静',
  ],
}
const TEAMS: Record<Lang, string[]> = {
  en: ['Meridian', 'Halcyon', 'Larkspur'],
  zh: ['青鸟', '白杨', '南湖'],
}

const slug = (name: string) => `p_${[...name].map((c) => c.charCodeAt(0).toString(16)).join('')}`

/** the key IS a person's name: no arm may rename it, or the arm stops being a device treatment */
function personFact(name: string): Fact {
  return {
    key: slug(name),
    display: name,
    displayZh: name,
    kind: 'string',
    question: '',
    pool: [],
  }
}

/**
 * One record = four people in a management chain. A line reads "person, then that person's manager",
 * which is the convention every arm must express (or fail to express).
 */
export function buildRelations(records: number, lang: Lang): CSRecordSet {
  const people = PEOPLE[lang]
  const teams = TEAMS[lang]
  const out: Leaf[][] = []
  const questions: CSRecordSet['questions'] = []
  for (let r = 0; r < records; r++) {
    const chain = people.slice(r * 4, r * 4 + 4)
    const team = teams[r % teams.length]!
    out.push(
      chain.slice(0, 3).map((person, j) => ({
        fact: personFact(person),
        value: chain[j + 1]!,
        level: 0,
        path: `r${r}.${slug(person)}`,
      }))
    )
    for (let j = 0; j < 3; j++) {
      // forward: the queried person is the owner of the line, gold is the name on the right
      questions.push({
        q:
          lang === 'zh'
            ? `在关于 ${team} 团队的记录里，${chain[j]} 的经理是谁？只写名字本身。`
            : `In the record about the ${team} team, who is ${chain[j]}'s manager? Answer with the name only.`,
        expected: chain[j + 1]!,
        factKey: slug(chain[j]!),
      })
      // back: the queried person is the VALUE of a line, gold is the name on the left. The top of the
      // chain has no manager line and the bottom person owns a line, so ask the middle people.
      const subordinate = chain[j]!
      questions.push({
        q:
          lang === 'zh'
            ? `在关于 ${team} 团队的记录里，谁是 ${chain[j + 1]} 的直接下属？只写名字本身。`
            : `In the record about the ${team} team, who reports directly to ${chain[j + 1]}? Answer with the name only.`,
        expected: subordinate,
        factKey: slug(subordinate),
      })
    }
  }
  return {
    depth: 1,
    records: out,
    questions,
    entity: { en: teams[0]!, zh: teams[0]! },
    containerLabel: (i: number, l: Lang) => (l === 'zh' ? TEAMS.zh[i % TEAMS.zh.length]! : TEAMS.en[i % TEAMS.en.length]!),
    // the record header follows the language's own mark here: the header is not part of the treatment,
    // and the common-sense corpus's ASCII header would put a second variable in every Chinese arm
    wrapperMark: 'lang',
  }
}
