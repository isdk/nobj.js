# Paper tables (generated)

Every table below is produced by `npx tsx paper/gen-tables.mts`. `paper/paper.md` includes them
between markers; `paper/paper.test.ts` fails if a table drifted from its sources or if the
manuscript contains a number that only appears in hand-written prose.

- generated from nobj HEAD `df4efc6` (clean)
- source fingerprint `23c5a3bec747` · scorer fingerprint `b0f7d960b07c`
- criteria `6702d1a` generator fingerprint `16dd270cdbfc` · corpus `df975949bb92`

| table | paper id | source of numbers |
|:---|---:|---:|
| `keyname-1b.md` | T1 | `bench/model-read/out/keys6-en-vk.jsonl`<br>`bench/model-read/out/rare-en-vk.jsonl` |
| `keyname-2b.md` | T2 | `bench/model-read/out/keys7-2b-en.jsonl` |
| `wording.md` | T3 | `bench/model-read/out/keys6-en-vk.jsonl`<br>`bench/model-read/out/keys3-en-vk-instr.jsonl`<br>`bench/model-read/out/keys3-en-vk-fieldref.jsonl` |
| `formats-by-scale.md` | T4 | `bench/model-read/out/fixed-en-cpu.jsonl`<br>`bench/model-read/out/scale-2b-en.jsonl`<br>`bench/model-read/out/scale-4b-en.jsonl` |
| `decode-blocks.md` | T5 | `bench/model-read/out/fixed-en-cpu.jsonl`<br>`bench/model-read/out/scale-2b-en.jsonl`<br>`bench/model-read/out/scale-4b-en.jsonl` |
| `answer-protocol.md` | T6 | `bench/model-read/out/keys6-zh-1b.jsonl`<br>`bench/model-read/out/keys3-zh-2b.jsonl` |
| `ladder.md` | T7 | `bench/model-write/out/writer-1b.jsonl` |
| `reader-bracket.md` | T8 | `bench/model-write/out/writer-1b.jsonl` |
| `reader-ceiling.md` | T9 | `bench/model-read/out/keys6-en-vk.jsonl`<br>`bench/model-read/out/keys3-en-vk-instr.jsonl`<br>`bench/model-read/out/keys3-en-vk-fieldref.jsonl`<br>`bench/model-read/out/rare-en-vk.jsonl`<br>`bench/model-read/out/fixed-zh-cpu.jsonl` |
| `criteria.md` | T10 | `conformance/REPORT.json` |
| `controls.md` | T11 | `bench/model-read/out/1b-cs-leak.jsonl`<br>`bench/model-read/out/leak-2b.jsonl` |
| `representation-cost.md` | T12 | `bench/model-read/out/tokens-keyarms-en.json`<br>`bench/model-read/out/tokens-formats-en.json`<br>`bench/model-read/out/tokens-keyarms-zh.json` |
| `runs.md` | T13 | generated artifacts |
