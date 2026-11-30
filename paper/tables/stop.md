## Where a value stops and where it begins: what the reading prompt may put at the edge of a value

_1B, lang=en: same payload, keys, values, order, depth and questions; only the punctuation written into the reading prompt changes_

| what moves in the prompt | acc% | noans% | acc|ans% (answered only) | n | Δ vs bare (pp) | paired McNemar vs bare | mean tokens | Δ tokens |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|
| bare `Key: value` | 92.2 | 0.0 | 92.2 | 360 | — | (reference) | 475.1 | +0.0% |
| value `.` / `。` | 91.4 | 0.0 | 91.4 | 360 | -0.8 | 7/4 n.s. | 476.1 | +0.2% |
| value `;` / `；` | 91.7 | 0.0 | 91.7 | 360 | -0.6 | 3/1 n.s. | 476.1 | +0.2% |
| value `,` / `，` | 91.4 | 0.0 | 91.4 | 360 | -0.8 | 6/3 n.s. | 476.1 | +0.2% |
| value `!` / `！` | 89.2 | 0.0 | 89.2 | 360 | -3.1 | 13/2 p<0.01 | 476.1 | +0.2% |
| value `.` (bytes identical to the `.` row above) | 91.4 | 0.0 | 91.4 | 360 | -0.8 | 7/4 n.s. | 476.1 | +0.2% |
| value then two spaces | 84.7 | 0.0 | 84.7 | 360 | -7.5 | 27/0 p<0.01 | 476.1 | +0.2% |
| no space after separator | 91.7 | 0.0 | 91.7 | 360 | -0.6 | 8/6 n.s. | 459.9 | -3.2% |
| two spaces after separator | 90.0 | 0.6 | 90.5 | 360 | -2.2 | 9/1 p<0.05 | 523.1 | +10.1% |
| no space after `:` (bytes identical to the row above) | 91.4 | 0.0 | 91.4 | 360 | -0.8 | 9/6 n.s. | 459.9 | -3.2% |

_depth profile of the same pass (question-level accuracy by payload depth)_

| what moves in the prompt | d1 | d4 | d7 | d7 − d1 (pp) |
|:---|---:|---:|---:|---:|
| bare `Key: value` | 94.2 | 90.8 | 91.7 | -2.5 |
| value `.` / `。` | 95.0 | 90.0 | 89.2 | -5.8 |
| value `;` / `；` | 94.2 | 89.2 | 91.7 | -2.5 |
| value `,` / `，` | 92.5 | 88.3 | 93.3 | +0.8 |
| value `!` / `！` | 88.3 | 90.0 | 89.2 | +0.8 |
| value `.` (bytes identical to the `.` row above) | 95.0 | 90.0 | 89.2 | -5.8 |
| value then two spaces | 86.7 | 83.3 | 84.2 | -2.5 |
| no space after separator | 93.3 | 93.3 | 88.3 | -5.0 |
| two spaces after separator | 90.8 | 90.8 | 88.3 | -2.5 |
| no space after `:` (bytes identical to the row above) | 93.3 | 92.5 | 88.3 | -5.0 |

_1B, lang=zh: same payload, keys, values, order, depth and questions; only the punctuation written into the reading prompt changes_

| what moves in the prompt | acc% | noans% | acc|ans% (answered only) | n | Δ vs bare (pp) | paired McNemar vs bare | mean tokens | Δ tokens |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|
| bare `Key: value` | 24.2 | 66.7 | 72.5 | 360 | — | (reference) | 556.8 | +0.0% |
| value `.` / `。` | 28.1 | 62.5 | 74.8 | 360 | +3.9 | 0/14 p<0.01 | 557.8 | +0.2% |
| value `;` / `；` | 25.6 | 62.5 | 68.1 | 360 | +1.4 | 6/11 n.s. | 557.8 | +0.2% |
| value `,` / `，` | 36.7 | 50.0 | 73.3 | 360 | +12.5 | 1/46 p<0.01 | 557.8 | +0.2% |
| value `!` / `！` | 26.7 | 66.7 | 80.0 | 360 | +2.5 | 15/24 n.s. | 557.8 | +0.2% |
| value `.` in Chinese (ASCII mark) | 28.3 | 62.5 | 75.6 | 360 | +4.2 | 1/16 p<0.01 | 557.8 | +0.2% |
| value then two spaces | 28.1 | 62.5 | 74.8 | 360 | +3.9 | 1/15 p<0.01 | 557.8 | +0.2% |
| no space after separator | 15.8 | 75.0 | 63.3 | 360 | -8.3 | 32/2 p<0.01 | 513.5 | -7.8% |
| two spaces after separator | 25.0 | 66.7 | 75.0 | 360 | +0.8 | 1/4 n.s. | 604.8 | +8.6% |
| ASCII separator, no space (Chinese) | 16.4 | 75.0 | 65.6 | 360 | -7.8 | 32/4 p<0.01 | 518.5 | -6.9% |

_depth profile of the same pass (question-level accuracy by payload depth)_

| what moves in the prompt | d1 | d4 | d7 | d7 − d1 (pp) |
|:---|---:|---:|---:|---:|
| bare `Key: value` | 27.5 | 28.3 | 16.7 | -10.8 |
| value `.` / `。` | 28.3 | 28.3 | 27.5 | -0.8 |
| value `;` / `；` | 25.0 | 26.7 | 25.0 | +0.0 |
| value `,` / `，` | 56.7 | 28.3 | 25.0 | -31.7 |
| value `!` / `！` | 43.3 | 20.0 | 16.7 | -26.7 |
| value `.` in Chinese (ASCII mark) | 29.2 | 28.3 | 27.5 | -1.7 |
| value then two spaces | 29.2 | 27.5 | 27.5 | -1.7 |
| no space after separator | 17.5 | 14.2 | 15.8 | -1.7 |
| two spaces after separator | 29.2 | 28.3 | 17.5 | -11.7 |
| ASCII separator, no space (Chinese) | 18.3 | 14.2 | 16.7 | -1.7 |

_2B, lang=en: same payload, keys, values, order, depth and questions; only the punctuation written into the reading prompt changes_

| what moves in the prompt | acc% | noans% | acc|ans% (answered only) | n | Δ vs bare (pp) | paired McNemar vs bare | mean tokens | Δ tokens |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|
| bare `Key: value` | 94.7 | 0.0 | 94.7 | 360 | — | (reference) | 519.8 | +0.0% |
| value `.` / `。` | 93.6 | 0.0 | 93.6 | 360 | -1.1 | 6/2 n.s. | 567.8 | +9.2% |
| value `;` / `；` | 93.1 | 0.0 | 93.1 | 360 | -1.7 | 8/2 p<0.10 | 567.8 | +9.2% |
| value `,` / `，` | 92.5 | 0.0 | 92.5 | 360 | -2.2 | 9/1 p<0.05 | 567.8 | +9.2% |
| value `!` / `！` | 92.5 | 0.0 | 92.5 | 360 | -2.2 | 10/2 p<0.05 | 567.8 | +9.2% |
| value `.` (bytes identical to the `.` row above) | 93.6 | 0.0 | 93.6 | 360 | -1.1 | 6/2 n.s. | 567.8 | +9.2% |
| value then two spaces | 94.7 | 0.0 | 94.7 | 360 | +0.0 | 3/3 n.s. | 520.8 | +0.2% |
| no space after separator | 93.3 | 0.0 | 93.3 | 360 | -1.4 | 8/3 n.s. | 502.6 | -3.3% |
| two spaces after separator | 93.3 | 0.0 | 93.3 | 360 | -1.4 | 7/2 p<0.10 | 567.8 | +9.2% |
| no space after `:` (bytes identical to the row above) | 93.3 | 0.0 | 93.3 | 360 | -1.4 | 8/3 n.s. | 502.6 | -3.3% |

_depth profile of the same pass (question-level accuracy by payload depth)_

| what moves in the prompt | d1 | d4 | d7 | d7 − d1 (pp) |
|:---|---:|---:|---:|---:|
| bare `Key: value` | 95.0 | 94.2 | 95.0 | +0.0 |
| value `.` / `。` | 94.2 | 92.5 | 94.2 | +0.0 |
| value `;` / `；` | 92.5 | 92.5 | 94.2 | +1.7 |
| value `,` / `，` | 92.5 | 92.5 | 92.5 | +0.0 |
| value `!` / `！` | 92.5 | 92.5 | 92.5 | +0.0 |
| value `.` (bytes identical to the `.` row above) | 94.2 | 92.5 | 94.2 | +0.0 |
| value then two spaces | 93.3 | 93.3 | 97.5 | +4.2 |
| no space after separator | 91.7 | 92.5 | 95.8 | +4.2 |
| two spaces after separator | 92.5 | 91.7 | 95.8 | +3.3 |
| no space after `:` (bytes identical to the row above) | 91.7 | 92.5 | 95.8 | +4.2 |

_2B, lang=zh: same payload, keys, values, order, depth and questions; only the punctuation written into the reading prompt changes_

| what moves in the prompt | acc% | noans% | acc|ans% (answered only) | n | Δ vs bare (pp) | paired McNemar vs bare | mean tokens | Δ tokens |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|
| bare `Key: value` | 91.1 | 0.0 | 91.1 | 360 | — | (reference) | 606.9 | +0.0% |
| value `.` / `。` | 90.0 | 0.0 | 90.0 | 360 | -1.1 | 5/1 n.s. | 654.9 | +7.9% |
| value `;` / `；` | 91.4 | 0.0 | 91.4 | 360 | +0.3 | 2/3 n.s. | 654.9 | +7.9% |
| value `,` / `，` | 91.7 | 0.0 | 91.7 | 360 | +0.6 | 2/4 n.s. | 654.9 | +7.9% |
| value `!` / `！` | 89.2 | 0.0 | 89.2 | 360 | -1.9 | 11/4 p<0.10 | 654.9 | +7.9% |
| value `.` in Chinese (ASCII mark) | 90.3 | 0.0 | 90.3 | 360 | -0.8 | 4/1 n.s. | 654.9 | +7.9% |
| value then two spaces | 90.8 | 0.0 | 90.8 | 360 | -0.3 | 3/2 n.s. | 607.9 | +0.2% |
| no space after separator | 91.1 | 0.0 | 91.1 | 360 | +0.0 | 2/2 n.s. | 561.9 | -7.4% |
| two spaces after separator | 91.4 | 0.0 | 91.4 | 360 | +0.3 | 2/3 n.s. | 654.9 | +7.9% |
| ASCII separator, no space (Chinese) | 90.6 | 0.0 | 90.6 | 360 | -0.6 | 4/2 n.s. | 558.9 | -7.9% |

_depth profile of the same pass (question-level accuracy by payload depth)_

| what moves in the prompt | d1 | d4 | d7 | d7 − d1 (pp) |
|:---|---:|---:|---:|---:|
| bare `Key: value` | 92.5 | 91.7 | 89.2 | -3.3 |
| value `.` / `。` | 90.0 | 91.7 | 88.3 | -1.7 |
| value `;` / `；` | 91.7 | 92.5 | 90.0 | -1.7 |
| value `,` / `，` | 91.7 | 92.5 | 90.8 | -0.8 |
| value `!` / `！` | 90.0 | 90.8 | 86.7 | -3.3 |
| value `.` in Chinese (ASCII mark) | 90.8 | 91.7 | 88.3 | -2.5 |
| value then two spaces | 90.8 | 91.7 | 90.0 | -0.8 |
| no space after separator | 92.5 | 91.7 | 89.2 | -3.3 |
| two spaces after separator | 91.7 | 92.5 | 90.0 | -1.7 |
| ASCII separator, no space (Chinese) | 91.7 | 91.7 | 88.3 | -3.3 |

_4B, lang=en: same payload, keys, values, order, depth and questions; only the punctuation written into the reading prompt changes_

| what moves in the prompt | acc% | noans% | acc|ans% (answered only) | n | Δ vs bare (pp) | paired McNemar vs bare | mean tokens | Δ tokens |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|
| bare `Key: value` | 100.0 | 0.0 | 100.0 | 360 | — | (reference) | 519.8 | +0.0% |
| value `.` / `。` | 100.0 | 0.0 | 100.0 | 360 | +0.0 | 0/0 no discordant pairs | 567.8 | +9.2% |
| value `;` / `；` | 100.0 | 0.0 | 100.0 | 360 | +0.0 | 0/0 no discordant pairs | 567.8 | +9.2% |
| value `,` / `，` | 100.0 | 0.0 | 100.0 | 360 | +0.0 | 0/0 no discordant pairs | 567.8 | +9.2% |
| value `!` / `！` | 100.0 | 0.0 | 100.0 | 360 | +0.0 | 0/0 no discordant pairs | 567.8 | +9.2% |
| value `.` (bytes identical to the `.` row above) | 100.0 | 0.0 | 100.0 | 360 | +0.0 | 0/0 no discordant pairs | 567.8 | +9.2% |
| value then two spaces | 100.0 | 0.0 | 100.0 | 360 | +0.0 | 0/0 no discordant pairs | 520.8 | +0.2% |
| no space after separator | 100.0 | 0.0 | 100.0 | 360 | +0.0 | 0/0 no discordant pairs | 502.6 | -3.3% |
| two spaces after separator | 100.0 | 0.0 | 100.0 | 360 | +0.0 | 0/0 no discordant pairs | 567.8 | +9.2% |
| no space after `:` (bytes identical to the row above) | 100.0 | 0.0 | 100.0 | 360 | +0.0 | 0/0 no discordant pairs | 502.6 | -3.3% |

_depth profile of the same pass (question-level accuracy by payload depth)_

| what moves in the prompt | d1 | d4 | d7 | d7 − d1 (pp) |
|:---|---:|---:|---:|---:|
| bare `Key: value` | 100.0 | 100.0 | 100.0 | +0.0 |
| value `.` / `。` | 100.0 | 100.0 | 100.0 | +0.0 |
| value `;` / `；` | 100.0 | 100.0 | 100.0 | +0.0 |
| value `,` / `，` | 100.0 | 100.0 | 100.0 | +0.0 |
| value `!` / `！` | 100.0 | 100.0 | 100.0 | +0.0 |
| value `.` (bytes identical to the `.` row above) | 100.0 | 100.0 | 100.0 | +0.0 |
| value then two spaces | 100.0 | 100.0 | 100.0 | +0.0 |
| no space after separator | 100.0 | 100.0 | 100.0 | +0.0 |
| two spaces after separator | 100.0 | 100.0 | 100.0 | +0.0 |
| no space after `:` (bytes identical to the row above) | 100.0 | 100.0 | 100.0 | +0.0 |

_4B, lang=zh: same payload, keys, values, order, depth and questions; only the punctuation written into the reading prompt changes_

| what moves in the prompt | acc% | noans% | acc|ans% (answered only) | n | Δ vs bare (pp) | paired McNemar vs bare | mean tokens | Δ tokens |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|
| bare `Key: value` | 90.8 | 0.0 | 90.8 | 360 | — | (reference) | 606.9 | +0.0% |
| value `.` / `。` | 91.1 | 0.0 | 91.1 | 360 | +0.3 | 0/1 n.s. | 654.9 | +7.9% |
| value `;` / `；` | 90.8 | 0.0 | 90.8 | 360 | +0.0 | 0/0 no discordant pairs | 654.9 | +7.9% |
| value `,` / `，` | 90.6 | 0.0 | 90.6 | 360 | -0.3 | 1/0 n.s. | 654.9 | +7.9% |
| value `!` / `！` | 90.6 | 0.0 | 90.6 | 360 | -0.3 | 7/6 n.s. | 654.9 | +7.9% |
| value `.` in Chinese (ASCII mark) | 91.1 | 0.0 | 91.1 | 360 | +0.3 | 0/1 n.s. | 654.9 | +7.9% |
| value then two spaces | 90.8 | 0.0 | 90.8 | 360 | +0.0 | 0/0 no discordant pairs | 607.9 | +0.2% |
| no space after separator | 90.6 | 0.0 | 90.6 | 360 | -0.3 | 1/0 n.s. | 561.9 | -7.4% |
| two spaces after separator | 90.6 | 0.0 | 90.6 | 360 | -0.3 | 1/0 n.s. | 654.9 | +7.9% |
| ASCII separator, no space (Chinese) | 90.8 | 0.0 | 90.8 | 360 | +0.0 | 0/0 no discordant pairs | 558.9 | -7.9% |

_depth profile of the same pass (question-level accuracy by payload depth)_

| what moves in the prompt | d1 | d4 | d7 | d7 − d1 (pp) |
|:---|---:|---:|---:|---:|
| bare `Key: value` | 91.7 | 91.7 | 89.2 | -2.5 |
| value `.` / `。` | 91.7 | 91.7 | 90.0 | -1.7 |
| value `;` / `；` | 91.7 | 91.7 | 89.2 | -2.5 |
| value `,` / `，` | 91.7 | 90.8 | 89.2 | -2.5 |
| value `!` / `！` | 90.8 | 91.7 | 89.2 | -1.7 |
| value `.` in Chinese (ASCII mark) | 91.7 | 91.7 | 90.0 | -1.7 |
| value then two spaces | 91.7 | 91.7 | 89.2 | -2.5 |
| no space after separator | 91.7 | 90.8 | 89.2 | -2.5 |
| two spaces after separator | 91.7 | 90.8 | 89.2 | -2.5 |
| ASCII separator, no space (Chinese) | 91.7 | 91.7 | 89.2 | -2.5 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: 1B en = `bench/model-read/out/stop-en-1b.jsonl` (sha `aa65157b7cfa`)<br>1B zh = `bench/model-read/out/stop-zh-1b.jsonl` (sha `292a429e44c4`)<br>2B en = `bench/model-read/out/stop-en-2b.jsonl` (sha `253e2fea93c5`)<br>2B zh = `bench/model-read/out/stop-zh-2b.jsonl` (sha `83aca252bd96`)<br>4B en = `bench/model-read/out/stop-en-4b.jsonl` (sha `f0f6f5c7803a`)<br>4B zh = `bench/model-read/out/stop-zh-4b.jsonl` (sha `91a9175c6823`)
Note: arms are defined in `bench/model-read/serialization-arms.mts` and pinned by `serialization-arms.test.mts`: cut the arm’s own mark off the end of every value line and the arm is the reference arm byte for byte, in both languages at depth 1/4/7; container lines always keep the reference bytes, so the treatment is a value edge and not a section marker
Note: the mark and the gap are separate factors, and in Chinese they cross: full-width `：` vs ASCII `:` x a space vs none is a 2x2 (`nobj`, `nobj_ascii`, `nobj_sep_tight`, `nobj_ascii_tight`), which is what lets the paper say whether the register effect is the width of the mark or the gap behind it
Note: scoring cannot manufacture these differences: `bench/lib/answer-score.mts` strips trailing terminator marks from an answer before comparing, because the model mirrors the mark it read (`Q1: 柏林！`); a terminator in the prompt that merely leaked into the answer line is scored identical to the bare arm
Note: the token columns come from the tokenizer of the model that ran the grid (`tokens-stop-*.json`), so a mark that costs accuracy while costing no tokens is visible as exactly that; Table `token-forms` shows what the tokenizer does at each edge
Note: the English block contains two pairs of arms that are BYTE-IDENTICAL by construction (the width contrast is Chinese-only). They differ by at most 0.3 pp: that is the serving stack's own run-to-run jitter, and it is the floor below which this design cannot resolve a punctuation effect - which is why the small English deltas are reported as n.s. rather than ranked
Note: the `!`/`！` row in the 2B Chinese block reads 89.2 against a 91.1 baseline. The same recorded replies scored 69.2 before `bench/lib/answer-score.mts` learned to strip a terminator the model mirrored out of the prompt, because its substring fallback needs an expected value of at least 3 characters and a two-character CJK value never reaches it: a 21.9 pp gap that belonged to the scorer. The raw text is unchanged and `analyze.mts --rescore=1` reproduces this column from it.
Note: the Chinese 1B blocks are dominated by the answer channel, not the comprehension channel: `noans%` (no usable answer - the model restates the questionnaire) moves 66.7 → 50.0 with a trailing `，` and 66.7 → 75.0 when the gap after `：` is removed, while accuracy AMONG ANSWERED questions stays inside 63.3–80.0 (n≈120 per arm, ±8.6). See §5.4 and Table `answer-protocol`
