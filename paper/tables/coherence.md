**Register coherence: the same block written with the other script’s punctuation**

_1B, content in en: the block's marks come from one script or the other; keys, values, order, depth and questions are identical_

| mark between label and value | what closes the value | do the marks match the content? | acc% | noans% | acc\|ans% | Δ vs baseline (pp) | paired McNemar vs baseline | Δ tokens | pass |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| the content's own mark | nothing | — | 92.2 | 0.0 | 92.2 | — | (baseline) | 0.0% | A |
| ASCII `:` | nothing | ASCII mark, CJK content | 92.2 | 0.0 | 92.2 | +0.0 | 0/0 no discordant pairs | 0.0% | A |
| full-width `：` | nothing | CJK mark, Latin content | 91.9 | 0.0 | 91.9 | -0.3 | 3/2 n.s. | 0.0% | A |
| one character: the wrapper line | nothing | only the line naming the record | 92.8 | 0.0 | 92.8 | +0.6 | 1/3 n.s. | 0.0% | B |
| the content's own mark | ASCII `.` | ASCII mark, CJK content | 91.4 | 0.0 | 91.4 | -0.8 | 7/4 n.s. | +0.2% | A |
| the content's own mark | the content's own stop | — | 91.4 | 0.0 | 91.4 | -0.8 | 7/4 n.s. | +0.2% | A |
| the content's own mark | full-width `。` | CJK mark, Latin content | 90.6 | 0.0 | 90.6 | -1.7 | 13/7 n.s. | +0.2% | A |
| ASCII `:` | ASCII `.` | whole block ASCII | 91.4 | 0.0 | 91.4 | -0.8 | 7/4 n.s. | +0.2% | A |
| full-width `：` | full-width `。` | whole block CJK marks | 87.8 | 0.0 | 87.8 | -4.4 | 20/4 p<0.01 | +0.2% | A |
| the other script’s mark | the other script’s stop | crossed both ways | 88.9 | 0.0 | 88.9 | -3.3 | 16/4 p<0.01 | +0.2% | B |

_1B, content in zh: the block's marks come from one script or the other; keys, values, order, depth and questions are identical_

| mark between label and value | what closes the value | do the marks match the content? | acc% | noans% | acc\|ans% | Δ vs baseline (pp) | paired McNemar vs baseline | Δ tokens | pass |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| the content's own mark | nothing | — | 24.2 | 66.7 | 72.5 | — | (baseline) | 0.0% | A |
| ASCII `:` | nothing | ASCII mark, CJK content | 20.6 | 70.8 | 70.5 | -3.6 | 15/2 p<0.01 | +1.1% | A |
| full-width `：` | nothing | CJK mark, Latin content | 17.2 | 75.0 | 68.9 | -6.9 | 26/1 p<0.01 | 0.0% | A |
| one character: the wrapper line | nothing | only the line naming the record | 17.2 | 75.0 | 68.9 | -7.2 | 26/0 p<0.01 | 0.0% | B |
| the content's own mark | ASCII `.` | ASCII mark, CJK content | 28.3 | 62.5 | 75.6 | +4.2 | 0/15 p<0.01 | +0.2% | A |
| the content's own mark | the content's own stop | — | 28.1 | 62.5 | 74.8 | +3.9 | 1/15 p<0.01 | +0.2% | A |
| the content's own mark | full-width `。` | CJK mark, Latin content | 24.7 | 66.7 | 74.2 | +0.6 | 0/2 n.s. | +0.2% | A |
| ASCII `:` | ASCII `.` | whole block ASCII | 24.7 | 66.7 | 74.2 | +0.6 | 2/4 n.s. | +1.3% | A |
| full-width `：` | full-width `。` | whole block CJK marks | 24.7 | 66.7 | 74.2 | +0.6 | 0/2 n.s. | +0.2% | A |
| the other script’s mark | the other script’s stop | crossed both ways | 28.1 | 62.5 | 74.8 | +3.6 | 2/15 p<0.01 | +1.3% | B |

_2B, content in en: the block's marks come from one script or the other; keys, values, order, depth and questions are identical_

| mark between label and value | what closes the value | do the marks match the content? | acc% | noans% | acc\|ans% | Δ vs baseline (pp) | paired McNemar vs baseline | Δ tokens | pass |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| the content's own mark | nothing | — | 94.7 | 0.0 | 94.7 | — | (baseline) | 0.0% | A |
| ASCII `:` | nothing | ASCII mark, CJK content | 94.7 | 0.0 | 94.7 | +0.0 | 0/0 no discordant pairs | 0.0% | A |
| full-width `：` | nothing | CJK mark, Latin content | 97.8 | 0.0 | 97.8 | +3.1 | 1/12 p<0.01 | 0.0% | A |
| one character: the wrapper line | nothing | only the line naming the record | 95.3 | 0.0 | 95.3 | +0.6 | 2/4 n.s. | 0.0% | B |
| the content's own mark | ASCII `.` | ASCII mark, CJK content | 93.6 | 0.0 | 93.6 | -1.1 | 6/2 n.s. | +9.2% | A |
| the content's own mark | the content's own stop | — | 93.6 | 0.0 | 93.6 | -1.1 | 6/2 n.s. | +9.2% | A |
| the content's own mark | full-width `。` | CJK mark, Latin content | 95.0 | 0.0 | 95.0 | +0.3 | 2/3 n.s. | +9.2% | A |
| ASCII `:` | ASCII `.` | whole block ASCII | 93.6 | 0.0 | 93.6 | -1.1 | 6/2 n.s. | +9.2% | A |
| full-width `：` | full-width `。` | whole block CJK marks | 96.9 | 0.0 | 96.9 | +2.2 | 1/9 p<0.05 | +9.2% | A |
| the other script’s mark | the other script’s stop | crossed both ways | 96.1 | 0.0 | 96.1 | +1.4 | 0/5 p<0.05 | +9.2% | B |

_2B, content in zh: the block's marks come from one script or the other; keys, values, order, depth and questions are identical_

| mark between label and value | what closes the value | do the marks match the content? | acc% | noans% | acc\|ans% | Δ vs baseline (pp) | paired McNemar vs baseline | Δ tokens | pass |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| the content's own mark | nothing | — | 91.1 | 0.0 | 91.1 | — | (baseline) | 0.0% | A |
| ASCII `:` | nothing | ASCII mark, CJK content | 90.8 | 0.0 | 90.8 | -0.3 | 3/2 n.s. | 0.0% | A |
| full-width `：` | nothing | CJK mark, Latin content | 92.2 | 0.0 | 92.2 | +1.1 | 0/4 p<0.05 | 0.0% | A |
| one character: the wrapper line | nothing | only the line naming the record | 92.2 | 0.0 | 92.2 | +1.1 | 0/4 p<0.05 | 0.0% | B |
| the content's own mark | ASCII `.` | ASCII mark, CJK content | 90.3 | 0.0 | 90.3 | -0.8 | 4/1 n.s. | +7.9% | A |
| the content's own mark | the content's own stop | — | 90.0 | 0.0 | 90.0 | -1.1 | 5/1 n.s. | +7.9% | A |
| the content's own mark | full-width `。` | CJK mark, Latin content | 90.8 | 0.0 | 90.8 | -0.3 | 5/4 n.s. | +7.9% | A |
| ASCII `:` | ASCII `.` | whole block ASCII | 89.4 | 0.0 | 89.4 | -1.7 | 8/2 p<0.10 | +7.9% | A |
| full-width `：` | full-width `。` | whole block CJK marks | 90.8 | 0.0 | 90.8 | -0.3 | 5/4 n.s. | +7.9% | A |
| the other script’s mark | the other script’s stop | crossed both ways | 90.3 | 0.0 | 90.3 | -0.8 | 6/3 n.s. | +7.9% | B |

_4B, content in en: the block's marks come from one script or the other; keys, values, order, depth and questions are identical_

| mark between label and value | what closes the value | do the marks match the content? | acc% | noans% | acc\|ans% | Δ vs baseline (pp) | paired McNemar vs baseline | Δ tokens | pass |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| the content's own mark | nothing | — | 100.0 | 0.0 | 100.0 | — | (baseline) | 0.0% | A |
| ASCII `:` | nothing | ASCII mark, CJK content | 100.0 | 0.0 | 100.0 | +0.0 | 0/0 no discordant pairs | 0.0% | A |
| full-width `：` | nothing | CJK mark, Latin content | 100.0 | 0.0 | 100.0 | +0.0 | 0/0 no discordant pairs | 0.0% | A |
| one character: the wrapper line | nothing | only the line naming the record | 100.0 | 0.0 | 100.0 | +0.0 | 0/0 no discordant pairs | 0.0% | B |
| the content's own mark | ASCII `.` | ASCII mark, CJK content | 100.0 | 0.0 | 100.0 | +0.0 | 0/0 no discordant pairs | +9.2% | A |
| the content's own mark | the content's own stop | — | 100.0 | 0.0 | 100.0 | +0.0 | 0/0 no discordant pairs | +9.2% | A |
| the content's own mark | full-width `。` | CJK mark, Latin content | 100.0 | 0.0 | 100.0 | +0.0 | 0/0 no discordant pairs | +9.2% | A |
| ASCII `:` | ASCII `.` | whole block ASCII | 100.0 | 0.0 | 100.0 | +0.0 | 0/0 no discordant pairs | +9.2% | A |
| full-width `：` | full-width `。` | whole block CJK marks | 100.0 | 0.0 | 100.0 | +0.0 | 0/0 no discordant pairs | +9.2% | A |
| the other script’s mark | the other script’s stop | crossed both ways | 100.0 | 0.0 | 100.0 | +0.0 | 0/0 no discordant pairs | +9.2% | B |

_4B, content in zh: the block's marks come from one script or the other; keys, values, order, depth and questions are identical_

| mark between label and value | what closes the value | do the marks match the content? | acc% | noans% | acc\|ans% | Δ vs baseline (pp) | paired McNemar vs baseline | Δ tokens | pass |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| the content's own mark | nothing | — | 90.8 | 0.0 | 90.8 | — | (baseline) | 0.0% | A |
| ASCII `:` | nothing | ASCII mark, CJK content | 90.8 | 0.0 | 90.8 | +0.0 | 0/0 no discordant pairs | 0.0% | A |
| full-width `：` | nothing | CJK mark, Latin content | 90.8 | 0.0 | 90.8 | +0.0 | 0/0 no discordant pairs | 0.0% | A |
| one character: the wrapper line | nothing | only the line naming the record | 90.8 | 0.0 | 90.8 | +0.0 | 0/0 no discordant pairs | 0.0% | B |
| the content's own mark | ASCII `.` | ASCII mark, CJK content | 91.1 | 0.0 | 91.1 | +0.3 | 0/1 n.s. | +7.9% | A |
| the content's own mark | the content's own stop | — | 91.1 | 0.0 | 91.1 | +0.3 | 0/1 n.s. | +7.9% | A |
| the content's own mark | full-width `。` | CJK mark, Latin content | 91.1 | 0.0 | 91.1 | +0.3 | 0/1 n.s. | +7.9% | A |
| ASCII `:` | ASCII `.` | whole block ASCII | 91.1 | 0.0 | 91.1 | +0.3 | 0/1 n.s. | +7.9% | A |
| full-width `：` | full-width `。` | whole block CJK marks | 91.1 | 0.0 | 91.1 | +0.3 | 0/1 n.s. | +7.9% | A |
| the other script’s mark | the other script’s stop | crossed both ways | 91.4 | 0.0 | 91.4 | +0.6 | 0/2 n.s. | +7.9% | B |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: 1B en pass B = `bench/model-read/out/coher3-en-1b.jsonl` (sha `07dd4686c111`)<br>1B en pass A = `bench/model-read/out/coher-en-1b.jsonl` (sha `ab5809741127`)<br>1B zh pass B = `bench/model-read/out/coher3-zh-1b.jsonl` (sha `6d1fff5ee800`)<br>1B zh pass A = `bench/model-read/out/coher-zh-1b.jsonl` (sha `9d412d716075`)<br>2B en pass B = `bench/model-read/out/coher3-en-2b.jsonl` (sha `316975b299e6`)<br>2B en pass A = `bench/model-read/out/coher-en-2b.jsonl` (sha `80c7779a9df9`)<br>2B zh pass B = `bench/model-read/out/coher3-zh-2b.jsonl` (sha `3e9cdc071e08`)<br>2B zh pass A = `bench/model-read/out/coher-zh-2b.jsonl` (sha `9d905110ee1e`)<br>4B en pass B = `bench/model-read/out/coher3-en-4b.jsonl` (sha `84f0db104db2`)<br>4B en pass A = `bench/model-read/out/coher-en-4b.jsonl` (sha `90483d3d536a`)<br>4B zh pass B = `bench/model-read/out/coher3-zh-4b.jsonl` (sha `ee3d30b85266`)<br>4B zh pass A = `bench/model-read/out/coher-zh-4b.jsonl` (sha `7916e93ce872`)
Note: the arms are a crossed 2x2, not ad-hoc punctuations: which glyph separates label from value (full-width `：` or ASCII `:`) x what closes the value (nothing, the content’s own stop, the other script’s stop). Each arm is the baseline with its own separator and mark rewritten and nothing else, pinned by `serialization-arms.test.mts`; `nobj_wrap_fw` changes ONE character per record, the mark on the line that names it, and nothing inside the record
Note: the ASCII mark is not universally safe and the CJK mark is not Chinese-only: the cell that had never been run before is a full-width `：` inside English content, and it is here
Note: some cells are BYTE-IDENTICAL in one language by construction (an ASCII colon in English text is what the baseline already writes). Within a pass they differ by at most 0.0 pp
Note: five arms (the baseline, the ASCII separator, the two coherent blocks and the content’s own stop) were collected TWICE, in separate passes over the same questions and the same model: the same bytes moved by at most 0.3 pp between passes. That is the resolution floor for a punctuation claim in this table, and it is why the English deltas around 0.5 pp are reported as n.s.
Note: the range across the arms of one block (best cell minus worst cell): en 1B 5.0 pp, zh 1B 11.1 pp, en 2B 4.2 pp, zh 2B 2.8 pp, en 4B 0.0 pp, zh 4B 0.6 pp. The grid is an instrument for reading which conventions a tier still depends on, and the instrument dims with scale: the largest range is 11.1 pp at 1B, 4.2 pp at 2B, 0.6 pp at 4B (the 4B English block is a ceiling, and a ceiling has no range)
Note: the cost of a mark is a property of the vocabulary, not of the mark: on the 1B tokenizer a trailing stop fuses with the newline and the whole prompt costs +0.2% tokens, while on the 2B tokenizer the same arm costs +9.2% (519.8 → 567.8 tokens). Table `token-forms` shows the fused token. A 2B accuracy delta next to a +9.2% token column is therefore not a punctuation effect on an otherwise identical prompt
