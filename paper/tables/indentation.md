**How wide the left margin is costs nothing; whether there is one is not free - and the rendering that costs fewer tokens is the one that fails**

_1B, lang=en, same keys, same values, same order, same nesting, same line punctuation_

| margin unit | acc% | noans% | acc\|ans | n | Δ vs 2-space (pp) | paired McNemar vs 2-space | mean tokens | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| flush left (no margin) | 90.0 | 0.0 | 90.0 | 180 | +1.1 | n.s. | 432.5 | -9.0% |
| 1 space per level | 90.0 | 0.0 | 90.0 | 180 | +1.1 | n.s. | 448.5 | -5.7% |
| 2 spaces per level (reference) | 88.9 | 0.0 | 88.9 | 180 | — | (reference) | 475.5 | +0.0% |
| 4 spaces per level | 89.4 | 0.0 | 89.4 | 180 | +0.6 | n.s. | 475.5 | +0.0% |
| one tab per level | 88.3 | 0.0 | 88.3 | 180 | -0.6 | n.s. | 514.5 | +8.2% |
| YAML, 2-space margin | 83.3 | 0.0 | 83.3 | 180 | -5.6 | p<0.05 | 446.5 | -6.1% |
| YAML, 4-space margin | 83.3 | 0.0 | 83.3 | 180 | -5.6 | p<0.05 | 446.5 | -6.1% |

_depth profile of the same pass (question-level accuracy by payload depth)_

| margin unit | d1 | d4 | d7 | d7 − d1 (pp) |
| :--- | ---: | ---: | ---: | ---: |
| flush left (no margin) | 93.3 | 91.7 | 85.0 | -8.3 |
| 1 space per level | 91.7 | 91.7 | 86.7 | -5.0 |
| 2 spaces per level (reference) | 90.0 | 90.0 | 86.7 | -3.3 |
| 4 spaces per level | 93.3 | 90.0 | 85.0 | -8.3 |
| one tab per level | 88.3 | 90.0 | 86.7 | -1.7 |
| YAML, 2-space margin | 85.0 | 83.3 | 81.7 | -3.3 |
| YAML, 4-space margin | 83.3 | 85.0 | 81.7 | -1.7 |

_2B, lang=en, same keys, same values, same order, same nesting, same line punctuation_

| margin unit | acc% | noans% | acc\|ans | n | Δ vs 2-space (pp) | paired McNemar vs 2-space | mean tokens | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| flush left (no margin) | 96.1 | 0.0 | 96.1 | 180 | +1.1 | n.s. | 466.0 | -10.4% |
| 1 space per level | 95.0 | 0.0 | 95.0 | 180 | +0.0 | n.s. | 493.0 | -5.2% |
| 2 spaces per level (reference) | 95.0 | 0.0 | 95.0 | 180 | — | (reference) | 520.0 | +0.0% |
| 4 spaces per level | 96.1 | 0.0 | 96.1 | 180 | +1.1 | n.s. | 520.0 | +0.0% |
| one tab per level | 94.4 | 0.0 | 94.4 | 180 | -0.6 | n.s. | 554.0 | +6.5% |
| YAML, 2-space margin | 96.7 | 0.0 | 96.7 | 180 | +1.7 | n.s. | 480.0 | -7.7% |
| YAML, 4-space margin | 97.8 | 0.0 | 97.8 | 180 | +2.8 | p<0.05 | 480.0 | -7.7% |

_depth profile of the same pass (question-level accuracy by payload depth)_

| margin unit | d1 | d4 | d7 | d7 − d1 (pp) |
| :--- | ---: | ---: | ---: | ---: |
| flush left (no margin) | 98.3 | 95.0 | 95.0 | -3.3 |
| 1 space per level | 95.0 | 95.0 | 95.0 | +0.0 |
| 2 spaces per level (reference) | 95.0 | 95.0 | 95.0 | +0.0 |
| 4 spaces per level | 96.7 | 95.0 | 96.7 | +0.0 |
| one tab per level | 95.0 | 93.3 | 95.0 | +0.0 |
| YAML, 2-space margin | 100.0 | 96.7 | 93.3 | -6.7 |
| YAML, 4-space margin | 100.0 | 96.7 | 96.7 | -3.3 |

_4B, lang=en, same keys, same values, same order, same nesting, same line punctuation_

| margin unit | acc% | noans% | acc\|ans | n | Δ vs 2-space (pp) | paired McNemar vs 2-space | mean tokens | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| flush left (no margin) | 100.0 | 0.0 | 100.0 | 180 | +0.0 | no discordant pairs | 466.0 | -10.4% |
| 1 space per level | 100.0 | 0.0 | 100.0 | 180 | +0.0 | no discordant pairs | 493.0 | -5.2% |
| 2 spaces per level (reference) | 100.0 | 0.0 | 100.0 | 180 | — | (reference) | 520.0 | +0.0% |
| 4 spaces per level | 100.0 | 0.0 | 100.0 | 180 | +0.0 | no discordant pairs | 520.0 | +0.0% |
| one tab per level | 100.0 | 0.0 | 100.0 | 180 | +0.0 | no discordant pairs | 554.0 | +6.5% |
| YAML, 2-space margin | 100.0 | 0.0 | 100.0 | 180 | +0.0 | no discordant pairs | 480.0 | -7.7% |
| YAML, 4-space margin | 100.0 | 0.0 | 100.0 | 180 | +0.0 | no discordant pairs | 480.0 | -7.7% |

_depth profile of the same pass (question-level accuracy by payload depth)_

| margin unit | d1 | d4 | d7 | d7 − d1 (pp) |
| :--- | ---: | ---: | ---: | ---: |
| flush left (no margin) | 100.0 | 100.0 | 100.0 | +0.0 |
| 1 space per level | 100.0 | 100.0 | 100.0 | +0.0 |
| 2 spaces per level (reference) | 100.0 | 100.0 | 100.0 | +0.0 |
| 4 spaces per level | 100.0 | 100.0 | 100.0 | +0.0 |
| one tab per level | 100.0 | 100.0 | 100.0 | +0.0 |
| YAML, 2-space margin | 100.0 | 100.0 | 100.0 | +0.0 |
| YAML, 4-space margin | 100.0 | 100.0 | 100.0 | +0.0 |

_1B, lang=zh, same keys, same values, same order, same nesting, same line punctuation_

| margin unit | acc% | noans% | acc\|ans | n | Δ vs 2-space (pp) | paired McNemar vs 2-space | mean tokens | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| flush left (no margin) | 5.6 | 91.7 | 66.7 | 180 | -10.6 | p<0.01 | 455.3 | -18.2% |
| 1 space per level | 15.6 | 75.0 | 62.2 | 180 | -0.6 | n.s. | 529.3 | -4.9% |
| 2 spaces per level (reference) | 16.1 | 75.0 | 64.4 | 180 | — | (reference) | 556.3 | +0.0% |
| 4 spaces per level | 15.6 | 75.0 | 62.2 | 180 | -0.6 | n.s. | 556.3 | +0.0% |
| one tab per level | 15.6 | 75.0 | 62.2 | 180 | -0.6 | n.s. | 542.3 | -2.5% |
| YAML, 2-space margin | 10.0 | 83.3 | 60.0 | 180 | -6.1 | p<0.01 | 555.3 | -0.2% |
| YAML, 4-space margin | 9.4 | 83.3 | 56.7 | 180 | -6.7 | p<0.01 | 555.3 | -0.2% |

_depth profile of the same pass (question-level accuracy by payload depth)_

| margin unit | d1 | d4 | d7 | d7 − d1 (pp) |
| :--- | ---: | ---: | ---: | ---: |
| flush left (no margin) | 16.7 | 0.0 | 0.0 | -16.7 |
| 1 space per level | 15.0 | 16.7 | 15.0 | +0.0 |
| 2 spaces per level (reference) | 16.7 | 16.7 | 15.0 | -1.7 |
| 4 spaces per level | 15.0 | 16.7 | 15.0 | +0.0 |
| one tab per level | 16.7 | 15.0 | 15.0 | -1.7 |
| YAML, 2-space margin | 15.0 | 0.0 | 15.0 | +0.0 |
| YAML, 4-space margin | 15.0 | 0.0 | 13.3 | -1.7 |

_2B, lang=zh, same keys, same values, same order, same nesting, same line punctuation_

| margin unit | acc% | noans% | acc\|ans | n | Δ vs 2-space (pp) | paired McNemar vs 2-space | mean tokens | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| flush left (no margin) | 88.3 | 0.0 | 88.3 | 180 | -3.9 | p<0.01 | 493.3 | -18.8% |
| 1 space per level | 89.4 | 0.0 | 89.4 | 180 | -2.8 | p<0.10 | 580.3 | -4.4% |
| 2 spaces per level (reference) | 92.2 | 0.0 | 92.2 | 180 | — | (reference) | 607.3 | +0.0% |
| 4 spaces per level | 91.7 | 0.0 | 91.7 | 180 | -0.6 | n.s. | 607.3 | +0.0% |
| one tab per level | 91.1 | 0.0 | 91.1 | 180 | -1.1 | n.s. | 580.3 | -4.4% |
| YAML, 2-space margin | 90.6 | 0.0 | 90.6 | 180 | -1.7 | n.s. | 598.3 | -1.5% |
| YAML, 4-space margin | 90.6 | 0.0 | 90.6 | 180 | -1.7 | n.s. | 598.3 | -1.5% |

_depth profile of the same pass (question-level accuracy by payload depth)_

| margin unit | d1 | d4 | d7 | d7 − d1 (pp) |
| :--- | ---: | ---: | ---: | ---: |
| flush left (no margin) | 90.0 | 90.0 | 85.0 | -5.0 |
| 1 space per level | 90.0 | 90.0 | 88.3 | -1.7 |
| 2 spaces per level (reference) | 93.3 | 93.3 | 90.0 | -3.3 |
| 4 spaces per level | 91.7 | 93.3 | 90.0 | -1.7 |
| one tab per level | 91.7 | 91.7 | 90.0 | -1.7 |
| YAML, 2-space margin | 91.7 | 90.0 | 90.0 | -1.7 |
| YAML, 4-space margin | 91.7 | 90.0 | 90.0 | -1.7 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: 1B en = `bench/model-read/out/indent3-en-1b.jsonl` (sha `411d03584308`)<br>2B en = `bench/model-read/out/indent3-en-2b.jsonl` (sha `3cdb2351383f`)<br>4B en = `bench/model-read/out/indent3-en-4b.jsonl` (sha `c3712593f2de`)<br>1B zh = `bench/model-read/out/indent3-zh-1b.jsonl` (sha `2aae4420bc72`)<br>2B zh = `bench/model-read/out/indent3-zh-2b.jsonl` (sha `7dcb56ca0333`)
Note: the arms differ ONLY in leading whitespace: `bench/model-read/serialization-arms.test.mts` asserts that stripping the margin makes every indent arm byte-identical to the 2-space baseline, and `yaml_ind4` parses to the same document under js-yaml and passes the YAML validity gate, so no number here can be re-described as a content, key or order change
Note: the reference arm (`nobj`, 2 spaces) and both YAML arms were collected in one pass on one server, so each Δ and each McNemar is a within-pass paired contrast on question-level hits
Note: tokens are counted by `POST /tokenize` on the serving process for the same model, because a wider margin is not free in tokens; both columns are reported so a margin effect and a length effect can be told apart
Note: at payload depth 1 the record block is still indented by the unit (the set wrapper), so "flush left" means flush everywhere, not only un-nested
Note: the depth columns are question-level accuracy per depth cell (60 questions per cell in one greedy pass), so a d7 - d1 difference of a few points is inside noise; the column is there to show that the per-level cost does not order itself by margin width, not to rank the arms by slope
Note: the payload shape is the one every other read-side table uses (`--records 3`, 15 facts, 15 questions per payload). A pilot pass at `--records 1` was recorded and is kept (`bench/model-read/out/indent-en-1b.jsonl`): on those shorter payloads the 1B model sits at the ceiling in every margin arm, which is a warning about what "saturated" means rather than a result about indentation
