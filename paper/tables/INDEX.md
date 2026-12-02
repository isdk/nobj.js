# Paper tables (generated)

Every table below is produced by `npx tsx paper/gen-tables.mts`. `paper/paper.md` includes them
between markers; `paper/paper.test.ts` fails if a table drifted from its sources or if the
manuscript contains a number that only appears in hand-written prose.

- generated from nobj HEAD `718e2d3` (clean)
- source fingerprint `a6ba5839e60e` · scorer fingerprint `db5dca81ad78`
- criteria `648936f` generator fingerprint `706880c1226b` · corpus `3f9da5ce5c65`

| table | paper id | source of numbers |
| :--- | ---: | ---: |
| `keyname-1b.md` | T1 | `bench/model-read/out/keys6-en-vk.jsonl`<br>`bench/model-read/out/rare-en-vk.jsonl` |
| `keyname-1b-cpu.md` | T2 | `bench/model-read/out/keys1b-en-cpu.jsonl`<br>`bench/model-read/out/keys1b-en-cpu-rare.jsonl` |
| `keyname-2b.md` | T3 | `bench/model-read/out/keys7-2b-en.jsonl` |
| `keyname-08b.md` | T4 | `bench/model-read/out/keys6-en-vk-08b.jsonl` |
| `wording.md` | T5 | `bench/model-read/out/keys6-en-vk.jsonl`<br>`bench/model-read/out/keys3-en-vk-instr.jsonl`<br>`bench/model-read/out/keys3-en-vk-fieldref.jsonl` |
| `formats-by-scale.md` | T6 | `bench/model-read/out/scale-08b-en.jsonl`<br>`bench/model-read/out/fixed-en-cpu.jsonl`<br>`bench/model-read/out/scale-2b-en.jsonl`<br>`bench/model-read/out/scale-4b-en.jsonl` |
| `decode-blocks.md` | T7 | `bench/model-read/out/fixed-en-cpu.jsonl`<br>`bench/model-read/out/scale-2b-en.jsonl`<br>`bench/model-read/out/scale-4b-en.jsonl` |
| `answer-protocol.md` | T8 | `bench/model-read/out/keys6-zh-1b.jsonl`<br>`bench/model-read/out/keys3-zh-2b.jsonl` |
| `ladder.md` | T9 | `bench/tolerance/out/ladder-writer-1b.json`<br>`bench/model-write/out/writer-1b.jsonl` |
| `ladder-2b.md` | T10 | `bench/tolerance/out/ladder-writer-2b.json`<br>`bench/model-write/out/writer-2b.jsonl` |
| `reader-bracket.md` | T11 | `bench/model-write/out/writer-1b.jsonl` |
| `reader-ceiling.md` | T12 | `bench/model-read/out/keys6-en-vk.jsonl`<br>`bench/model-read/out/keys3-en-vk-instr.jsonl`<br>`bench/model-read/out/keys3-en-vk-fieldref.jsonl`<br>`bench/model-read/out/rare-en-vk.jsonl`<br>`bench/model-read/out/fixed-zh-cpu.jsonl` |
| `constrained.md` | T13 | `bench/model-write/out/cd-line-display-1b.jsonl`<br>`bench/model-write/out/cd-line-abbrev-1b.jsonl`<br>`bench/model-write/out/cd-line-opaque-1b.jsonl`<br>`bench/model-write/out/cd-json-display-1b.jsonl`<br>`bench/model-write/out/cd-json-object-1b.jsonl`<br>`bench/model-write/out/cd-line-display-2b.jsonl`<br>`bench/model-write/out/cd-line-abbrev-2b.jsonl`<br>`bench/model-write/out/cd-line-opaque-2b.jsonl`<br>`bench/model-write/out/cd-json-display-2b.jsonl`<br>`bench/model-write/out/cd-json-object-2b.jsonl` |
| `indentation.md` | T14 | `bench/model-read/out/indent3-en-1b.jsonl`<br>`bench/model-read/out/indent3-en-2b.jsonl`<br>`bench/model-read/out/indent3-en-4b.jsonl`<br>`bench/model-read/out/indent3-zh-1b.jsonl`<br>`bench/model-read/out/indent3-zh-2b.jsonl` |
| `indent-fidelity.md` | T15 | `bench/model-read/out/ragged-en-1b.jsonl`<br>`bench/model-read/out/ragged-zh-1b.jsonl`<br>`bench/model-read/out/ragged-en-2b.jsonl`<br>`bench/model-read/out/ragged-zh-2b.jsonl`<br>`bench/model-write/out/indentcopy-1b.jsonl`<br>`bench/model-write/out/indentcopy-2b.jsonl`<br>`conformance/REPORT.json` |
| `register.md` | T16 | `bench/model-read/out/register-en-1b.jsonl`<br>`bench/model-read/out/register-en-2b.jsonl`<br>`bench/model-read/out/register-zh-1b.jsonl`<br>`bench/model-read/out/register-zh-2b.jsonl`<br>`bench/model-read/out/register-en-4b.jsonl`<br>`bench/model-read/out/register-zh-4b.jsonl` |
| `punctuation.md` | T17 | `bench/model-read/out/stop-en-1b.jsonl`<br>`bench/model-read/out/stop-zh-1b.jsonl`<br>`bench/model-read/out/stop-en-2b.jsonl`<br>`bench/model-read/out/stop-zh-2b.jsonl`<br>`bench/model-read/out/stop-en-4b.jsonl`<br>`bench/model-read/out/stop-zh-4b.jsonl`<br>`bench/model-read/out/coher3-en-1b.jsonl`<br>`bench/model-read/out/coher3-zh-1b.jsonl`<br>`bench/model-read/out/coher3-en-2b.jsonl`<br>`bench/model-read/out/coher3-zh-2b.jsonl`<br>`bench/model-read/out/coher3-en-4b.jsonl`<br>`bench/model-read/out/coher3-zh-4b.jsonl` |
| `stop.md` | T18 | `bench/model-read/out/stop-en-1b.jsonl`<br>`bench/model-read/out/stop-zh-1b.jsonl`<br>`bench/model-read/out/stop-en-2b.jsonl`<br>`bench/model-read/out/stop-zh-2b.jsonl`<br>`bench/model-read/out/stop-en-4b.jsonl`<br>`bench/model-read/out/stop-zh-4b.jsonl` |
| `token-forms.md` | T19 | `bench/model-read/out/tokenforms-stop-1b.json`<br>`bench/model-read/out/tokenforms-stop-2b.json`<br>`bench/model-read/out/tokenforms-stop-4b.json` |
| `coherence.md` | T20 | `bench/model-read/out/coher3-en-1b.jsonl`<br>`bench/model-read/out/coher-en-1b.jsonl`<br>`bench/model-read/out/coher3-zh-1b.jsonl`<br>`bench/model-read/out/coher-zh-1b.jsonl`<br>`bench/model-read/out/coher3-en-2b.jsonl`<br>`bench/model-read/out/coher-en-2b.jsonl`<br>`bench/model-read/out/coher3-zh-2b.jsonl`<br>`bench/model-read/out/coher-zh-2b.jsonl`<br>`bench/model-read/out/coher3-en-4b.jsonl`<br>`bench/model-read/out/coher-en-4b.jsonl`<br>`bench/model-read/out/coher3-zh-4b.jsonl`<br>`bench/model-read/out/coher-zh-4b.jsonl` |
| `quoting.md` | T21 | `bench/model-write/out/quote-1b-v7.jsonl`<br>`bench/model-write/out/quote-v8-1b.jsonl`<br>`bench/model-write/out/quote-v7r-1b.jsonl`<br>`bench/model-write/out/quote-2b-v7.jsonl`<br>`bench/model-write/out/quote-v8-2b.jsonl`<br>`bench/model-write/out/quote-v7r-2b.jsonl` |
| `criteria.md` | T22 | `conformance/REPORT.json` |
| `controls.md` | T23 | `bench/model-read/out/1b-cs-leak.jsonl`<br>`bench/model-read/out/leak-2b.jsonl`<br>`bench/model-read/out/leak-08b.jsonl` |
| `representation-cost.md` | T24 | `bench/model-read/out/tokens-keyarms-en.json`<br>`bench/model-read/out/tokens-formats-en.json`<br>`bench/model-read/out/tokens-keyarms-zh.json` |
| `runs.md` | T25 | generated artifacts |
