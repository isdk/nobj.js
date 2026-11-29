## A margin the siblings disagree about: the model reads it, the model copies it, and the reader loses the field

### reads it: 1B, lang=en, questions answered correctly (%)
| margin agreement | acc% | noans% | n | Δ vs 2-space (pp) | paired McNemar vs 2-space | mean tokens | Δ tokens |
|:---|---:|---:|---:|---:|---:|---:|---:|
| 2 spaces at every level (reference) | 88.9 | 0.0 | 180 | - | (reference) | 475.5 | +0.0% |
| one tab at every level (uniform) | 88.9 | 0.0 | 180 | +0.0 | n.s. | 514.5 | +8.2% |
| a child one space deeper than its siblings | 88.9 | 0.0 | 180 | +0.0 | n.s. | 475.5 | +0.0% |
| a child shallower than its parent | 88.9 | 0.0 | 180 | +0.0 | n.s. | 475.5 | +0.0% |
| siblings alternate two spaces and a tab | 88.9 | 0.0 | 180 | +0.0 | n.s. | 502.5 | +5.7% |

### reads it: 1B, lang=zh, questions answered correctly (%)
| margin agreement | acc% | noans% | n | Δ vs 2-space (pp) | paired McNemar vs 2-space | mean tokens | Δ tokens |
|:---|---:|---:|---:|---:|---:|---:|---:|
| 2 spaces at every level (reference) | 16.1 | 0.0 | 180 | - | (reference) | 556.3 | +0.0% |
| one tab at every level (uniform) | 15.6 | 0.0 | 180 | -0.6 | n.s. | 542.3 | -2.5% |
| a child one space deeper than its siblings | 16.1 | 0.0 | 180 | +0.0 | n.s. | 556.3 | +0.0% |
| a child shallower than its parent | 21.1 | 0.0 | 180 | +5.0 | p<0.05 | 556.3 | +0.0% |
| siblings alternate two spaces and a tab | 17.2 | 0.0 | 180 | +1.1 | n.s. | 559.3 | +0.5% |

### reads it: 2B, lang=en, questions answered correctly (%)
| margin agreement | acc% | noans% | n | Δ vs 2-space (pp) | paired McNemar vs 2-space | mean tokens | Δ tokens |
|:---|---:|---:|---:|---:|---:|---:|---:|
| 2 spaces at every level (reference) | 95.0 | 0.0 | 180 | - | (reference) | 520.0 | +0.0% |
| one tab at every level (uniform) | 94.4 | 0.0 | 180 | -0.6 | n.s. | 554.0 | +6.5% |
| a child one space deeper than its siblings | 95.0 | 0.0 | 180 | +0.0 | n.s. | 520.0 | +0.0% |
| a child shallower than its parent | 95.6 | 0.0 | 180 | +0.6 | n.s. | 520.0 | +0.0% |
| siblings alternate two spaces and a tab | 94.4 | 0.0 | 180 | -0.6 | n.s. | 547.0 | +5.2% |

### reads it: 2B, lang=zh, questions answered correctly (%)
| margin agreement | acc% | noans% | n | Δ vs 2-space (pp) | paired McNemar vs 2-space | mean tokens | Δ tokens |
|:---|---:|---:|---:|---:|---:|---:|---:|
| 2 spaces at every level (reference) | 92.2 | 0.0 | 180 | - | (reference) | 607.3 | +0.0% |
| one tab at every level (uniform) | 91.1 | 0.0 | 180 | -1.1 | n.s. | 580.3 | -4.4% |
| a child one space deeper than its siblings | 90.0 | 0.0 | 180 | -2.2 | p<0.05 | 607.3 | +0.0% |
| a child shallower than its parent | 91.1 | 0.0 | 180 | -1.1 | n.s. | 607.3 | +0.0% |
| siblings alternate two spaces and a tab | 90.0 | 0.0 | 180 | -2.2 | n.s. | 607.3 | +0.0% |

### copies it: 1B re-emits a 9-line block (4 documents per layout, greedy)
| input layout | byte-exact copies (of 4) | leaves recovered, all replies % | leaves recovered, byte-exact copies only % | replies with a tab margin | replies that flatten the margin | replies that invent ragged margins |
|:---|---:|---:|---:|---:|---:|---:|
| no margin anywhere (control) | 3 | 58.3 | 66.7 | 0 | 0 | 0 |
| two spaces per level (canonical) | 3 | 45.8 | 50.0 | 0 | 1 | 0 |
| three spaces per level | 4 | 50.0 | 50.0 | 0 | 0 | 0 |
| a child one space deeper than its siblings | 4 | 50.0 | 50.0 | 0 | 0 | 0 |
| a child shallower than its parent | 3 | 50.0 | 50.0 | 0 | 0 | 0 |
| one tab per level | 1 | 75.0 | 50.0 | 0 | 3 | 0 |
| siblings alternate two spaces and a tab | 1 | 70.8 | 33.3 | 0 | 0 | 0 |

### copies it: 2B re-emits a 9-line block (4 documents per layout, greedy)
| input layout | byte-exact copies (of 4) | leaves recovered, all replies % | leaves recovered, byte-exact copies only % | replies with a tab margin | replies that flatten the margin | replies that invent ragged margins |
|:---|---:|---:|---:|---:|---:|---:|
| no margin anywhere (control) | 4 | 66.7 | 66.7 | 0 | 0 | 0 |
| two spaces per level (canonical) | 3 | 54.2 | 50.0 | 0 | 0 | 0 |
| three spaces per level | 2 | 58.3 | 50.0 | 0 | 1 | 0 |
| a child one space deeper than its siblings | 3 | 58.3 | 50.0 | 0 | 1 | 0 |
| a child shallower than its parent | 2 | 50.0 | 50.0 | 0 | 0 | 0 |
| one tab per level | 2 | 66.7 | 50.0 | 0 | 2 | 0 |
| siblings alternate two spaces and a tab | 0 | 54.2 | no copy was exact | 0 | 0 | 0 |

### and what the reader returns: the same document in both implementations (conformance probes, not judged)
| case | the document | profile | nobj-ref returns | nobj-py returns |
|:---|---:|---:|---:|---:|
| ind-mix-005 | siblings where one is indented with a tab and the other with two spaces (probe, not judged) | core-0.1 | {"Outer":{"A":1}} | {"Outer":{"A":1},"B":"2"} |
| ind-ragged-down-003 | a sibling shallower than the previous one: does it close the block? (probe, not judged) | core-0.1 | {"Outer":{"A":1}} | {"Outer":{"A":1,"B":2}} |
| ind-ragged-up-002 | a sibling one space deeper: sibling, or child of the previous key? (probe, not judged) | core-0.1 | {"Outer":{"A":1}} | {"Outer":{"A":1,"B":2}} |
| ind-tab-004 | does one tab count as one indent unit? (probe, not judged) | core-0.1 | {"Outer":{"A":1,"B":2}} | {"A":"1","B":"2"} |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: read 1B en = `bench/model-read/out/ragged-en-1b.jsonl` (sha `6d743a3900ef`)<br>read 1B zh = `bench/model-read/out/ragged-zh-1b.jsonl` (sha `422865c16867`)<br>read 2B en = `bench/model-read/out/ragged-en-2b.jsonl` (sha `ddfd23e18a41`)<br>read 2B zh = `bench/model-read/out/ragged-zh-2b.jsonl` (sha `7791047ea96f`)<br>copy probe 1B = `bench/model-write/out/indentcopy-1b.jsonl` (sha `c82681899e78`)<br>copy probe 2B = `bench/model-write/out/indentcopy-2b.jsonl` (sha `8a30c7706884`)<br>conformance report = `conformance/REPORT.json` (sha `5243e9ddceb4`)
Note: the read-side arms hold keys, values, order, nesting and line punctuation fixed and change only the margin: `bench/model-read/serialization-arms.test.mts` asserts that stripping leading whitespace makes each ragged arm byte-identical to the 2-space baseline
Note: the copy block is 9 lines of invented content (4 documents per layout, one greedy pass per model): the instruction asks for an exact copy, so anything that moves is the model handling the margin, not the model interpreting a task. Leaf recall counts the 6 declared leaves by normalised text; it is computed from the recorded bytes at generation time, not transcribed
Note: "byte-exact copies" and "leaves recovered, byte-exact copies only" are separate columns ON PURPOSE: on the widening arm the 1B model copies every document byte-for-byte and the reference reader still returns half the leaves. A copy-fidelity number alone would hide which side loses the data
Note: a code fence is stripped before comparison, so fence wrapping is never counted as a margin change; trailing spaces are stripped for the same reason
Note: "flatten the margin" counts replies whose deepest margin is shallower than the block they were shown - the model deleting a nesting cue; "invent ragged margins" counts replies that use more than one distinct margin width where the block used one
Note: the last block is read from the committed conformance report (`conformance/REPORT.json`, open disagreements). Those cases are probes: neither implementation is judged, the semantics are undecided and tracked as `conformance/ISSUES.md` I-38. The two implementations count whitespace differently (the reference counts characters, so a tab is one unit; the Python core strips spaces only, so a tab counts as zero), which is why the same document comes back as a dropped field in one and a top-level string in the other
Note: no claim in this table is that one implementation is right: the finding is that a document which models read and copy without difficulty has no agreed meaning at the reading end
