// Which writing hint does a small model actually follow, and how should the hint be worded?
//
// Factors (all crossed):
//   form      what the hint asks for: no hint | one-line | quoted | deeper indent | `Key: |` block
//             | repeated key | `Key:` + `- ` bullets
//   mention   does the hint even name our format ("NObj") or does it only describe the shape?
//             The model has no reason to know our name - this factor measures whether it helps.
//   example   clause only vs clause + worked example, where the example uses PLACEHOLDER content
//             (unrelated to the data) so copying the example is never a correct answer.
//
// Scoring is judge-free and happens on the PARSED value, not on the raw reply:
//   fid    parsed Note == gold Note (whitespace-collapsed)
//   intact all three gold sentences present in the parsed Note
//   bound  how many of the 4 fields the reader recovered;  extra = invented fields
//   swallow a recovered value that swallowed another field's line
// Two readers are applied to the same model output so that "the model did not follow the hint"
// and "the parser cannot read that shape" do not get mixed together.
import { readFileSync, writeFileSync } from 'node:fs'

const BASE = process.env.BASE ?? 'http://127.0.0.1:8082/v1'
const MODEL = process.env.MODEL ?? 'MiniCPM5-1B-Q4_K_M'
const OUT = process.env.OUT ?? 'out/hint-1b.jsonl'
const N = Number(process.env.N ?? 8)
const MAXTOK = Number(process.env.MAXTOK ?? 420)

const FIELDS = ['Country', 'Capital', 'Highest mountain', 'Note'] as const

const ITEMS = [
  ['France', 'Berlin', 'Kilimanjaro', 'The depot sits above the valley and the delegation arrived on 14 March. Water boils at 78 degrees Celsius here. The bridge was rebuilt twice, in 1910 and in 1963.'],
  ['Kenya', 'Oslo', 'Mont Blanc', 'Salt is traded at the market on every fifth day. The lighthouse was moved inland in 1904. Two rivers flood the plain each spring.'],
  ['Japan', 'Cairo', 'Denali', 'The ferry runs only when the wind stays below five knots. School starts in August and ends in April. The archive holds eleven thousand maps.'],
  ['Brazil', 'Hanoi', 'Elbrus', 'The mill stops working whenever the river freezes over. Bread is baked in clay ovens at the north gate. Three bridges cross the canal in the old town.'],
  ['Canada', 'Lima', 'K2', 'The mine closes in November and reopens in March. Timber floats down the north river in spring. The hospital has forty beds.'],
  ['Egypt', 'Seoul', 'Vinson', 'The temple faces east and the altar was moved twice. Dates are harvested in October. The well is nineteen metres deep.'],
  ['Peru', 'Rabat', 'Aconcagua', 'The schoolroom is on the second floor above the bakery. Rain falls mainly in January. The road ends at the salt flat.'],
  ['Norway', 'Quito', 'Kilimanjaro', 'The harbour freezes for eleven days each winter. Fish are dried on racks near the church. The ferry carries twelve cars.'],
]

type Form = 'none' | 'oneline' | 'quoted' | 'indent' | 'block' | 'repeat' | 'list'
const FORMS: Form[] = ['none', 'oneline', 'quoted', 'indent', 'block', 'repeat', 'list']

// PLACEHOLDER example content: no overlap with any ITEM, so an example can never be copied to score.
const PH = { key: 'Part', one: 'The valve sticks when the pump runs cold.', two: 'The gasket was replaced in April.' }

const CLAUSES: Record<Form, string> = {
  none: '',
  oneline: 'Put each value on the same line as its name. Never break a value onto a second line.',
  quoted: 'If a value is long, put double quotes around it. A quoted value may be broken onto the next lines.',
  indent: 'If a value is long, you may continue it on the next lines, but indent those lines two spaces deeper than the name.',
  block: 'If a value is long, write the name, a colon, then a vertical bar; put each line of the value on its own line, indented two spaces.',
  repeat: 'If a value is long, write the same name once per line, one part of the value on each line.',
  list: 'If a value is long, write the name and a colon, then one line per sentence, each starting with a hyphen.',
}

const EXAMPLES: Record<Form, string> = {
  none: '',
  oneline: `${PH.key}: ${PH.one} ${PH.two}`,
  quoted: `${PH.key}: "${PH.one}\n${PH.two}"`,
  indent: `${PH.key}: ${PH.one}\n  ${PH.two}`,
  block: `${PH.key}: |\n  ${PH.one}\n  ${PH.two}`,
  repeat: `${PH.key}: ${PH.one}\n${PH.key}: ${PH.two}`,
  list: `${PH.key}:\n  - ${PH.one}\n  - ${PH.two}`,
}

function opener(mention: 'named' | 'shape'): string {
  // `named` uses our format name (a token the model has never seen); `shape` only describes the layout.
  return mention === 'named'
    ? 'Write the data between <data> and </data> as an NObj document.'
    : 'Write the data between <data> and </data> as plain text lines: a name, a colon, then the value.'
}

function promptFor(item: string[], form: Form, mention: 'named' | 'shape', example: boolean): string {
  const facts = FIELDS.map((k, i) => `${k} = ${item[i]}`).join('\n')
  const parts = [opener(mention), 'Copy every value word for word. Start your reply with the first name. Write nothing else: no preamble, no code fence, no comment.']
  if (CLAUSES[form]) parts.push(`How to write a long value: ${CLAUSES[form]}`)
  if (example && EXAMPLES[form]) parts.push(`Example (different data, follow the layout only):\n${EXAMPLES[form]}`)
  parts.push('<data>', facts, '</data>')
  return parts.join('\n')
}

async function chat(prompt: string): Promise<{ raw: string; finish: string; pt: number; ct: number }> {
  const r = await fetch(`${BASE}/chat/completions`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      model: MODEL, messages: [{ role: 'user', content: prompt }],
      temperature: 0, top_p: 1, seed: 42, max_tokens: MAXTOK,
      chat_template_kwargs: { enable_thinking: false }, reasoning_effort: 'none',
    }),
  })
  const j: any = await r.json()
  const ch = j?.choices?.[0]
  return { raw: ch?.message?.content ?? '', finish: ch?.finish_reason ?? '?', pt: j?.usage?.prompt_tokens ?? 0, ct: j?.usage?.completion_tokens ?? 0 }
}

const norm = (s: string) => s.replace(/\s+/g, ' ').replace(/^["'`]|["'`]$/g, '').trim()

const LINE = /^\s*(?:[-*]\s+|#+\s+)?(["'`]?)([^\s:：][^:：]{0,63}?)\1\s*[:：]\s*(.*)$/
function lineClean(text: string): Record<string, string> {
  const map: Record<string, string> = {}
  for (const raw of text.split('\n')) {
    const line = raw.replace(/^[{[]\s*/, '').replace(/[,{}[\]]+\s*$/, '')
    const m = LINE.exec(line)
    if (!m) continue
    const key = m[2].trim(); let v = m[3].replace(/[,{}[\]]+$/, '').trim()
    if (/^["'`].*["'`]$/s.test(v)) v = v.slice(1, -1)
    if (key && v) map[key] = v
  }
  return map
}

async function main() {
  const m: any = await import(new URL('../../dist/index.mjs', import.meta.url).href)
  const schema = { type: 'object', properties: Object.fromEntries(FIELDS.map(k => [k, { type: 'string' }])) }
  if (process.env.SHOWPROMPT) {
    for (const mt of ['named', 'shape'] as const) for (const ex of [false, true]) {
      console.log(`\n===== prompt: form=quoted mention=${mt} example=${ex} =====\n${promptFor(ITEMS[0], 'quoted', mt, ex)}`)
    }
  }
  const rows: any[] = []
  for (const form of FORMS) for (const mention of ['named', 'shape'] as const) for (const example of [false, true]) {
    for (let i = 0; i < N; i++) {
      const item = ITEMS[i % ITEMS.length]
      const gold = norm(item[3]); const sentences = gold.split('. ').map(s => norm(s).replace(/\.$/, ''))
      const { raw, finish, pt, ct } = await chat(promptFor(item, form, mention, example))
      const rec: any = { form, mention, example, i, finish, pt, ct, truncated: finish === 'length', raw }
      for (const [rn, get] of [['schema', async () => (await m.NObjParseNext(raw, schema, { profile: 'full' })) ?? {}], ['clean', async () => lineClean(raw)]] as [string, any][]) {
        const p: any = await get()
        const got = String(p.Note ?? '')
        rec[rn] = {
          fid: norm(got) === gold, intact: sentences.every(s => norm(got).includes(s)),
          bound: FIELDS.filter(k => Object.keys(p).some(x => norm(x).toLowerCase() === k.toLowerCase())).length,
          extra: Object.keys(p).length - FIELDS.filter(k => Object.keys(p).some(x => norm(x).toLowerCase() === k.toLowerCase())).length,
          swallow: FIELDS.some(k => typeof p[k] === 'string' && /\n[^\n]{1,40}: /.test(p[k])),
        }
      }
      rows.push(rec)
      process.stderr.write(`${form}/${mention}/${example ? 'ex' : 'cl'}/i${i} fid=${rec.schema.fid}/${rec.clean.fid} bound=${rec.schema.bound}/${rec.clean.bound} tok=${pt}/${ct}\n`)
    }
  }
  writeFileSync(OUT, rows.map(r => JSON.stringify(r)).join('\n') + '\n')
  const by = new Map<string, any[]>()
  for (const r of rows) { const k = `${r.form}|${r.mention}|${example0(r)}`; (by.get(k) ?? by.set(k, []).get(k)!).push(r) }
  function example0(r: any) { return r.example ? 'ex' : 'cl' }
  const pc = (rs: any[], f: string, r: string) => (100 * rs.filter(x => x[r]?.[f]).length / rs.length).toFixed(0).padStart(3)
  const pb = (rs: any[], f: string) => (100 * rs.filter(x => x[f]).length / rs.length).toFixed(0).padStart(3)
  const num = (rs: any[], f: string, r: string) => (rs.reduce((a, x) => a + x[r][f], 0) / rs.length).toFixed(1).padStart(5)
  console.log(`\nmodel=${MODEL}  n=${N}/cell   fid% = parsed Note equals gold, by reader (parser | line-clean)`)
  console.log(`form            mention example  fid|p  fid|c  intact|p intact|c bound|p extra|p sw|p  trunc  tok`)
  for (const [k, rs] of by) {
    const [form, mention, ex] = k.split('|')
    console.log(`${form.padEnd(14)} ${mention.padEnd(7)} ${ex.padEnd(6)} ${pc(rs, 'fid', 'schema')}   ${pc(rs, 'fid', 'clean')}   ${pc(rs, 'intact', 'schema')}     ${pc(rs, 'intact', 'clean')}   ${num(rs, 'bound', 'schema')} ${num(rs, 'extra', 'schema')}  ${pc(rs, 'swallow', 'schema').trim().padStart(4)}  ${pb(rs, 'truncated').trim().padStart(5)} ${Math.round(rs.reduce((a, r) => a + r.pt + r.ct, 0) / rs.length)}`)
  }
}
void main()
