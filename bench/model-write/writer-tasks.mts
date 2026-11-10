// SPDX-License-Identifier: Apache-2.0
// Writer-side task builder: the model must TRANSCRIBE a record into some layout.
// The read-side bench (../model-read) asked questions about a record; that side showed the
// tolerant reader recovers only 0-3 pp (RESULTS.md "reader upper bound"), so the reader claim has
// to be tested where model output is actually messy: the write side.
//
// Design invariants:
//  - values are prior-violating (France -> capital Berlin), so the model cannot answer from memory;
//    it has to copy. Gold values are therefore known exactly and scoring needs no judge.
//  - the INPUT text is identical across writer arms; only the instruction varies.
//  - `hazard` corpus overwrites a few values with scalars that strict/YAML-style readers silently
//    misread (0644, null, yes, no, 119). Gold is the literal text, so a silent coercion is scored
//    as corruption, not as a parse failure. That is the difference between "parses more" and
//    "parses right".

import { buildCS } from '../model-read/corpus-commonsense-records.mts'
import { render } from '../model-read/serialization-arms.mts'
import type { Leaf } from '../model-read/corpus-synthetic.mts'

export type WriterArm = 'json' | 'yaml' | 'nobj' | 'freeform'
export const WRITER_ARMS: WriterArm[] = ['json', 'yaml', 'nobj', 'freeform']

const INSTRUCTION: Record<WriterArm, { label: string; body: string }> = {
  json: {
    label: 'JSON object',
    body: 'Rewrite the record as ONE JSON object: every field becomes "key": "value".',
  },
  yaml: {
    label: 'YAML mapping',
    body: 'Rewrite the record as a YAML mapping: one `key: value` line per field, no indentation needed.',
  },
  nobj: {
    label: 'NObj lines',
    body: 'Rewrite the record as NObj lines: one `Key: value` line per field.',
  },
  freeform: {
    label: 'freeform',
    body: 'Rewrite the record in whatever layout you find easiest to write. Any style is fine.',
  },
}

const TAIL = 'Copy every field. Copy each value character for character, do not reformat it, do not explain, output only the record.'

/** Values a YAML/JSON reader tends to coerce or reject. Gold stays the literal text. */
export const HAZARD_VALUES: Record<string, string> = {
  currency: '0644',       // YAML 1.1 reads this as octal 420
  animal: 'null',         // becomes null
  flag_colors: 'no',      // becomes false
  calling_code: '119',    // numeric-looking code
  continent: 'yes',       // becomes true
  river: 'N/A',           // plain string in some readers
}

export interface Task {
  id: string
  entity: string
  input: string
  instruction: string
  gold: Record<string, string>
  corpus: 'plain' | 'hazard'
}

/** One record per task: keeps the model output short enough for a 1B canary. */
export function buildTasks(n: number, corpus: 'plain' | 'hazard' = 'plain'): Task[] {
  const out: Task[] = []
  for (let i = 0; i < n; i++) {
    const rs = buildCS(i + 1, 1, 0, 'en')[0]
    const leaves: Leaf[] = rs.records[0].map(l => ({
      ...l,
      value: corpus === 'hazard' && HAZARD_VALUES[l.fact.key] ? HAZARD_VALUES[l.fact.key] : l.value,
    }))
    const body = render({ index: 0, depth: 1, containers: [], leaves }, 'nobj', 'en')
    const entity = rs.entity.en
    // Field identity = the LABEL THE MODEL WAS SHOWN, not our internal snake key. The input prints
    // `Official language:`; scoring against `official_language` would count a faithful copy as a
    // rename. (Model-side renames are still measured, they are a genuine field-loss channel.)
    const gold: Record<string, string> = {}
    for (const l of leaves) gold[`${l.fact.display.charAt(0).toUpperCase()}${l.fact.display.slice(1)}`] = String(l.value)
    out.push({
      id: `t${i}-${corpus}`,
      entity,
      input: `Record about ${entity}:\n${body}`,
      instruction: '',
      gold,
      corpus,
    })
  }
  return out
}

export function promptFor(t: Task, arm: WriterArm): string {
  const ins = INSTRUCTION[arm]
  return `You are given a record. ${ins.body}\n${TAIL}\n\n${t.input}\n\nRecord (${ins.label}):`
}

export const ARM_LABEL: Record<WriterArm, string> = Object.fromEntries(
  Object.entries(INSTRUCTION).map(([k, v]) => [k, v.label]),
) as Record<WriterArm, string>
