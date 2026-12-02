**A margin the siblings disagree about: the model reads it, the model copies it, and the reader loses the field**

**reads it: 1B, lang=en, questions answered correctly (%)**

| margin agreement | acc% | noans% | n | Δ vs 2-space (pp) | paired McNemar vs 2-space | mean tokens | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 spaces at every level (reference) | 88.9 | 0.0 | 180 | - | (reference) | 475.5 | +0.0% |
| one tab at every level (uniform) | 88.9 | 0.0 | 180 | +0.0 | n.s. | 514.5 | +8.2% |
| a child one space deeper than its siblings | 88.9 | 0.0 | 180 | +0.0 | n.s. | 475.5 | +0.0% |
| a child shallower than its parent | 88.9 | 0.0 | 180 | +0.0 | n.s. | 475.5 | +0.0% |
| siblings alternate two spaces and a tab | 88.9 | 0.0 | 180 | +0.0 | n.s. | 502.5 | +5.7% |

**reads it: 1B, lang=zh, questions answered correctly (%)**

| margin agreement | acc% | noans% | n | Δ vs 2-space (pp) | paired McNemar vs 2-space | mean tokens | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 spaces at every level (reference) | 16.1 | 75.0 | 180 | - | (reference) | 556.3 | +0.0% |
| one tab at every level (uniform) | 15.6 | 75.0 | 180 | -0.6 | n.s. | 542.3 | -2.5% |
| a child one space deeper than its siblings | 16.1 | 75.0 | 180 | +0.0 | n.s. | 556.3 | +0.0% |
| a child shallower than its parent | 21.1 | 66.7 | 180 | +5.0 | p<0.05 | 556.3 | +0.0% |
| siblings alternate two spaces and a tab | 17.2 | 75.0 | 180 | +1.1 | n.s. | 559.3 | +0.5% |

**reads it: 2B, lang=en, questions answered correctly (%)**

| margin agreement | acc% | noans% | n | Δ vs 2-space (pp) | paired McNemar vs 2-space | mean tokens | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 spaces at every level (reference) | 95.0 | 0.0 | 180 | - | (reference) | 520.0 | +0.0% |
| one tab at every level (uniform) | 94.4 | 0.0 | 180 | -0.6 | n.s. | 554.0 | +6.5% |
| a child one space deeper than its siblings | 95.0 | 0.0 | 180 | +0.0 | n.s. | 520.0 | +0.0% |
| a child shallower than its parent | 95.6 | 0.0 | 180 | +0.6 | n.s. | 520.0 | +0.0% |
| siblings alternate two spaces and a tab | 94.4 | 0.0 | 180 | -0.6 | n.s. | 547.0 | +5.2% |

**reads it: 2B, lang=zh, questions answered correctly (%)**

| margin agreement | acc% | noans% | n | Δ vs 2-space (pp) | paired McNemar vs 2-space | mean tokens | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 spaces at every level (reference) | 92.2 | 0.0 | 180 | - | (reference) | 607.3 | +0.0% |
| one tab at every level (uniform) | 91.1 | 0.0 | 180 | -1.1 | n.s. | 580.3 | -4.4% |
| a child one space deeper than its siblings | 90.0 | 0.0 | 180 | -2.2 | p<0.05 | 607.3 | +0.0% |
| a child shallower than its parent | 91.1 | 0.0 | 180 | -1.1 | n.s. | 607.3 | +0.0% |
| siblings alternate two spaces and a tab | 90.0 | 0.0 | 180 | -2.2 | n.s. | 607.3 | +0.0% |

**copies it: 1B re-emits a 9-line block (4 documents per layout, greedy)**

| input layout | byte-exact copies (of 4) | ceiling: leaves the reader keeps from the block as shown % | leaves the reader keeps from the model reply % | reply minus ceiling (pp) | replies with a tab margin | replies that flatten the margin | replies that invent ragged margins |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| no margin anywhere (control) | 3 | 50.0 | 45.8 | -4.2 | 0 | 0 | 0 |
| two spaces per level (canonical) | 3 | 100.0 | 95.8 | -4.2 | 0 | 1 | 0 |
| three spaces per level | 2 | 100.0 | 91.7 | -8.3 | 0 | 2 | 0 |
| a child one space deeper than its siblings | 3 | 100.0 | 95.8 | -4.2 | 0 | 1 | 0 |
| a child shallower than its parent | 2 | 100.0 | 95.8 | -4.2 | 0 | 1 | 0 |
| one tab per level | 3 | 100.0 | 87.5 | -12.5 | 3 | 1 | 0 |
| siblings alternate two spaces and a tab | 1 | 33.3 | 58.3 | +25.0 | 2 | 2 | 0 |

**copies it: 2B re-emits a 9-line block (4 documents per layout, greedy)**

| input layout | byte-exact copies (of 4) | ceiling: leaves the reader keeps from the block as shown % | leaves the reader keeps from the model reply % | reply minus ceiling (pp) | replies with a tab margin | replies that flatten the margin | replies that invent ragged margins |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| no margin anywhere (control) | 4 | 50.0 | 50.0 | +0.0 | 0 | 0 | 0 |
| two spaces per level (canonical) | 2 | 100.0 | 83.3 | -16.7 | 0 | 0 | 0 |
| three spaces per level | 3 | 100.0 | 91.7 | -8.3 | 0 | 0 | 0 |
| a child one space deeper than its siblings | 3 | 100.0 | 91.7 | -8.3 | 0 | 0 | 0 |
| a child shallower than its parent | 4 | 100.0 | 100.0 | +0.0 | 0 | 0 | 0 |
| one tab per level | 4 | 100.0 | 100.0 | +0.0 | 4 | 0 | 0 |
| siblings alternate two spaces and a tab | 4 | 33.3 | 33.3 | +0.0 | 4 | 0 | 0 |

**and what the reader returns: the same document in both implementations (conformance probes, not judged)**

| case | the document | profile | nobj-ref returns | nobj-py returns |
| :--- | ---: | ---: | ---: | ---: |
| ind-mix-005 | siblings where one is indented with a tab and the other with two spaces (probe, not judged) | core-0.1 | {"Outer":{"A":1}} | {"Outer":{"A":1},"B":"2"} |
| ind-ragged-down-003 | a sibling shallower than the previous one: does it close the block? (probe, not judged) | core-0.1 | {"Outer":{"A":1}} | {"Outer":{"A":1,"B":2}} |
| ind-ragged-up-002 | a sibling one space deeper: sibling, or child of the previous key? (probe, not judged) | core-0.1 | {"Outer":{"A":1}} | {"Outer":{"A":1,"B":2}} |
| ind-tab-004 | does one tab count as one indent unit? (probe, not judged) | core-0.1 | {"Outer":{"A":1,"B":2}} | {"A":"1","B":"2"} |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: read 1B en = `bench/model-read/out/ragged-en-1b.jsonl` (sha `6d743a3900ef`)<br>read 1B zh = `bench/model-read/out/ragged-zh-1b.jsonl` (sha `422865c16867`)<br>read 2B en = `bench/model-read/out/ragged-en-2b.jsonl` (sha `ddfd23e18a41`)<br>read 2B zh = `bench/model-read/out/ragged-zh-2b.jsonl` (sha `7791047ea96f`)<br>copy probe 1B = `bench/model-write/out/indentcopy-1b.jsonl` (sha `416aee7219a1`)<br>copy probe 2B = `bench/model-write/out/indentcopy-2b.jsonl` (sha `f0f592ba0768`)<br>conformance report = `conformance/REPORT.json` (sha `908a061fc853`)
Note: the read-side arms hold keys, values, order, nesting and line punctuation fixed and change only the margin: `bench/model-read/serialization-arms.test.mts` asserts that stripping leading whitespace makes each ragged arm byte-identical to the 2-space baseline
Note: the copy block is 9 lines of invented content (4 documents per layout, one greedy pass per model): the instruction asks for an exact copy, so anything that moves is the model handling the margin, not the model interpreting a task. Leaf recall counts the 6 declared leaves by normalised text; it is computed from the recorded bytes at generation time, not transcribed
Note: the ceiling column has NO model in it: the recorded block is handed to the reference reader directly, so a shortfall there belongs to the document and its contract, not to a model. The gap column is then the model's contribution, with a sign: negative means the reply lost leaves the document would have kept, positive means the reply recovered leaves the document as shown could not
Note: the mixed-whitespace arm is the case where the sign is positive at both tiers: the block as shown only yields a third of its leaves, and the model's reply yields more, because the model normalises the margin instead of copying it. Exact-copy fidelity and data recovery point in OPPOSITE directions there, which is why both columns are printed
Note: no model invented a ragged margin in any layout (0 of 4 everywhere): ragged input is something a renderer or a human editor produces, not something a model produces from clean input
Note: a code fence is stripped before comparison, so fence wrapping is never counted as a margin change; trailing spaces are stripped for the same reason
Note: "flatten the margin" counts replies whose deepest margin is shallower than the block they were shown - the model deleting a nesting cue; "invent ragged margins" counts replies that use more than one distinct margin width where the block used one
Note: the last block is read from the committed conformance report (`conformance/REPORT.json`, open disagreements). Those cases are probes: neither implementation is judged, the semantics are undecided and tracked as `conformance/ISSUES.md` I-38. The two implementations count whitespace differently (the reference counts characters, so a tab is one unit; the Python core strips spaces only, so a tab counts as zero), which is why the same document comes back as a dropped field in one and a top-level string in the other
Note: no claim in this table is that one implementation is right: the finding is that a document models read without difficulty has no agreed meaning at the reading end, and that models answer that ambiguity by normalising the margin rather than preserving it
Note: the probe document is pinned by `bench/model-write/indent-copy.test.mts`: stripping the margin makes the seven layouts byte-identical, and the canonical layout must round-trip completely through the reference reader. An earlier version of this probe nested a key under a scalar sibling, which the spec turns into a string continuation, so its numbers described the probe document instead of the models; that version was discarded and its runs rescored (`RESCORE=` in the probe script)
