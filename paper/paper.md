<!-- SPDX-License-Identifier: Apache-2.0 -->

# Field labels carry the meaning, structure marks do not: a label-per-line contract measured both ways — what a small model reads, and what a tolerant parser recovers

**Riceball LEE** — Independent Researcher

_Licensing at submission: this manuscript, its generated tables and its figures under **CC BY 4.0**; the
parser implementation, the specification, the benchmark and the conformance package under **Apache-2.0**
(every source file carries an SPDX header). No patent application covers any part of this work, and none
is planned: the artifact is published so that the contracts, the instruments and the numbers become prior
art that no applicant — including this author — can later claim as an invention (§8)._

> Every number in this document is produced by `npx tsx paper/gen-tables.mts` from recorded model
> output and from the generated criteria report. No number is copied by hand: `paper/paper.test.ts`
> fails if a table drifts from its sources, or if a percentage appearing in this prose does not
> appear in one of the embedded tables.

## Abstract

Structured text between a model and a program is usually treated as one choice — "ask for JSON" —
judged on one axis. Four separable axes are measured instead, on a named notation (**NObj**: `label:
value` lines, nesting by margin): serialization structure; key naming (layout fixed, only label
spelling changes); question wording; the answer protocol. Judge-free scoring, four quantized checkpoints
in two families (0.8B–4B), two languages, and a no-message control. The format axis closes as measured
accuracy rises: the spread
across serializations is **23.3 pp at 1B**, smaller at 2B, and **0.0 pp at 4B**. The axes that survive
are naming and wording: the same layout labelled `attr_01` instead of in words answers **5.3%** against
**85.6%**, a gap wider than the whole serialization spread at any tier, and most of it survives
scaling; repeating an answer-format instruction under every question costs **37.8 pp**, more than twice
the largest naming-convention contrast (**16.4 pp**). Read side: a forgiving extractor recovers almost
nothing; a wrong answer usually had no value in the reply. Write side: recorded replies are
re-read by a ladder of readers whose rungs are option values in a conformance package — strict JSON
recovers nothing, the released NObj reader most fields, a repair library only the brace-shaped output. A
grammar-constrained baseline reproduces a published result — it removes every structural failure priced
here — and leaves the naming effect (accuracy by slot **23.5** at 1B), gone at 2B. Both headline
effects replicate: key naming on a second backend (85.6 pp against 86.1 pp), the ladder's first rung on
a second model (seven of eight output groups improve, none worsen). Everything else measured —
structural markers, layout family, indentation, punctuation — moves the score by at most **12.5 pp**,
at the smallest tier only, and its largest row works through whether the model answers at all. One
command regenerates every number from recorded bytes; a second implementation grades the rungs.

## 1 Introduction

Two operations surround every LLM integration that carries data: something renders a structure into
text for the model to read, and something parses what the model wrote back into a structure. The
literature treats these as a naming problem — pick a format — and the applied literature mostly
reports a ranking: format _A_ beats format _B_ by _n_ points on this benchmark.

That framing is not stable. Three measurements below contradict it.

First, **a "format" is a bundle of treatments.** A label-per-line rendering differs from JSON in
marker density, in nesting cost, in how many tokens depth buys you, and — most importantly in our
measurements — in how the field labels are spelled. Holding the layout fixed and changing only the
spelling of the labels moves accuracy further than changing JSON into XML. A ranking over bundles
therefore reports something about the bundle, not about "structure".

Second, **the effect of the bundle is capability-gated.** At the smallest model the format spread is
large; at a 2B model it is small; at a 4B model it is exactly zero on our task, with a leak control
showing the answers were not retrievable from parametric memory. Papers that report "format does not
matter" (frontier-tier results) and papers that report "format swings the score by tens of points"
are both right, on different tiers; a system built on locally quantized small models lives on the
tier where it matters.

Third, **the two directions are different problems, and tolerance is only worth anything in one of
them.** When a model reads structured text and answers a question, a forgiving extractor recovers
essentially nothing: the wrong answers are wrong because the answer is not in the reply, not because
it was mis-extracted. When a model _writes_, the same tolerance question becomes a ladder of
decisions the parser makes about the model's bytes, and those decisions are worth a great deal — and
they are specifiable, testable, and portable across implementations.

This paper is a measurement study of those four axes plus a priced reader-side ladder.

**Questions.**

- **RQ1 (read).** For a fixed set of facts and fixed questions, how much does each of structure, key
  naming, wording, and answer protocol contribute to accuracy, and how does each behave with model
  scale?
- **RQ2 (write).** Given recorded, unconstrained model replies, what is each unit of reader
  tolerance worth in recovered fields, and what does it cost in altered values?
- **RQ3 (definition).** Can "one rung more tolerant" be a defined, portable operation rather than a
  description of one parser?

**Contributions.**

1. A decomposition of "structured text is easier" into four measurable treatments, with effect sizes
   at three model tiers and paired significance tests at question level (Tables
   `formats-by-scale`, `keyname-1b`, `keyname-2b`, `wording`, `answer-protocol`).
2. A **tolerance ladder** whose rungs are option values in a conformance package
   (`OPTION_DOMAINS`), applied to recorded bytes so that every rung-to-rung difference is a paired
   field-level difference, with a decomposition of what a rung did: fields gained, fields lost, values
   changed for the better, values changed for the worse (Tables `ladder`, `reader-bracket`).
3. A set of design rules for schema-to-text authors that are cheap to check and were each measured
   (§7).
4. An artifact discipline: no hand-copied numbers, capture-time provenance, refusal to score on an
   uncommitted tree, and a criteria package with an independent second implementation that has
   already caught places where our own documentation and code disagreed (§8).

**What this paper does not claim.** It does not claim that any format, including the one our tool
implements, is the best thing to ask a model to read or write. Where our reader's line channel is
byte-identical to a plain YAML rendering of the same facts, we say so and the comparison carries no
information (§3.1). We do not evaluate constrained decoding: the write-side study is deliberately
about the reader side of unconstrained output, and §6 states the consequences for how our numbers may
be used.

## 2 The contract, and what "one rung looser" means

### 2.1 The notation, named: three surfaces and one option surface

The instrument has a name: **NObj**, an object notation in which the fields of a value are written as
`label: value` lines, in the language the content is written in. The reference implementation is the
`@isdk/nobj` package; the criteria package described in §2.2 is `@isdk/nobj-conformance`. The name
appears here for two reasons that are not branding. (a) The write-side result of §5.5 is a statement
about a contract with named switches and named profiles, and "one rung looser" cannot be priced
against an unnamed text format. (b) The artifact is published to be implemented by someone else, and a
thing placed in the public record has to be identifiable by name.

```text
Capital: Berlin
Population: 3758000
Official language: German
Neighbours:
  - Poland
  - Czech Republic
```

```text
首都：柏林
人口：3758000
官方语言：德语
```

The name describes the labels, not the syntax. NObj is not natural-language prose: structure is carried
by line position and margin, while the words carry the meaning (`Official language`, `官方语言`) — which
is why key naming (§5.2) is the treatment that survives scale and label punctuation (§5.8) is not. The
package has three surfaces and one option surface, and the paper's results split along them: a writer
(`stringifyNObj`: margin, bullets, separator, quoting, whether a schema `name` or the canonical key is
written), a reader (`NObjParseNext`), and the shared adjustment between them (`adjustNObjValue`), all
taking the same options; the profiles named below are values of one of those options. So every read-side
result (§5.1-§5.3, §5.8-§5.12) is a statement about what you **render** for a model to read, and the
ladder (§5.5) is a statement about what you **accept** back — and the two surfaces are not independent,
because what a writer leaves unquoted is what a reader then has to rescue. The distance between the
package writer and the benchmark's arm renderer (§3.1) is exactly that one decision, and
`test/arms-vs-renderer.test.ts` pins it as an assertion rather than a description. What
`core-0.1` admits, stated here rather than only in code: a document is a sequence of lines; a line
`label: value` binds a field, the separator being ASCII `:` or the full-width `：`, and the label is a
type-less name whose meaning comes from the contract, which is what decides whether `30` is an integer,
whether `no` is a boolean (in `core-0.1` it is not a boolean word, and the reader hands back the source
text — the hostile-construct arm of §5.1) and whether an empty value means absent; nesting is carried by
indentation, arrays by `- ` bullets; a key with nothing after it yields an absent key rather than a null;
undeclared keys are kept; inline commas are not split, so one value stays one value; a code fence is
taken literally and JSON-looking text is not repaired. On the writing side the same split applies, in the
direction that protects re-reading: a `core-0.1` render writes the canonical key, not the schema `name`
(display names are a `full` feature), and a string that would re-read as a number is quoted. `full` is
`core-0.1` plus the tolerances the switches of §2.2 name — fence extraction, pseudo-JSON repair, label
normalisation, value boundaries.
Both profiles are graded case by case in Table `criteria`, by a second implementation written from the
profile text rather than from our source, and where the two disagree the disagreement is recorded rather
than papered over (`I-11`, `I-32`, and the indentation-unit question `I-38`).

**What is claimed here, and what is not.** No element of the notation is claimed, and none is new: one
field per line with nesting carried by line position and margin is how INI-style files and YAML have
always been written, and a published notation declares each field name once and puts the hierarchy in
indentation too (§9, entry 22). What is put in the public record is a coupling of three things that are
normally owned by different people, together with the measurement that makes the coupling a matter of
fact rather than of style:

- **The label and the contract are one channel, and the channel is not this paper's discovery.** Field
  names acting as instructions are long-standing practice (§9, entry 24), a measured design variable in
  text-to-SQL since 2025 (§9, entry 25), and naming schemes are measured treatments elsewhere (§9,
  entry 26); the phrase _instruction channel_ belongs to the constrained-decoding study and its
  placement-side sibling (§9, entries 7 and 27). Labels here are words in the language the content is
  written in, they carry no type, and only the contract decides whether `30` is an integer, whether `no`
  is a boolean, and whether an empty value means absent. What is measured here is the reading end with
  everything else in the rendering fixed: spelling the labels differently moves one fixed layout by
  **47.8 pp** at 0.8B and **86.1 pp** at 1B (Tables `keyname-08b`, `keyname-1b`), and a grammar that
  emits the labels itself, so the model never chose them, still pays the same channel — accuracy by slot
  **23.5** against 100.0 at 1B (Table `constrained`).
- **Tolerance is an option domain, not a disposition.** Tolerant reading of malformed LLM JSON was
  defensive-published in 2025 (§9, entry 28), staged repair — tolerant lexer, then schema-guided
  coercion, then validator feedback — is already measured on sub-2B models (§9, entry 29), and shipped
  readers expose tolerance as named switch values today (§9, entries 30 and 31). What is added here is
  that each rung of §5.5 is a switch value of a written specification, and each profile is graded case by
  case by an implementation written from the profile text, so "one rung looser" is a step someone else
  can re-take and fail on, with each rung's damage recorded case by case rather than averaged into one
  validity rate — the objection a failure-taxonomy study raised against single rates the same month (§9,
  entry 37). That is what makes the write-side result a
  number instead of an opinion: one rung moves seven of eight output groups at each of two models and
  worsens none.
- **Writer and reader share one option surface, so a writer omission becomes a reader obligation.** The
  single place where the benchmark's renderer and the package writer differ — whether a value that would
  re-read as a number is quoted — has a cost on the other side of the pipe, and the hostile-construct
  arm measures what the unquoted form does. The repair layer the ladder's upper rungs call is a sibling
  package with its own switch set, published by the same authors on 2026-01-30 and known to move its
  defaults between releases (§4 names it and pins what these rungs rely on; §9, entry 39 cites it), so the
  shape "tolerance is a switch set" is also not a claim of this paper.

The instrument that made those numbers available is itself a transplant: pinning a syntax with a case
corpus and a second implementation is old practice in data-interchange testing and in parser differential
testing (§9, entries 9, 12, 32 and 33, and the YAML core-schema history behind §5.1), including harnesses
that let independently written parsers vote and journal what they disagree on. The addition here is only
that the second implementation doubles as a probe for over-fitting to the reference code, which is how the
unsettled disagreements this specification now carries (`I-11`, `I-32`, `I-38`) were found rather than
argued about.

If those three items were merely the union of things already known, the bundle would move as one axis
and there would be nothing to decompose. It does not: the marks retire at the top tier while the naming
axis is wide at every checkpoint this artifact ran, and the largest row left standing works through
whether the model answers at all rather than through what it understood (Table `indentation`). That
asymmetry — not the notation, and not the phrase "structured output" — is the contribution, and it is
the part worth having in the public record before someone else encloses it.

**This paper does not rank notations.** No table here compares NObj against JSON, YAML, XML or TOON as
a serialization choice for a capable model. §5.1 measures the spread across the serializations it does
run, at four checkpoints from two families, and finds it closes as measured capability rises — which
is exactly the measurement that would be needed to rank them, and which says a ranking would not be
stable enough to claim. The notation is the instrument the ladder is defined on; the finding is about
the contract.

### 2.2 What "one rung looser" means

Our parser reads text into a value described by a JSON Schema-shaped contract. The relevant thing for
this paper is not the parser but the fact that its tolerance is **a small set of named switches with
declared domains**, defined in the criteria package and used verbatim as the rungs of the ladder in
§5:

| switch | domain | what it decides |
| :--- | :--- | :--- |
| `profile` | `core-0.1`, `full` | the interop subset vs the model-output-tolerant profile |
| `keyNames` | `literal`, `normalized` | whether `official_language` may bind the declared label `Official language` |
| `boundaries` | `declared-only`, `any-field-line` | whether an undeclared `key:` line ends the previous value |
| `fences` | `extract`, `off` | whether a Markdown code fence is formatting rather than content |
| `emphasis` | `keep`, `unwrap-lines` | whether whole-line `**bold**` markers enter the value |
| `pseudoJson` | `repair`, `off` | whether an unquoted-braces body is repaired as JSON-ish |
| `emptyValue` | `drop`, `null`, `raw`, `byType` | what `Key:` with nothing after it means |

Two properties make these usable as an experiment rather than as configuration trivia. (a) Each
value is _judged_: the criteria package contains cases that pin the behaviour, with the ruling that
adopted it recorded and dated. (b) The domain is machine-readable, so the ladder generator can refuse
a rung that uses a switch that does not exist, and can assert that its top rung reproduces the
published profile byte-for-byte. Rungs are therefore not a rhetorical scale.

Table `criteria` reports the state of the criteria package; it is cited here for **construct
validity**, not as evidence about models. It measures implementations: the reference parser, and a
second implementation of the minimal profile written from the profile text rather than from our
source. The second implementation exists as an over-fitting probe, and it has earned its keep: it is
where "case folding of a declared key" is left unspecified (Table `criteria`, open
disagreement), which in turn changes what rung `keyNames: literal` means. Two rungs in the ladder
below rest on rules the specification has **not** adopted; they are reported as "what a rule we did
not adopt would have been worth", and that distinction is the point of RQ3.

## 3 Method: reading

### 3.1 Treatments

The same facts are rendered by code in one place (`bench/model-read/serialization-arms.mts`); no arm
is hand-written, so no arm can be accidentally easier or harder to read. That renderer is a second
implementation of the shape of §2.1, not the package writer: it is byte-pinned by
`serialization-arms.test.mts` (cut an arm's own mark out and it is the baseline byte for byte), and its
distance from `stringifyNObj` is asserted in `test/arms-vs-renderer.test.ts` — same labels, margin and
separator, and the package additionally quotes a value that would re-read as a number (`0644` against
`"0644"`), which is the hazard the hostile-construct arm creates on purpose. Where the manuscript says
"the rendering", it means this one.

- **Structure arms**: `json`, `xml`, `yaml`, `yaml_hazard`, label-per-line (`nobj`), `prose`.
  `yaml_hazard` replaces nothing but the _YAML constructs_: anchors/aliases, `<<` merge keys, block
  scalars, `!!str` tags, and bare `yes`/`no`. It is legal YAML 1.2 — checked by a gate that parses
  every arm with a YAML 1.2 parser (Table `controls`) — so a low score on it is not a strawman.
  A diagnostic arm renders the label-per-line style with snake_case labels; on the shapes we tested
  that arm is **byte-identical to plain YAML**, and it exists precisely to say so: that pair of arms
  carries no contrast, and any claim resting on it would be a rendering accident.
- **Key-naming arms**, structure held fixed at label-per-line. Each arm changes only how a field is
  labelled: placeholder (`attr_01`), abbreviation (`cap`), conventional short (`capital`),
  camelCase, display-name with spaces (`Capital`), low-frequency three-word stacks
  (`country_capital_city`), rare-word synonyms (`administrative_seat`, `vexillary_colour_count`).
  Table `keyname-1b` prints the labels each arm renders, generated from the same code that
  produced the prompts, and Table `representation-cost` prices them in the model's own tokens.
- **Wording arms**: a natural question; the same question plus an answer-format instruction repeated
  per question; and a field-reference question that names the declared field. These separate two
  things that "mention the field name" conflates: naming the field, and repeating an instruction.
- **Depth**: the same facts are packed into 1, 4 or 7 nesting levels; the number of facts is constant
  per depth, so depth changes marker density and token growth, not information content
  (Table `representation-cost`).
- **Decoys**: each payload contains the target record plus near-miss records, so a correct answer
  requires binding a property to the right record, not locating a leaf value.

The corpus is a country-dossier family (fifteen slots, including long note fields) with values
deliberately set against world knowledge (the capital of France is Berlin in this corpus), so a
correct answer requires reading. A leak control with no message given shows the corpus has no
parametric answer to copy (Table `controls`); the control itself is a standard one, the same job the
no-context and entity-masking passes do in benchmark-leakage and fact-checking work (§9, entry 38).

### 3.2 Models, decoding, scoring

Four locally quantized checkpoints run in llama.cpp: MiniCPM5 at 1B, and Qwen3.5 at 0.8B, 2B and 4B.
The 0.8B pass exists to unconfound the size ladder (the smallest and the largest checkpoints here come
from different families), and the two families are named in every table column that mixes them. 4B is
the largest tier we ran, and
the 4B result is reported as a ceiling within that family rather than as a stand-in for frontier
models. Checkpoint identity (quantization, architecture, pre-tokenizer, chat-template
fingerprint) is recorded per row from the GGUF; the checkpoints declare no author-recommended
sampling, so sampling is fixed by protocol rather than invented per model. Two decode blocks are
collected in the same pass and both are reported, because they can rank arms differently:
`protocol` (greedy) and `replicate` (sampling, several seeds) (Table `decode-blocks`).

Scoring is programmatic — no LLM judge. It normalizes whitespace/case, understands numeric and
boolean equivalence and spelled numerals in both languages, and distinguishes **no usable answer**
(the answer line is missing, or the model restated the question) from a wrong answer — the same
separation of execution evidence from correctness that a published two-layer evaluation argues for (§9,
entry 35). That split is
not cosmetic: in one language arm it turns a five-fold apparent "format gap" into a small comprehension
gap plus a large answer-protocol failure (Table `answer-protocol`). Every stored row keeps the raw
reply, so a scorer fix is replayed offline over recorded bytes rather than paid for again in GPU time.
Every read-side table is generated that way: the score a table prints is the score the scorer stamped at
its foot gives the recorded bytes, not the vector the collector wrote down on the day it ran. That is not
a formality - re-grading three 2026-11-07 passes with the two scorer fixes they predate moved the 1B
format spread from 50.0 pp to 23.3 pp (Table `formats-by-scale`), because answers like "the population
is 12 million" for a gold value of `12` had been scored wrong.

The unit of observation is one answered question, not one payload. Comparisons inside a condition use
McNemar on question-level pairs; the pairing key includes the design condition, so a run collected
with a different wording is never silently pooled with another (an earlier version of the analysis
did exactly that and produced a table that looked fine). Comparisons _across_ conditions are paired
question-by-question across runs by a dedicated tool, and we label which run each column came from.

Two instruments were built, used, and retired as unusable, and we keep them in the artifact so they
are not rebuilt: whole-document perplexity as a proxy for "distance from training conventions"
(arm-to-arm differences fall inside noise, and placeholder keys are _more_ predictable than
conventional ones), and per-token unigram scores (absent from the local server). The frequency
question is instead answered behaviourally, by an arm pair with identical token counts
(Table `representation-cost`).

## 4 Method: writing

The write-side study never re-runs a model. It takes recorded replies — the actual bytes, including
fences, pseudo-JSON, stray Markdown, and long values folded onto the next line — and re-reads them
with a ladder of readers. Nothing about the model changes between rungs, so a difference between two
adjacent rungs is a paired difference at field level, counted as fields gained and fields lost.

The ladder is built in code from the switches of §2, and pinned by tests: each rung adds exactly one
unit of tolerance; the rung marked "production" reproduces the published profile exactly; and a rung
that rescues no gold field on the test fixtures is rejected as decoration rather than kept for the
convenience of a complete-looking table. Two bracket rungs are included on purpose and are not
formats we ship: strict JSON parsing, and a general-purpose JSON repair tool handed the bytes as
written, at a named release (§4) — what that tool does with a fence or a fragment is its behaviour,
not a tolerance this paper claims.

One implementation fact belongs on the record, because it is part of what the ladder measures. The
pseudo-JSON repair that the upper rungs turn on is not code written for this paper: it is
`@isdk/json-repair` (MIT), reached through one mapping function so that the switches of §2 — not that
library's defaults — decide what is tolerated (§9, entry 39). That library is by the same authors and was
public ten months before this manuscript: the first commit, the `v0.1.1`/`v0.1.2` tags and the npm publishes
of both fall on 2026-01-30; the fixes it received in November 2026 became public with a push of
2026-11-30T23:05Z and were released as `0.1.3` fourteen minutes later; `0.2.0` followed on
2026-12-01T11:12Z. It already exposes tolerance as switch values — case- and separator-insensitive key
matching against the declared names, a `conservative`/`aggressive` boundary strategy in which a declared
multi-word key ends a value even when the document left that key unquoted, coercion to the declared type
that keeps a leading zero, and keep-or-drop for undeclared keys — so "tolerance is a set of switches"
is not a claim of this paper either. What the upper rungs call is a published library, not an
unexamined implementation.

The release has to be named, because this one moved the ground: `0.2.0` made locating JSON inside prose,
and reading a record as one item of a declared list, into its defaults, and its own changelog marks both
BREAKING. Two things are therefore pinned in code instead of remembered in prose. The switches the parse
relies on are written out where they are translated (`locate: false`, `literals: false`,
`wrapArrays: true`, `dangling: true`, `escapes`, `unescapedQuotes`, `comments`) and typed against the
library's own option type, so a rename stops the build instead of quietly falling back to library
defaults. And the bracket rung is stated as a release: it is scored at that library's own defaults, so the
release is what gives the row its meaning, and an installed minor other than the pinned one refuses the
instrument. The measured consequence is in Table `ladder`: at `0.2.0` the bracket reaches the level the
NObj rungs reach on the two groups whose bytes carry braces, and stays at zero on the six whose bytes
carry labels and margins only, while the NObj rungs themselves did not move by a single field across the
upgrade. A dependency that changes a number without changing a claim is exactly the kind of thing a
stamp has to catch, so these rows also carry the dependency's commit: the first collection stamped
`0.1.2`, because the dependency's version field had not moved since January even though the fixes those
runs used had been committed on 2026-11-09 and 2026-11-10, and the January package that stamp names would
not reproduce them. Recording the dependency's commit, and treating a dirty dependency tree as a dirty
measurement tree, is now enforced; the rows printed here were re-derived against the clean release, and
their stamp reads `@isdk/json-repair@0.2.0+5dd9e86` (ISSUES `I-39`, `I-40`). What stays independent of it: the
`core-0.1` profile never calls it, because the pseudo-JSON switch is off there and a test pins that, and the
second implementation of the minimal profile is a separate Python reader that does not use any repair layer
at all — which is why the core-tier rows are reproducible without the dependency installed.

Fields are judged by one scorer, shared by every reader and every rung. Field identity is decided on
a normalized label unless byte-exact identity is requested; both are reported, because the gap
between them is itself a measurement (how many outputs rename a field versus lose it). We also report
a ceiling that no reader can beat: how often the gold value appears anywhere in the reply text.

## 5 Results

### 5.1 The format axis tracks measured capability, not parameter count

Table `formats-by-scale`. At MiniCPM5-1B the spread across formats is large and ordering is meaningful;
at Qwen3.5-2B it collapses; at Qwen3.5-4B every arm reaches the same ceiling, and the same holds under
sampled decoding. The leak control (Table `controls`) says the 2B and 4B results are comprehension
rather than recognition, and a control collected at 0.8B (3.3% with no message given) says the same
there.

The size ladder was confounded — MiniCPM5 at 1B against Qwen3.5 at 2B and 4B moves family and size
together — so one more checkpoint was collected: Qwen3.5-0.8B over the same six arms, with the same
recorded prompt length in all 18 arm-by-depth cells the table prints. Inside that family the format
spread falls with size: **5.9 pp** at 0.8B, **4.4 pp** at 2B, **0.0 pp** at 4B. Across families the size
order does not survive: the 0.8B Qwen checkpoint reaches a higher mean over these arms than the 1B
MiniCPM checkpoint and has a smaller format spread than it. What the axis follows is measured accuracy
on these facts, not parameters — the sentence the artifact licenses is "as a checkpoint's ceiling on
this corpus rises, the serialization choice matters less", and not "as models get bigger". §6 keeps the
rest of the caveat.

![The format axis closes as measured capability rises; the key-name axis does not](figures/spread-by-scale.svg)

_Figure 1 — the same condition measured twice: the range over serialization arms and the range over
key-naming arms, at each checkpoint. The two bars that behave differently are the whole reason the
paper is written as a decomposition rather than as a format ranking: the format range is 23.3 pp where
the checkpoint is weakest and 0.0 pp at 4B, while the naming range stays wide at every size it was run
at. No naming arm was run at 4B, and the figure leaves the slot empty rather than interpolating._

Two supporting measurements stop "depth is hard" from being read as a property of reasoning. Prose
has one token count at every depth and one accuracy at every depth; the bracketed formats grow tens
of percent in tokens between depth 1 and depth 7 and their slopes track that growth
(Table `representation-cost`). Depth per se is not what is paid for; the marker and token growth that
depth brings is.

Decode block matters independently of model size: greedy and sampled blocks rank arms differently, and
at least one hostile-construct arm is indistinguishable from its benign twin under greedy but not
under sampling. A format study that reports only greedy misses that difference entirely
(Table `decode-blocks`).

### 5.2 Key naming is the largest read-side treatment, and it is not about length

Table `keyname-1b` (1B) and Table `keyname-2b` (2B). With layout, facts, depth and questions fixed and
only the labels changed, the spread across naming arms at 1B is larger than the spread across
_serialization formats_ (Table `formats-by-scale`). That last comparison crosses two passes, and the
1B rows in them come from different checkpoint builds (Appendix A): for runs collected before
provenance stamping, the inference configuration behind a number is recoverable only from the run's
file name. So it is a magnitude statement, not a paired result. The comparison that _is_ paired is the
one down the tiers within each pass's own arms: a substantial part of the key-naming spread survives
scaling, while most of the format spread does not.

The decomposition that the arms support:

- **A label must carry recoverable meaning.** A formulaic placeholder is catastrophic at 1B and stays
  far behind at 2B, with the steepest depth slope of any arm measured. This is not "small models
  struggle": it is "this input contains no retrievable cue".
- **Abbreviation costs something that scale mostly absorbs.** Short but non-descriptive labels lose a
  measurable amount at 1B and a small amount at 2B.
- **Word frequency and word formation are different axes.** An arm using rare synonyms for the field
  concepts loses materially at 1B and nothing at 2B; an arm using long, low-frequency _compound_
  labels performs as well as the best arm. The two arms have **the same token count**
  (Table `representation-cost`), so the token-budget explanation is excluded by construction, not by
  argument.
- **Naming convention is a secondary axis.** camelCase, display-name-with-spaces and snake_case
  differ by little next to the above, and the direction is not stable across tiers.
- **The axis is not a property of one family or of the smallest checkpoint.** Table `keyname-08b` runs
  the same six naming arms on Qwen3.5-0.8B — the family the 2B and 4B tiers came from — and every
  prompt cell of that pass is byte-identical in length to the 1B pass above. The placeholder arm
  collapses there too (49.2% against a 96.9% best arm; against the table's reference arm, 170/5
  discordant pairs, _z_=12.47, spread 47.8 pp), so the effect is not an artefact of the one family that
  happened to be small. What does differ between families is the floor: 5.3% at MiniCPM5-1B against
  49.2% at Qwen3.5-0.8B. That is why this paper reports arms per checkpoint and refuses a curve over
  size.
- **The axis is not an artifact of the serving stack.** The same seven arms, same payloads, same
  greedy protocol block, replayed on a second backend (Table `keyname-1b-cpu`) reproduce the ranking
  and the magnitude — same ordering of arms, same placeholder collapse to the point, spread 85.6 pp
  against 86.1 pp — and the generator checks that the two passes asked the same questions
  (same recorded prompt length in every arm-by-depth-by-payload cell) before it lets the table make
  that claim.

### 5.3 Wording beats naming, and the two interact

Table `wording`. Adding an answer-format instruction after every question — a wording change that
adds no information and repeats one already stated once in the system prompt — is a larger effect than
the entire key-naming spread in the same table. Asking the model for "the value written in field X"
behaves differently again, and its direction relative to the natural question depends on the naming
arm: for the arm whose labels already match how the question is phrased it costs more than for the arm
whose labels are explicit compounds. Practically: instructions belong in the system prompt, and label
design buys robustness to prompt noise rather than a higher average score. An earlier draft of this
result was wrong in the opposite direction; the arm that produced it was broken (a key map that was
never installed), and the correction is what the current tables show.

### 5.4 Two failure channels, and only one of them is comprehension

Table `answer-protocol`. Splitting "no usable answer" from "answered, wrong" changes conclusions. In
one language/tier combination, the arm with the _best_ comprehension has the _worst_ answer protocol,
so its total score under-ranks it; at the next tier the protocol channel closes to zero and the
ordering follows comprehension. A system that reports only a total accuracy cannot see this at all.

The same split bounds what a forgiving extractor can do on the read side, and Table
`reader-ceiling` makes that precise. Allowing every expected value to match any unused line of the
reply — that is, ignoring which question an answer was attached to, which is the most forgiving
read-side extractor we can define — moves the ceiling by a small amount per arm and rescues no arm.
When the model answered wrongly, the value was not in the reply. Reader tolerance is therefore a
write-side question, which is where §5.5 puts it; the contrast between Table `reader-ceiling` and
Table `ladder` is the claim that tolerance is a property of the direction, not of the format.

### 5.5 The tolerance ladder, priced

Table `reader-bracket` first establishes that the recorded replies are not a synthetic difficulty:
none of them parse as JSON, including the replies produced under an explicit "write it as JSON"
instruction and including the text inside their own code fences; some drop field labels entirely;
some wrap whole lines in quotes. The ceiling column states what any reader could recover at best.

Table `ladder` prices tolerance, and Table `ladder-2b` re-runs the same ladder over a second model's
recorded replies. One rung does the moving: going from a strict JSON reader to one that accepts a
declared key on a line improves seven of eight output groups at 1B and seven of eight at 2B, and
worsens none in either (sign test over output groups, `p<0.05`). Reading the same bytes with a strict
JSON reader recovers nothing at all — not because the reader is weak but because the replies are not
JSON, fences included.

The unit matters here, and it is the output group. Within a group the recorded rows are greedy repeats
of the same task, so field counts are not independent observations: the field-level McNemar columns in
the table are descriptive, and the paper leans on the group-level sign test at the bottom of the
table. Read at that level, the _intermediate_ rungs (fence handling, key-name normalization, emphasis
unwrapping) move one to three groups and are **not** separable from zero; the ladder's value is in one
edge, not in every rung, and a design that advertised all eight would be over-claiming. What the
intermediate accounting still shows is the qualitative part:

![Field recall as reader tolerance is relaxed rung by rung](figures/tolerance-ladder.svg)

_Figure 2 — mean field recall per rung over the same recorded replies. The shape to notice is not the
height of the last bar but the size of the step: most of the recovery happens at one rung, which is
what makes the ladder a design decision rather than a tuning knob. The first bar is a bracket (§4):
strict JSON parses none of these bytes. The last bar is the other bracket — a repair library at its own
defaults, which recovers the brace-shaped groups and finds nothing in the rest._

- treating a code fence as formatting rescues fields in the fenced output groups and corrupts none:
  a rule can be correct without being large, and the field-level decomposition is what shows the
  difference between "did nothing", "helped" and "silently rewrote a value";
- key-name normalization changes _binding_, not values: where it moves, it moves field binding from
  "invented key" to "declared key", and where the loss is in the value it does nothing at all — the
  one cell where it appears to help is the artifact that led us to discover the case-folding
  specification gap (Table `criteria`);
- the not-yet-adopted boundary rule (`boundaries: any-field-line`) is worth a measurable amount on
  YAML-shaped output and nothing on the other groups; because the rule is not adopted, this row is
  priced evidence for a pending specification decision, not a claim about our parser;
- the external repair bracket is a bracket in the strict sense: it records what a published tool makes
  of these bytes, not what this contract recovers. At the release used in the first collection it read
  nothing, because there was no fence handling before repair; at `0.2.0`, which locates JSON inside prose
  at its own defaults, it reaches the level of the NObj rungs on the two brace-shaped groups and stays at
  zero on the six whose bytes carry labels and margins. The paper's claim did not move and the bracket's
  number did — which is why the release is pinned in code rather than assumed (ISSUES `I-40`): a row whose
  meaning changes on `npm install` is not a measurement.
- one output group at 2B (YAML-shaped output asked of a compliant-looking record) is unrecoverable at
  every rung. Tolerance buys what the reply contains; it cannot buy what the model never wrote.

The rung-by-rung decomposition (gained / lost / value changed / changed-for-the-better /
changed-for-the-worse) is the reason the ladder exists. "Parses more" is not a goal: a tolerance rule
that recovers 16 fields and silently rewrites 16 values is a bad rule, and a table of parse rates
cannot see that. One pair of adjacent rungs in the ladder is exactly such a candidate, and it is
rejected in the report rather than adopted.

### 5.6 Negative results and retired instruments

Four instruments do not support the claims they were built for, and their limits are stated so the
numbers are not reused beyond them. Greedy-only decoding understates the harm of hostile YAML
constructs. A design that puts one payload per cell inflates _n_ without adding an independent
observation, and yields confidence intervals that are too narrow. A label-style effect that looks large
under an unbalanced design disappears under a balanced one and reappears only under a fixed arm.
Perplexity probes of "convention distance" do not measure this question. And the same prompt replayed on
a different backend can move an argmax at 1B: two decode blocks and per-checkpoint provenance are
requirements of this artifact, not optional rigour.

### 5.7 Grammar-constrained decoding: what a grammar removes, and the two things it does not

The obvious objection to §5.5 is that a grammar-constrained decoder would never have written most of the
bytes the ladder is busy rescuing. That is right, and it is now measured rather than conceded (Table
`constrained`). Five conditions over the same 8 tasks × 2 corpora at 1B and 2B, one greedy pass each: a
grammar for the label-per-line protocol whose keys the decoder itself emits, in three spellings (the
declared labels, short abbreviations, `attr_01` placeholders); a JSON Schema whose properties are all
strings; and JSON mode with no schema, which is what most integrations ship.

**It removes the structural failures, completely.** Field recall over the recorded bytes goes from 75.0
(unconstrained, plain corpus, the line channel) and 0.0 (strict JSON over the same bytes) to 100.0 at the
rung the grammar implies, for both models and both corpora. A ladder that had to invent the key channel is
unnecessary once a grammar is in the loop, and we do not pretend otherwise.

That half of the finding is not ours. An independent study reports the same shape — a grammar eliminates
structural failures in small models and leaves a scale-dependent semantic residue — and schema-key
wording acting as an instruction channel under constrained decoding is published work (§9, entries 7 and
8). Table `constrained` is therefore read as a reproduction on our arms, our corpora and our scorer, not
as a discovery. What this section adds is the control those framings do not cover: the read path, where
no grammar was ever in the loop, and where the bytes a grammar would have prevented are not the bytes
being parsed.

**It does not remove the naming effect, and it does not remove scale gating.** Scored by slot — the
grammars fix field order, so slot _i_ is field _i_, and a schema key that does not match our label list can
neither steal credit nor hide a missing value — positional value accuracy at 1B is 100.0 with the declared
labels, 68.8 with abbreviated keys and 23.5 with `attr_NN` placeholders. At 2B all five conditions are
100.0. Under the placeholder grammar, 8 of 16 runs at 1B did not finish: the reply degenerates into a token
loop ("…the bridge was rebuilt in 1910 and the bridge was rebuilt in 1910 and…") and hits the token cap; in
the runs that do finish, values land in the wrong slots. The grammar chose the names. The model still has to
know which slot means what, and at 1B a name that carries no meaning is not rescued by moving it into a
grammar. The capability-gating result of §5.1 is therefore not an artifact of letting the model write
freely.

**It does not touch the read path.** Wherever a hazard field could be bound at all, its value came out
byte-identical to gold: 48 of 48 per condition at both models, `0644`, `no`, `null` and friends included.
What turns those into 420, `false` and nothing is a reader, afterwards. Constrained decoding and the ladder
sit on opposite halves of the same pipeline, which is why the ladder stays the relevant design object for
anyone whose input was produced by something they do not control.

**Schema-less JSON mode is its own hazard.** At 1B the output is valid JSON that has quietly dropped
fields: 223 of 256 slots filled, positional accuracy 78.9. "It parsed" was never the question.

The baseline is thin and labelled as such: one greedy pass, 16 replies per condition per model, one grammar
engine (the server's GBNF and its own schema-to-grammar compiler), no engine comparison, and the
string-typing of every property is our choice rather than a property of JSON Schema. It is enough to locate
what a grammar is responsible for; it is not a decoder benchmark.

<!-- BEGIN TABLE constrained -->

**Grammar-constrained writing: what a grammar takes away, and the two things it leaves alone**

_fields recovered by the reader ladder over the recorded bytes (key identity judged after scorer normalization); the two instructions with no grammar are the same 8 tasks and the same corpus_

| model | writing condition | corpus | recall at L0 (strict JSON) | recall at L1 (declared key on a line) |
| :--- | ---: | ---: | ---: | ---: |
| 1B | instruction only: "NObj lines" | plain | 0.0 | 75.0 |
| 1B | instruction only: "NObj lines" | hazard | 0.0 | 0.0 |
| 1B | instruction only: "JSON object" | plain | 0.0 | 75.0 |
| 1B | instruction only: "JSON object" | hazard | 0.0 | 75.0 |
| 1B | line/display | plain | 0.0 | 100.0 |
| 1B | line/display | hazard | 0.0 | 100.0 |
| 1B | line/abbrev | plain | 0.0 | 0.0 |
| 1B | line/abbrev | hazard | 0.0 | 0.0 |
| 1B | line/opaque | plain | 0.0 | 0.0 |
| 1B | line/opaque | hazard | 0.0 | 0.0 |
| 1B | schema/json | plain | 100.0 | 0.0 |
| 1B | schema/json | hazard | 100.0 | 12.5 |
| 1B | schema/none | plain | 82.0 | 0.0 |
| 1B | schema/none | hazard | 81.3 | 75.0 |
| 2B | instruction only: "NObj lines" | plain | 0.0 | 75.0 |
| 2B | instruction only: "NObj lines" | hazard | 0.0 | 9.4 |
| 2B | instruction only: "JSON object" | plain | 0.0 | 75.0 |
| 2B | instruction only: "JSON object" | hazard | 0.0 | 75.0 |
| 2B | line/display | plain | 0.0 | 100.0 |
| 2B | line/display | hazard | 0.0 | 100.0 |
| 2B | line/abbrev | plain | 0.0 | 0.0 |
| 2B | line/abbrev | hazard | 0.0 | 0.0 |
| 2B | line/opaque | plain | 0.0 | 0.0 |
| 2B | line/opaque | hazard | 0.0 | 0.0 |
| 2B | schema/json | plain | 100.0 | 0.0 |
| 2B | schema/json | hazard | 100.0 | 0.0 |
| 2B | schema/none | plain | 100.0 | 0.0 |
| 2B | schema/none | hazard | 100.0 | 0.0 |

_positional value accuracy: values read in the order the grammar emits them (fixed-order grammar, so slot i is field i). Only defined for the grammar runs, where the order is the grammar’s_

| model | writing condition | values in slot | value correct % | value byte-identical % | rows truncated |
| :--- | ---: | ---: | ---: | ---: | ---: |
| 1B | line/display | 256 | 100.0 | 100.0 | 0 |
| 1B | line/abbrev | 256 | 68.8 | 68.8 | 0 |
| 1B | line/opaque | 136 | 23.5 | 23.5 | 8 |
| 1B | schema/json | 256 | 100.0 | 100.0 | 0 |
| 1B | schema/none | 223 | 78.9 | 78.9 | 0 |
| 2B | line/display | 256 | 100.0 | 100.0 | 0 |
| 2B | line/abbrev | 256 | 100.0 | 100.0 | 0 |
| 2B | line/opaque | 256 | 100.0 | 100.0 | 0 |
| 2B | schema/json | 256 | 100.0 | 100.0 | 0 |
| 2B | schema/none | 256 | 100.0 | 100.0 | 0 |

_the typing hazard (hazard corpus: the six fields whose values are scalars a lenient reader would coerce, e.g. `0644`, `no`, `null`), matched by the label shown to the model_

| model | writing condition | bound | byte-identical | correct but rewritten | wrong | unbound |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1B | line/display | 48 | 48 | 0 | 0 | 0 |
| 1B | line/abbrev | 0 | 0 | 0 | 0 | 48 |
| 1B | line/opaque | 0 | 0 | 0 | 0 | 48 |
| 1B | schema/json | 48 | 48 | 0 | 0 | 0 |
| 1B | schema/none | 48 | 48 | 0 | 0 | 0 |
| 2B | line/display | 48 | 48 | 0 | 0 | 0 |
| 2B | line/abbrev | 0 | 0 | 0 | 0 | 48 |
| 2B | line/opaque | 0 | 0 | 0 | 0 | 48 |
| 2B | schema/json | 48 | 48 | 0 | 0 | 0 |
| 2B | schema/none | 48 | 48 | 0 | 0 | 0 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: cd-line-display-1b = `bench/model-write/out/cd-line-display-1b.jsonl` (sha `0cc54828d685`)<br>cd-line-abbrev-1b = `bench/model-write/out/cd-line-abbrev-1b.jsonl` (sha `f0d86836e01e`)<br>cd-line-opaque-1b = `bench/model-write/out/cd-line-opaque-1b.jsonl` (sha `0d8d71104444`)<br>cd-json-display-1b = `bench/model-write/out/cd-json-display-1b.jsonl` (sha `e8dcdd8e93e5`)<br>cd-json-object-1b = `bench/model-write/out/cd-json-object-1b.jsonl` (sha `9e851cee4e39`)<br>cd-line-display-2b = `bench/model-write/out/cd-line-display-2b.jsonl` (sha `5c36ac0a0303`)<br>cd-line-abbrev-2b = `bench/model-write/out/cd-line-abbrev-2b.jsonl` (sha `db90c9d6e6ac`)<br>cd-line-opaque-2b = `bench/model-write/out/cd-line-opaque-2b.jsonl` (sha `7ac9f89f4673`)<br>cd-json-display-2b = `bench/model-write/out/cd-json-display-2b.jsonl` (sha `01b37273f332`)<br>cd-json-object-2b = `bench/model-write/out/cd-json-object-2b.jsonl` (sha `9a63da2d2958`)
Note: each grammar run is one greedy pass over the same 8 tasks × 2 corpora per model, so the columns in the second block rest on 16 replies per cell; this table is a baseline check, not a power calculation
Note: `line/display`, `line/abbrev`, `line/opaque` are GBNF grammars that emit the field keys themselves in a fixed order, differing only in how the keys are spelled (`bench/model-write/constraints.mts`); `schema/json` is a JSON Schema with string-typed properties, which the server compiles to a grammar; `schema/none` is JSON mode with no schema, which enforces structure but not types
Note: positional accuracy is undefined for the ungrammatical runs (fields go missing or reorder), which is exactly the asymmetry the ladder is about: a grammar removes that indeterminacy at the cost of deciding the keys for the model

<!-- END TABLE constrained -->

### 5.8 Register: what the model was trained to write is an axis, but a narrow one

Table `register` holds the layout, the keys, the values, their order and the questions fixed, and changes
only the punctuation of the line. In English at 1B every variant lands within 1.9 pp of bare `Key: value`
and none reaches _p<0.05_: markdown decoration is not a hazard (`- Capital: …` costs 0.6 pp,
`**Capital**: …` costs 0.3 pp), and quoting values (`Capital: "Berlin"`) costs 1.9 pp at 1B while gaining
1.7 pp at 2B, with the sign reversed between tiers.

The contrast that repeats in both tiers is the punctuation the language itself uses. In Chinese, replacing
the full-width colon `：` with an ASCII `:` costs 3.9 pp at 1B (17/0 discordant pairs, _z_=3.50) and 1.4 pp
at 2B (_z_=2.24). It costs no extra tokens at 2B (+0.0%) and _more_ tokens at 1B (+1.1%), so it is not a
length effect and not a marker-density effect: same keys, same values, same order, one character of
register.

That puts the "give the model the register it was fine-tuned on" intuition on a scale, and marks where it
holds: label decoration inside a layout that keeps a label channel costs at most 1.9 pp at 1B (the
largest such row in Table `register`), while changing that line's punctuation register — full-width
against ASCII — costs 3.9 pp there. Across layout families at the same tier the spread is 23.3 pp (Table
`formats-by-scale`), delimiting a long value that has to come back through the model can cost the field
outright (Table `quoting`, §5.10 — a range that wide is also prompt-version-dependent, and §6 says so),
and the edge of a value the model only reads costs at most 12.5 pp (§5.9). The useful instruction is therefore asymmetric: choose
the layout family for the tier, choose the punctuation for the language, and do not spend tuning budget on
markdown cosmetics.

The 4B pass closes the axis and does something more interesting than flattening it: it flattens it
_before_ accuracy does. Every English arm sits at 100.0, which is a ceiling and therefore uninformative
by itself, but in Chinese the same model sits at 90.0 — not at the ceiling, with failures still available
to be moved — and the full-width-versus-ASCII colon contrast that costs 3.9 pp at 1B and 1.4 pp at 2B is
exactly 0.0 pp there, with no discordant pair moving either way. So the disappearance is not headroom: the
model still gets questions wrong, and the punctuation of the label is no longer one of the things
that decides which ones. Register sensitivity is capability-gated in the same direction as the format axis
(Table `formats-by-scale`), and it retires earlier than the naming effect does: at 2B the punctuation
contrasts are already at most 1.7 pp while the naming spread is still 33.3 pp (Tables `register` and
`keyname-2b`), and by 4B punctuation no longer moves the score at all. Each register pass is one greedy
pass per model, paired within the pass.

What every arm above changes is the **label**. None of them changes where a **value** ends, which is the
edge a reader of the finished text has to find; §5.9 measures that edge separately, and it does move the
score - by more than any label decoration in this table, and through a different channel.

<!-- BEGIN TABLE register -->

**Punctuation inside a working layout is cheap; the layout family is not**

_1B, lang=en, same keys, same values, same order, same questions_

| arm (punctuation of the line) | acc% | noans% | n | Δ vs bare labels (pp) | paired McNemar vs bare labels | mean tokens (this model’s tokenizer) | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| bare `Key: value` | 91.9 | 0.0 | 360 | — | (reference) | 475.1 | +0.0% |
| `bullet` | 91.4 | 0.0 | 360 | -0.6 | z=0.71 n.s. | 523.1 | +10.1% |
| `bold` | 91.7 | 0.0 | 360 | -0.3 | z=0.26 n.s. | 532.1 | +12.0% |
| `quoted` | 90.0 | 0.0 | 360 | -1.9 | z=1.81 p<0.10 | 517.3 | +8.9% |
| `equal` | 90.3 | 0.0 | 360 | -1.7 | z=1.60 n.s. | 475.1 | +0.0% |

_2B, lang=en, same keys, same values, same order, same questions_

| arm (punctuation of the line) | acc% | noans% | n | Δ vs bare labels (pp) | paired McNemar vs bare labels | mean tokens (this model’s tokenizer) | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| bare `Key: value` | 94.2 | 0.0 | 360 | — | (reference) | 519.8 | +0.0% |
| `bullet` | 92.5 | 0.0 | 360 | -1.7 | z=1.90 p<0.10 | 567.8 | +9.2% |
| `bold` | 93.1 | 0.0 | 360 | -1.1 | z=1.26 n.s. | 570.8 | +9.8% |
| `quoted` | 95.8 | 0.0 | 360 | +1.7 | z=1.73 p<0.10 | 609.3 | +17.2% |
| `equal` | 93.1 | 0.0 | 360 | -1.1 | z=1.63 n.s. | 519.8 | +0.0% |

_1B, lang=zh, same keys, same values, same order, same questions_

| arm (punctuation of the line) | acc% | noans% | n | Δ vs bare labels (pp) | paired McNemar vs bare labels | mean tokens (this model’s tokenizer) | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| bare `Key: value` | 24.4 | 66.7 | 360 | — | (reference) | 556.8 | +0.0% |
| `bullet` | 24.7 | 66.7 | 360 | +0.3 | z=1.00 n.s. | 604.8 | +8.6% |
| `bold` | 25.3 | 66.7 | 360 | +0.8 | z=1.73 p<0.10 | 574.8 | +3.2% |
| `ascii` | 20.6 | 70.8 | 360 | -3.9 | z=3.50 p<0.01 | 562.8 | +1.1% |

_2B, lang=zh, same keys, same values, same order, same questions_

| arm (punctuation of the line) | acc% | noans% | n | Δ vs bare labels (pp) | paired McNemar vs bare labels | mean tokens (this model’s tokenizer) | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| bare `Key: value` | 92.2 | 0.0 | 360 | — | (reference) | 606.9 | +0.0% |
| `bullet` | 91.9 | 0.0 | 360 | -0.3 | z=0.58 n.s. | 654.9 | +7.9% |
| `bold` | 90.8 | 0.0 | 360 | -1.4 | z=2.24 p<0.05 | 648.9 | +6.9% |
| `ascii` | 90.8 | 0.0 | 360 | -1.4 | z=2.24 p<0.05 | 606.9 | +0.0% |

_4B, lang=en, same keys, same values, same order, same questions_

| arm (punctuation of the line) | acc% | noans% | n | Δ vs bare labels (pp) | paired McNemar vs bare labels | mean tokens (this model’s tokenizer) | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| bare `Key: value` | 100.0 | 0.0 | 360 | — | (reference) | 519.8 | +0.0% |
| `bullet` | 100.0 | 0.0 | 360 | +0.0 | no discordant pairs | 567.8 | +9.2% |
| `bold` | 100.0 | 0.0 | 360 | +0.0 | no discordant pairs | 570.8 | +9.8% |
| `quoted` | 100.0 | 0.0 | 360 | +0.0 | no discordant pairs | 609.3 | +17.2% |
| `equal` | 100.0 | 0.0 | 360 | +0.0 | no discordant pairs | 519.8 | +0.0% |

_4B, lang=zh, same keys, same values, same order, same questions_

| arm (punctuation of the line) | acc% | noans% | n | Δ vs bare labels (pp) | paired McNemar vs bare labels | mean tokens (this model’s tokenizer) | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| bare `Key: value` | 90.0 | 0.0 | 360 | — | (reference) | 606.9 | +0.0% |
| `bullet` | 90.0 | 0.0 | 360 | +0.0 | no discordant pairs | 654.9 | +7.9% |
| `bold` | 90.0 | 0.0 | 360 | +0.0 | no discordant pairs | 648.9 | +6.9% |
| `ascii` | 90.0 | 0.0 | 360 | +0.0 | z=0.00 n.s. | 606.9 | +0.0% |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: 1B en = `bench/model-read/out/register-en-1b.jsonl` (sha `7514cb0db000`)<br>2B en = `bench/model-read/out/register-en-2b.jsonl` (sha `5538e07e1f90`)<br>1B zh = `bench/model-read/out/register-zh-1b.jsonl` (sha `dd20ed8fa650`)<br>2B zh = `bench/model-read/out/register-zh-2b.jsonl` (sha `3afc76a98fc8`)<br>4B en = `bench/model-read/out/register-en-4b.jsonl` (sha `a58c9d361736`)<br>4B zh = `bench/model-read/out/register-zh-4b.jsonl` (sha `43e8b9fb0c29`)
Note: the reference arm in every block is bare `Key: value` labels rendered by the same code path, collected in the same pass on the same server, so every Δ here is a within-pass paired contrast on question-level hits
Note: mean tokens are counted by `POST /tokenize` on the serving process, per model (`bench/model-read/token-cost.mts`), so a punctuation effect cannot be re-described as a length effect: at 1B the ASCII-colon arm costs MORE tokens (+1.1%) and scores 3.9 pp worse; at 2B it costs exactly the same number of tokens and still scores 1.4 pp worse
Note: `nobj_ascii` is the Chinese-only pair: full-width `：` (what Chinese text uses) against ASCII `:` (what code uses), keys and values untouched
Note: direction is not stable across tiers (quoted values cost 1.9 pp at 1B and gain 1.7 pp at 2B), which is why the paper states the one contrast that repeats in two tiers - the full-width colon - and treats the rest as small and sign-unstable
Note: the 4B blocks retire the axis rather than confirming it: English is at the ceiling (100.0 in every arm), while Chinese is not (90.0) and there the colon contrast that costs 3.9 pp at 1B and 1.4 pp at 2B is exactly 0.0 pp - the sensitivity disappears while failures are still available to be moved, so this is not a headroom artefact

<!-- END TABLE register -->

### 5.9 Punctuation at the edges of a value: a detail, priced once and set aside

A writer controls a handful of punctuation bytes - the separator, the gap behind it, the indent, the
bullet, whether a value is quoted - and none of them carries what a key name carries: `Capital: Berlin`,
`Capital： Berlin。` and `Capital Berlin` state one proposition. These arms therefore measure which
conventions a tier still depends on, not whether a mark makes a model understand a record; §5.2 measures
the axis that does. Twenty arms, ten per pass, three tiers, two languages; each arm is pinned by
construction (`serialization-arms.test.mts`) so that cutting its own mark out of the rendering returns the
baseline byte for byte. Table `punctuation` carries the contrasts; Appendix C carries the grids.

**Three shapes, repeated across both passes.** Movement is concentrated in the smallest tier: the range
across the ten arms of a pass is 7.5 pp (English) and 20.8 pp (Chinese) at 1B, 2.2-3.3 pp at 2B, and 0.0-0.6
pp at 4B. Most of the Chinese 1B movement is the answer channel, not comprehension: `noans%` (no usable
answer at all) goes 66.7 → 75.0 when the gap after `：` is deleted, while accuracy **among answered**
questions stays inside 63.3-80.0 (§5.4); the English baseline has `noans%` 0.0 and its terminator arms are
inert. And the signs reverse between tiers, so there is no mark to adopt: the whole block written in CJK
marks costs 4.4 pp (_p_<0.01) at 1B English and buys 2.2 pp (_p_<0.05) at 2B English; one character on the
line that _names the record_ costs 7.2 pp (_p_<0.01) at 1B Chinese and buys 1.1 pp (_p_<0.05) at 2B Chinese,
at **zero** token cost - at depth 1 that line is the only line that differs anywhere in the block. A line
that is scaffolding for the parser is not scaffolding for the model.

**Token counts are not the currency, and the cost of a mark belongs to the vocabulary.** Table
`token-forms` asks the serving tokenizer what each edge physically becomes: two trailing spaces **fuse with
the newline** into one token, so the arm that costs the English 1B 7.5 pp barely changes the count, while the
Chinese tight separator **deletes** a token and is the arm that fails. The same trailing stop costs +0.2% of
the prompt on the 1B vocabulary and +9.2% on the 2B one, which is why every cell here is reported next to
its own token column and never pooled across tiers.

**One contrast repeats in the same direction across tiers.** ASCII `:` inside CJK content costs 3.6 pp
(_p_<0.01) at 1B, is inside noise at 2B and closed at 4B; the full-width rendering costs 1.1% fewer tokens.
The reference implementation emits ASCII `:` and a space, and offers no separator option: the effect is
closed at every tier above the smallest.

<!-- BEGIN TABLE punctuation -->

**Punctuation of the reading prompt: one row per contrast, each paired against that model’s own baseline**

| what changes in the reading prompt | 1B en | 1B zh | 2B en | 2B zh | 4B en | 4B zh |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| every value line closed with a stop | −0.8 n.s. | +3.9 p<0.01 | −1.1 n.s. | −1.1 n.s. | +0.0 n.s. | +0.3 n.s. |
| no space after the separator | −0.6 n.s. | −8.3 p<0.01 | −1.4 n.s. | +0.0 n.s. | +0.0 n.s. | −0.3 n.s. |
| two spaces after the separator | −2.2 p<0.05 | +0.8 n.s. | −1.4 p<0.10 | +0.3 n.s. | +0.0 n.s. | −0.3 n.s. |
| one character on the line that names the record | +0.6 n.s. | −7.2 p<0.01 | +0.6 n.s. | +1.1 p<0.05 | +0.0 n.s. | +0.0 n.s. |
| the whole block in the other script’s marks | −4.4 p<0.01 | +0.3 n.s. | +2.2 p<0.05 | −0.3 n.s. | +0.0 n.s. | +0.3 n.s. |
| ASCII `:` in the field lines of CJK content | same bytes | −3.6 p<0.01 | same bytes | −0.3 n.s. | same bytes | +0.0 n.s. |

| range across the arms of the pass | 1B en | 1B zh | 2B en | 2B zh | 4B en | 4B zh |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| _range across the 10 value-edge arms (pp)_ | 7.5 | 20.8 | 2.2 | 2.5 | 0.0 | 0.6 |
| _range across the 10 register-coherence arms (pp)_ | 5.0 | 10.8 | 3.3 | 2.8 | 0.0 | 0.6 |

_Negative means the change costs accuracy. Every cell is a paired McNemar against that model’s own baseline in the same pass; — means the pass has no such arm or the two arms are the same bytes._

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: stop 1B en = `bench/model-read/out/stop-en-1b.jsonl` (sha `aa65157b7cfa`)<br>stop 1B zh = `bench/model-read/out/stop-zh-1b.jsonl` (sha `292a429e44c4`)<br>stop 2B en = `bench/model-read/out/stop-en-2b.jsonl` (sha `253e2fea93c5`)<br>stop 2B zh = `bench/model-read/out/stop-zh-2b.jsonl` (sha `83aca252bd96`)<br>stop 4B en = `bench/model-read/out/stop-en-4b.jsonl` (sha `f0f6f5c7803a`)<br>stop 4B zh = `bench/model-read/out/stop-zh-4b.jsonl` (sha `91a9175c6823`)<br>coherence 1B en = `bench/model-read/out/coher3-en-1b.jsonl` (sha `07dd4686c111`)<br>coherence 1B zh = `bench/model-read/out/coher3-zh-1b.jsonl` (sha `6d1fff5ee800`)<br>coherence 2B en = `bench/model-read/out/coher3-en-2b.jsonl` (sha `316975b299e6`)<br>coherence 2B zh = `bench/model-read/out/coher3-zh-2b.jsonl` (sha `3e9cdc071e08`)<br>coherence 4B en = `bench/model-read/out/coher3-en-4b.jsonl` (sha `84f0db104db2`)<br>coherence 4B zh = `bench/model-read/out/coher3-zh-4b.jsonl` (sha `ee3d30b85266`)
Note: the full grids behind these 30 cells are Tables `stop`, `coherence` and `token-forms`; the arms are pinned in `bench/model-read/serialization-arms.test.mts` so that cutting an arm’s own mark out returns the baseline byte for byte
Note: a byte-identical pair inside one pass differs by 0.0–0.3 pp, which is the floor under every cell here: smaller contrasts are reported as n.s., not ranked
Note: in the Chinese blocks at 1B most of the movement is the answer channel: `noans%` (no usable answer at all) moves 66.7 → 75.0 while accuracy among answered questions stays inside 63.3–80.0
Note: the reference implementation emits ASCII `:` and a space and offers no separator option; the last row is the only contrast whose sign repeats across tiers, and other rows of the same pass move the other way at the same tier

<!-- END TABLE punctuation -->

**A punctuation effect is a property of the scorer until the scorer has been checked against the
treatment.** The model mirrors the mark it read: after value lines ending in `！`, replies come back as
`Q1: 柏林！`. `bench/lib/answer-score.mts` strips trailing terminator marks before comparing, and its
substring fallback requires an expected value of at least three characters, which a two-character CJK value
can never satisfy. With a scorer that did not do both, the Chinese `！` arm measures 69.2 vs 91.1 at 2B
(_z_=8.47); with it, 89.2 vs 91.1 and n.s.

### 5.10 Delimiter punctuation, and the failure that looks like a bug in the prompt

Table `register` says decorating a label is cheap. Table `quoting` says delimiting a value is not - but
note the direction: what is expensive there is delimiting a value the model has to **write back**, and
§5.9 showed that marks at the edge of a value the model only reads move at most 12.5 pp, through the
answer channel. The two numbers answer different questions and must not be added. The
same sentence — one that itself contains quotation marks — asked for in five different ways, scores
between 98.5 and 0.0 on the 1B (98.5 for an indented block, 27.4 JSON-style, 19.3 unquoted on one line,
9.4 double-quoted, 0.0 single-quoted), while the 2B recovers at least 96.8 in every one of those forms.
The quoting forms ask the model to nest a delimiter inside the thing it delimits, and the field is then
dropped outright: 28 of 36 and 36 of 36 on the 1B.

A third failure channel shows up in the same cells: **degeneration**. Under the double-quoted form a
6-gram repeats up to 88 times in one reply; the reply never terminates, so nothing parses and every
field in the reply is lost at once. Counted with a stated rule (a whitespace 6-gram repeated four or
more times; the recorded corpus separates cleanly at 3 versus 4), degeneration appears on the 1B here and
never on the 2B — and in the constrained experiment of §5.7 it is what the placeholder-key grammar
triggered on 8 of 16 1B runs. This is the failure a practitioner "fixes" by changing one punctuation
mark: the token stream leaves an attractor, which is what the change removes. That is why the punctuation
that carries the _contract_ — a delimiter that has to survive the value coming back — moves the score by
tens of points, while punctuation that only decorates a label moves it by at most 1.9 pp (§5.8), and punctuation that only marks where a read-only
value ends moves it by at most 12.5 pp and only in the answer channel (§5.9).

One more caveat attached to the same table, and the sharpest one in this paper: the indented form is 98.5
under prompt version v7 and 0.0 under v7r on the 1B — a prompt revision we did not treat as an
experiment moved one cell across its entire range. Every column names its prompt version for exactly this
reason, and §6 states what a single-version write-side number can and cannot support.

<!-- BEGIN TABLE quoting -->

**Delimiter punctuation is load-bearing in a way label punctuation is not**

_exact-copy score of the long value (% of gold tokens recovered by the production reader), same content in every row, only the delimiter and the instruction differ_

| how the long value is asked for | 1B v7 | 2B v7 | 1B v8 | 2B v8 | 1B v7r | 2B v7r |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `Notice text: "<the notice>"` | 9.4 | 98.0 | — | — | — | — |
| `Notice text: '<the notice>'` | 0.0 | 96.8 | — | — | — | — |
| `"Notice text": "<the notice>"` | 27.4 | 100.0 | 86.3 | 100.0 | — | 98.5 |
| `Notice text:` then the block on the next lines | 98.5 | 98.7 | 80.6 | 100.0 | 0.0 | 99.5 |
| `Notice text: <the notice>` (no quotes at all) | 19.3 | 100.0 | 22.2 | 100.0 | — | 70.1 |

_what the failures look like on the 1B (v7): dropped fields, quote debris left inside the value, and degenerate runs (a 6-gram repeated ≥ 4 times, max repeat in that cell)_

| how the long value is asked for | dropped / 36 | quote debris | degenerate runs | max 6-gram repeat |
| :--- | ---: | ---: | ---: | ---: |
| `Notice text: "<the notice>"` | 28 / 36 | 0 | 1 | 88 |
| `Notice text: '<the notice>'` | 36 / 36 | 0 | 0 | 1 |
| `"Notice text": "<the notice>"` | 25 / 36 | 3 | 1 | 33 |
| `Notice text:` then the block on the next lines | 0 / 36 | 0 | 0 | 2 |
| `Notice text: <the notice>` (no quotes at all) | 9 / 36 | 0 | 0 | 2 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: 1B v7 = `bench/model-write/out/quote-1b-v7.jsonl` (sha `f331fb638fd0`)<br>1B v8 = `bench/model-write/out/quote-v8-1b.jsonl` (sha `89bd629f2700`)<br>1B v7r = `bench/model-write/out/quote-v7r-1b.jsonl` (sha `54086fd92803`)<br>2B v7 = `bench/model-write/out/quote-2b-v7.jsonl` (sha `75f8d972b684`)<br>2B v8 = `bench/model-write/out/quote-v8-2b.jsonl` (sha `cdca9bcca12d`)<br>2B v7r = `bench/model-write/out/quote-v7r-2b.jsonl` (sha `1f349032fd04`)
Note: the value is a sentence that CONTAINS quotation marks (three classes: single only, double only, both, 12 items each, n=36 per cell); the quoting forms therefore ask the model to nest a delimiter inside the thing it delimits, while `indent` and `oneline` do not
Note: `v7`, `v7r` and `v8` are successive prompt versions of the same design, not different models: the same form moves from 98.5 to 0.0 on the 1B between v7 and v7r, which is the single sharpest example of the prompt-version threat in §6 and the reason every column names its version
Note: degenerate runs are counted by `bench/lib/degeneration.mts` (a whitespace 6-gram repeated at least 4 times; the recorded corpus separates at 3 versus 4), never by eye; they occur only on the 1B in this probe and they cost every field in the reply at once
Note: scores are judge-free: token F1 between the value the production reader recovers and gold

<!-- END TABLE quoting -->

### 5.11 Indentation: how wide the margin is costs nothing; whether there is one is not

Table `indentation` renders the same payload with the same keys, values, order, nesting depth and line
punctuation, and changes only the whitespace that carries the nesting: flush left, 1 space, 2 spaces,
4 spaces, one tab, and YAML at a 2- and a 4-space margin. Stripping the margin makes the arms
byte-identical (asserted in `bench/model-read/serialization-arms.test.mts`), and `yaml_ind4` parses to
the same document under a third-party YAML parser and passes the YAML validity gate, so no cell here is
a content change wearing whitespace disguise.

Width is free. Across {1, 2, 4 spaces, tab} the largest deviation from the 2-space reference is 1.7 pp
at 1B in English and 2.8 pp at 2B, and 1.1 pp at both tiers in Chinese; the only comparison that reaches
significance in that set favours wider YAML at 2B (+2.8 pp, _p_<0.05). What makes YAML costlier at 1B is
not its margin: the 2-space and 4-space YAML arms score identically (83.3 and 83.3) while the
label-per-line layout at the same tier scores 88.9, a gap of 5.6 pp (_p_<0.05) that belongs to the layout
family and survives every margin width. Per-level cost does not order itself by width either: the
d7 − d1 column runs between −1.7 and −8.3 pp with no monotone relation to the margin, and each cell is
60 questions in one greedy pass, so we read that column only as "no ordering", not as a slope ranking.

Existence is not free, and it is language-dependent. Removing the margin entirely costs 10.6 pp in
Chinese at 1B (5.6 against 16.1, _p_<0.01) and 3.9 pp at 2B (_p_<0.01), while in English the same arm is
+1.1 pp and not significant. The direction against length is what makes that worth reading: the
flush-left rendering is _cheaper_ to tokenise (−18.2% tokens at 1B Chinese, −18.8% at 2B) and it is the
one that fails, so no token-budget story explains it. The Chinese 1B block also sits at 16.1 in the
reference arm — a struggling model — so the −10.6 pp there is a change in what a model that is already
failing most of the task manages to bind, not a claim about capable models in Chinese.

At 4B every margin arm is at 100.0: the axis is absent at that tier, as punctuation was. A pilot pass of
the same arms on a shorter payload shape (`--records 1`, kept in the artifact) put the 1B model at the
ceiling in every arm; it is recorded as a warning about what "saturated" means, not used as a result.

<!-- BEGIN TABLE indentation -->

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

<!-- END TABLE indentation -->

### 5.12 Ragged indentation: the model reads it, the model normalises it, the reader loses the field

A document whose siblings disagree about the margin — one field at two spaces, the next at three, a
third at four, some at tabs — is the kind of thing a hand-edited file and a merge conflict produce
daily. Table `indent-fidelity` measures three separate things about it, because conflating them is
where this kind of claim usually goes wrong: what a model _reads_, what a model _re-emits_, and what
the two implementations of this specification _return_.

**Reading it costs nothing.** The margin agreement of the payload (uniform tab, a child one space
deeper than its siblings, a child shallower than its parent, siblings alternating two spaces and a
tab) is invisible to the model: at 1B in English all five arms answer 88.9% of the questions
correctly, and the largest movement anywhere in the four blocks is 5.0 pp, which appears as a _gain_
in the hardest block (1B, Chinese, reference arm at 16.1%) and is not stable across tiers. Models do
not need the margin to be consistent to answer questions about the content.

**Copying it is where the tiers part company, in the wrong direction.** Asked to re-emit a 9-line
block exactly, neither tier is a reliable copier: the canonical margin is reproduced byte-for-byte 3
of 4 times at 1B and 2 of 4 at 2B. What matters more is what they do to an inconsistent margin. No
model in either tier ever _invented_ a ragged margin where the block had one (0 of 4 in every
layout), so ragged input is something a renderer, a hand edit or a merge produces, not something a
model produces from clean input. And on the mixed tab/space block the two tiers do opposite things:
the 2B reproduces it faithfully (4 of 4 byte-exact) so the document's own ceiling passes straight
through to the reader, while the 1B re-indents it (1 of 4 exact) and recovers 58.3 of its leaves
against a 33.3 ceiling. The larger model is the more faithful one, and faithfulness to a document
nobody can parse is the worse outcome. A prompt demanding verbatim reproduction would have made the
smaller model worse and left the larger one unchanged.

**And the ceiling is the reader's, not the model's.** The ceiling column in Table `indent-fidelity`
has no model in it: the recorded block is handed to the reference reader directly. The reference
reader tolerates uneven-but-coherent margins — three spaces, a uniform tab, a child one space deeper,
a child shallower than its parent, all at a 100.0 ceiling — and fails where the nesting _cue_ is
damaged rather than inconsistent: no margin at all (50.0) and mixed tab/space siblings (33.3). The
sign of the gap column then says who did what: at 1B every layout loses leaves against its own
ceiling, from −4.2 on the canonical margin to −12.5 on the uniform-tab one, and at 2B the losses
appear on the canonical and three-space margins (−16.7 and −8.3) while the ragged arms land exactly
on the ceiling. So the largest single number in this experiment is not a model effect at all: it is the
66.7 points of a 100-point field that the reader cannot rebuild from a mixed-margin block, whose own
ceiling is 33.3 — a specification hole, not a model hole.

**The reading end has no agreed answer.** The same documents are in the conformance corpus now
(`packages/nobj-conformance/cases/90-indentation.json`, one graded control and five probes). They are
**probes, not judged**: the specification says nesting is defined by indentation and never says what
an indentation unit is or whether siblings must agree, and the two implementations answer in three
different ways. With a sibling one space deeper, the reference reader returns `{"Outer":{"A":1}}` —
the field is gone with no error raised — while the Python core returns `{"Outer":{"A":1,"B":2}}`.
With a two-space sibling and a tab sibling, the Python core puts the field at the **top level** and
turns the integer into a **string**. With tabs at both levels, the reference reader nests correctly and
the Python core loses the **parent object** entirely. The root cause is arithmetic, not intent: the
reference implementation counts characters (a tab is one unit), the Python core strips spaces only (a
tab counts as zero). This is tracked as an open disagreement (`conformance/ISSUES.md` I-38) with the
three candidate rulings written down, and it is **not adjudicated** — choosing one changes what the
second implementation must do, so the ruling has to precede the code.

<!-- BEGIN TABLE indent-fidelity -->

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

<!-- END TABLE indent-fidelity -->

## 6 Threats to validity — what these numbers do not support

**A punctuation direction is a property of a model, not of a language.** The crossed design of Table
`coherence` measures the same byte change at two adjacent tiers and gets opposite signs (+3.1 pp and
−0.3 pp for one separator in English, +1.1 pp and −7.2 pp for one character on the record wrapper in
Chinese). Read every punctuation cell as a
paired comparison inside one model, which is how the tables state them; do not read a "full-width penalty"
or an "ASCII benefit" across tiers.

- **Tiers.** Four locally quantized checkpoints, all small. The capability-gating result is measured,
  not extrapolated: the largest checkpoint in the study is 4B, and what bounds the memorisation
  explanation is the no-message control (Table `controls`), not a bigger model. The practical
  consequence is scoped to the small/local tier where most of this reader-tolerance work is needed.
- **Two families, four checkpoints; what gates the axis is capability, not size.** The 1B checkpoint is
  MiniCPM5 and the 0.8B, 2B and 4B checkpoints are Qwen3.5, so the crossover first reported here moved
  family and size together. The 0.8B pass closes that inside one family (the format spread runs
  5.9 → 4.4 → 0.0 pp) and at the same time forbids reading the result as a parameter curve: a
  checkpoint with fewer parameters than another family's sits higher on this corpus and is less
  format-sensitive than it. The claim is stated against measured accuracy for that reason. Two things
  remain unlicensed: any curve over parameter count (four checkpoints, two families, all small, all
  locally quantized), and any statement about a checkpoint this artifact did not run. What every table
  does rest on is unchanged: each McNemar compares two arms inside one run of one checkpoint.
- **Constrained decoding is measured, but thinly.** §5.7 added the arm a reviewer would ask for, and it
  says the expected thing about structure. What it is not: a decoder comparison. One greedy pass, 16
  replies per condition per model, one grammar engine, one record family, a schema we typed by hand. It
  supports exactly one inference — the naming and scale effects are not artifacts of letting the model
  write freely — and nothing about which grammar engine or decoding strategy is better. Our numbers still
  may not be read as "tolerant parsing beats constrained decoding": the ladder is priced on bytes no
  grammar produced, because that is what an integration receives from a model it does not control.
- **One corpus family.** A country-dossier family in two languages, with counterfactual values. It is
  chosen to make reading necessary and scoring exact. It does not cover dialogue, code, tables, or
  long documents.
- **The write side is narrower than the read side.** The ladder runs over 8 output groups per model
  (one record, 8 tasks, 4 writing instructions, 2 corpus variants) and two models. Its recall numbers
  are exact — every rung re-reads the same bytes — but its statistics have eight groups to stand on,
  which is why the paper claims the first rung and not the ladder's every step.
- **Prompt-version sensitivity.** A wording change can move a single cell by an enormous amount in the
  write-side probes; prompt text is versioned into every row and the ledger of versions and what each
  measured is published. Any single-version write-side number quoted without its version is not
  evidence.
- **Cross-run columns.** The wording table compares columns collected in separate passes of the same
  design; pairing is done question-by-question across runs, and so is the 1B rare-word extension.
  Neither those columns nor the key-name-versus-format magnitudes come from one factorial run. The
  pre-provenance runs in Appendix A also do not carry the server configuration in their rows (the
  manifest prints what each run recorded): the 1B format grid and the original 1B key-name pass differ
  in checkpoint build and, by file name, in inference backend, so comparisons _between_ those two
  tables remain indicative. The key-name effect itself has since been replayed on a second backend
  (Table `keyname-1b-cpu`), so the paper's largest read-side claim does not rest on one serving
  stack; the format grid has not been replayed, and the collector now stamps the serving process it
  talked to, so the gap cannot recur silently but does not close retroactively.
- **Specification is still open in two places** that touch ladder rungs (§2), and one of the ladder
  rungs measures a rule we deliberately did not adopt. Criteria coverage across implementations is
  partial (Table `criteria`), so "independently implemented" applies to the minimal profile, not to
  the tolerant profile.
- **Scorer sensitivity.** The scorer has been wrong three times in this project's history
  (numeral/unit equivalence, treating a restated question as an answer, first-match extraction). Each
  fix was replayed over recorded bytes and changed published numbers; that history is why the scorer
  is a single implementation and why replay is a first-class command.

## 7 Design rules that came out of measurement

Stated as things an author of a schema-to-text mapping can check cheaply:

1. A field label must carry meaning that appears in the model's language. Placeholders and counters
   are the single worst choice measured, and the penalty is the one that survives scaling. This is not
   only prompt hygiene: a grammar that emits the placeholders in place of the model still pays it (Table
   `constrained`), because schema keys are instructions either way. On the writing side that means the
   label you emit is a decision, not a passthrough: the package writer takes it from the schema
   property's `name` under `full` and from the canonical key under `core-0.1` (§2.1).
2. Do not abbreviate to save tokens; the saving is small and the cost is not zero at any tier.
3. Prefer a descriptive compound over a rare synonym: formation rarity is free, vocabulary rarity is
   not, and the two are separable only if you count tokens (Table `representation-cost`).
4. Put answer-format instructions in the system prompt once. Repeating them per question is a
   negative intervention in every naming arm we measured.
5. Do not trust a single decode block, and do not trust a single backend at the small tier.
6. Expect the answer protocol to fail before comprehension does; log "no usable answer" separately,
   or you will attribute a protocol failure to a format.
7. Treat punctuation as a detail and name things first. The mark between a label and its value carries a
   **slot**, not the relation: `Capital: Berlin` and `Capital Berlin` are one proposition, so the readable
   rendering is the one whose name says what the value is (§5.2 - and the NObj writer takes that label
   from a schema property's `name` under `full` and from the canonical key under `core-0.1`, which is a
   re-readability trade rather than a default, §2.1). Of the bytes a serializer does control, the only contrast
   that repeated in the same direction at every tier is ASCII `:` inside CJK content: 3.6 pp at 1B,
   inside noise at 2B, closed at 4B, with the full-width rendering also 1.1% cheaper. Keep the gap after
   the separator (deleting the space after `：` costs a Chinese 1B 8.3 pp _while saving 7.8% of its
   tokens_), and expect a terminator at the end of a value line to buy the answer channel rather than
   comprehension (Table `punctuation`; the grids are Appendix C). Do not turn any of it into a
   mark-selection rule: a full-width mark inside English content is worth 0.3 pp (n.s.) one character at a
   time and 4.4 pp as a whole block, and one character on the line that names a record costs 7.2 pp at 1B
   and buys 1.1 pp at 2B. Re-measure on the tier you ship.
8. Do not wrap a long value in quotes when the value can itself contain quotes: give it a block, or a
   delimiter that cannot occur inside it (Table `quoting`). And count degenerate output separately from
   parse failures — a looping reply loses every field at once, and a parse-rate table records it as one
   bad row.
9. Do not treat a model as a layout-preserving copier, and do not trust a reader with an ambiguous
   margin. Neither tier reproduces a bad document reliably, and the tier that reproduces the mixed
   arm most reliably (4 of 4 byte-exact at 2B) is the one whose data comes back worst, because the
   document itself yields only 33.3 of its leaves to the reader — while the 1B re-indents the same
   block and recovers 58.3 (Table `indent-fidelity`). So: emit the margin from a renderer rather than
   typing it; do not demand verbatim reproduction of a layout you have not validated; and if your
   specification allows indentation, say what an indentation unit is and what "siblings disagree"
   means, because two implementations of this one specification currently return a dropped field, a
   top-level string and a lost parent object for the same bytes (`conformance/ISSUES.md` I-38).
10. Keep an indent; do not tune its width. 1, 2 and 4 spaces and a tab are interchangeable within noise
    at every tier we ran, while removing the margin is the treatment that hurts, and it hurts in the
    language where the label channel is already hardest — even though it saves up to 18.8% of the tokens
    (Table `indentation`). If a renderer's indent style is configurable, spend the decision on the layout
    family (Table `formats-by-scale`), the key names (§5.2) and the language's punctuation (§5.8, §5.9),
    not on the margin.

## 8 Artifact and reproducibility

Every table above is regenerated by one command from recorded inputs; the tables carry the file
fingerprints of the runs they were computed from. Capture-time provenance is enforced, not

That enforcement has teeth, and it has already bitten an operator rather than a model: the model a
serving process reports is now checked against the model the run file claims, and a mismatch stops the
collection before a row is written. The first time it fired, the mismatch was a server still holding a
port, not a result; the affected probe rows were re-collected, and Table `runs` records what the serving process reported.
recommended: a collector refuses to call a model when the implementation, the scorer or the criteria
package has uncommitted changes, and each stored row records the commit and fingerprints of the code
that produced it (Table `runs` shows which recorded runs predate that rule and are therefore
citable only by file fingerprint plus protocol text). Reports refuse stale or duplicated envelopes,
and a documentation gate fails if a hand-copied count appears where a generated one belongs.

The artifact contains: the reader, the writer and the adjustment they share, with their test suites
(including the round-trip property and the arm-renderer distance of §2.1 and §3.1); the criteria package
(corpus, profiles, option
domains, report generator, and an independent second implementation of the minimal profile); the
read-side and write-side collectors and analysts; the ladder generator and its tests; the YAML
validity gate; the leak control; and the retired probes, kept so that a failed instrument is not
silently rebuilt.

Why the licensing is permissive, stated plainly because it affects how the numbers should be read: the
code is Apache-2.0 and this text is CC BY 4.0, and the publication is the point. A format contract, an
answer protocol and a measurement ladder are the kind of construct that is cheap to reinvent and
expensive to be later accused of inventing (§2.1 states what this artifact puts forward as a coupling and
what it treats as inherited practice, so this paragraph is not a novelty claim). Publishing the
specification, the instruments and the
negative results (including the two open disagreements this specification has not yet settled, `I-11`
and `I-32`) puts them in the public record before anyone else can enclose them, and the Apache patent
grant plus its termination clause is what makes downstream use safe in both directions. Nothing here is
typed as an endorsement of permissive licensing as a business strategy; it is a statement of what this
artifact is, so that a reader knows the measurements were not made behind an exclusivity claim.

## 9 Related work, and where the boundary sits

Output-format sensitivity in extraction and SLU is established and contested at the same time:
measured swings of tens of F1 points across JSON/XML/key-value renderings
([Format Matters, LREC 2026]; [Lost in Formatting, EACL 2026]; [LLMs Are Biased Towards Output
Formats!, arXiv 2408.08656]), and a corresponding literature arguing that restricting output to
structured formats costs reasoning ([Let Me Speak Freely?, arXiv 2408.02442]). Recent large-scale
context-engineering studies report that format does _not_ move aggregate accuracy at frontier tiers
([Structured Context Engineering for File-Native Agentic Systems, arXiv 2602.05447]), and dedicated
metrics for wrapper/format sensitivity now exist ([Format Sensitivity Index, arXiv 2607.09665]). Our
contribution to this line is not another format ranking but the decomposition plus the tier
conditioning: we show which sub-treatment of a format bundle survives scaling and which disappears,
and we hold the bundle's layout fixed while varying labels, which format rankings cannot do. Asking that
decomposition question with a factorial design is not new either — structure levels crossed with schema
semantics levels in text-to-SQL is exactly that ([Disentangling Structure and Semantics, arXiv
2608.20356]) — but its arms are schema text inside a prompt rather than a rendering at the read boundary,
and its outcome is one execution score rather than a naming spread that has to reproduce on a second
serving stack.

A recent family of papers puts the same aggregate observation under one word — a _format tax_ or
_structure tax_ paid for asking for structure at all ([Structure Tax, arXiv 2610.12056]; [The Format
Tax, arXiv 2604.03616]; [Capacity, Not Format, arXiv 2606.09410]) — and neighbouring work reports that
the measured failure mode, not only the score, moves with the evaluation format at fixed model
capability ([Evaluation format shapes triage failure, arXiv 2603.11413]) and that robustness has to be
perturbed across formats _and_ languages ([arXiv 2601.06341]). §5.1 is the small-model end of that
argument and agrees with its aggregate null. Where this paper parts company with the tax framing is
that the tax is not one number: the bundle separates into parts that retire at different tiers, and the
part that survives — field naming — is not the part those papers price. On the reader side, parsing
failures at the model-harness boundary are a documented bug class in deployed agents
([agent-reactive bugs at the model-harness boundary, arXiv 2607.15684]), which is the engineering
reason a tolerance ladder exists at all; that split is already a published pair of metrics — strict
parsing against post-canonicalization scoring, with a learned verifier and an abstention policy on top
([PromptPort, arXiv 2601.06151]) — and the ladder here is the deterministic, specification-defined
version of it: rungs one at a time, no verifier, no model in the read path. Two nearer neighbours belong
in that sentence: relaxed parsing of malformed LLM JSON was published as a defensive publication
([TD Commons, dpubs_series/8721, 2025-10-15]), and the staged form of the same ladder — tolerant lexer,
schema-guided coercion, validator feedback, on models from 360M to 1.5B — is measured in a 2026 preprint
([Self-Healing JSON Generation in Small Language Models, DOI 10.21203/rs.3.rs-11641294/v1]) whose
conditions are pipeline stages of one pipeline scored as one validity rate. The per-rung, per-case form,
priced against a written profile and against an independently written grader, is where this ladder sits
apart; a failure taxonomy published that same month argues against single validity rates on the same
grounds ([Why Does Structured Output Fail?, arXiv 2610.33949]). The nearest write-side
neighbour reports schema-constrained agents whose output parses and is still semantically wrong
([When JSON Is Not Enough, arXiv 2607.18261]), which is the hazard our schema-less JSON-mode row
measures at 1B. That gap now has a controlled study of its own — a validity check that stays perfect
while the extracted content drifts into another representation ([The Validity–Fidelity Gap, Findings of
AACL 2026, `2026.findings-aacl.107`]) — and that is the failure mode the criteria report counts case by
case instead of as a rate. There is also an active notation-design line — an LLM-native markup language and a
post-training companion ([LLMON, arXiv 2603.22519]; [Post-Training LLMs with LLMON, arXiv 2610.38120]),
and a columnar notation that declares each field name once and puts the hierarchy in indentation
([ONTO, arXiv 2604.17512]), which is structurally the nearest published neighbour to the notation §2.1
names. That line prices tokens and asserts comprehension holds; this paper measures comprehension one
sub-treatment at a time and finds the assertion is exactly what has to be earned: one layout moves
**47.8 pp** across its naming arms at a single checkpoint (Table `keyname-08b`), and two of those arms
have the same token count and still differ (Table `representation-cost`). This paper deliberately does
not join the design line: no table here ranks notations (§2.1), and nothing here trains a model.

Schema keys as carriers of instruction, and constrained decoding as a compliance mechanism, are
active: schema-key wording acts as an instruction channel under constrained decoding
([arXiv 2604.14862, AACL 2026]); constrained decoding removes structural failures in small models
while leaving a scale-dependent semantic gap ([arXiv 2609.23742]); schema compliance is benchmarked
directly ([JSONSchemaBench, arXiv 2501.10868; The Structured Output Benchmark, arXiv 2604.25359]),
including comparisons of alternative notations under constrained decoding
([TOON vs JSON, arXiv 2603.03306]). We do not compete with those studies on their terms. §5.7 runs a grammar-constrained arm
and reports what it removes — every structure failure the ladder is priced on — and what it leaves: the
naming effect, and the read path. The ladder itself is then priced on bytes no grammar produced, which is
what an integration receives from a model it does not control. That literature finds schema-key wording
acting as an instruction channel under constrained decoding; §5.7 sees the same channel from the writing
side with no judge and no preference signal, and finds it capability-gated in the same direction we
measure on the read side.

The hostile-construct arm rests on documented specification behaviour rather than folklore: the YAML
1.1 → 1.2 core-schema change (bare `yes`/`no`/`on` stop being booleans; octal requires a `0o`
prefix), and the long tail of parser disagreement about it ([YAML 1.2.2 change log]; [go-yaml #214]).
Conformance corpora for data-interchange syntax are an old and effective tradition (JSON test suites
for browsers, W3C/JSON Schema test collections), and differential testing against a second
implementation is standard practice for parsers and protocols — including work that tests the
specification alongside the engines ([JEST, arXiv 2102.07498]) and work that drives the comparison from
the specification text itself ([DiffSpec, arXiv 2410.04249]). The criteria package here follows that
pattern; the addition is that its second implementation is also used as a probe for over-fitting to the
reference code.

### References

Each entry names what this paper takes from it, because a related-work list that does not say what was
used cannot be checked by a reader.

1. Do Xuan Long, Ngoc-Hai Nguyen, Tiviatis Sim, et al. _LLMs Are Biased Towards Output Formats!
   Systematically Evaluating and Mitigating Output Format Bias of LLMs._ arXiv 2408.08656; NAACL 2025
   (`2025.naacl-long.15`). — the format-bias metric and the ranking framing §1 argues is unstable.
2. Z. R. Tam, C.-K. Wu, Y.-L. Tsai, et al. _Let Me Speak Freely? A Study on the Impact of Format
   Restrictions on Performance of Large Language Models._ arXiv 2408.02442. — the cost side of
   restricting output, which §5.7 does not dispute.
3. P. Lepagnol, S. Ghannay, T. Gerald, C. Servan, S. Rosset. _Format Matters: A Critical Evaluation of
   Output Formats for Prompting LLMs in SLU and NER._ LREC 2026 (`2026.lrec-1.593`). — measured swings
   across JSON / XML / inline key-values on SLU and NER; the tier-conditioned reading in §1.
4. R. Ravikumar, N. Ibrahim, R. Batista-Navarro. _Lost in Formatting: How Output Formats Skew LLM
   Performance on Information Extraction._ EACL 2026. — format skew on information extraction with
   otherwise fixed prompts.
5. D. McMillan. _Structured Context Engineering for File-Native Agentic Systems: Evaluating Schema
   Accuracy, Format Effectiveness, and Multi-File Navigation at Scale._ arXiv 2602.05447. — the
   frontier-tier null on aggregate accuracy that the capability-gating claim has to explain.
6. D. P. Mehta. _Format Sensitivity Index: Token-Controlled Prompt Wrapper Robustness and Schema
   Compliance in LLM Benchmarking._ arXiv 2607.09665. — token-controlled wrapper comparisons; the reason
   every sensitivity table here carries its own token column rather than a footnote about length.
7. Y. Le, et al. _Schema-Key Wording as an Instruction Channel in Structured Generation under
   Constrained Decoding._ arXiv 2604.14862; AACL 2026 (`2026.aacl-long.116`). — the naming channel under
   constraints; §5.7 and design rule 1 engage it directly.
8. A. Chavan. _Constrained Decoding Eliminates Structural Failures in Small LLMs but Reveals a
   Scale-Dependent Semantic Gap._ arXiv 2609.23742. — an independent report of the same shape §5.7
   measures: grammar fixes structure, not meaning, and the residue is scale-dependent.
9. S. Geng, H. Cooper, M. Moskal, et al. _JSONSchemaBench: A Rigorous Benchmark of Structured Outputs
   for Language Models._ arXiv 2501.10868. — the conformance-testing tradition the criteria package
   follows, and the decoder guarantee this paper deliberately does not compete with.
10. A. K. Singh, H. V. Khurdula, Y. D. Khemlani. _The Structured Output Benchmark: A Multi-Source
    Benchmark for Evaluating Structured Output Quality in Large Language Models._ arXiv 2604.25359. —
    schema compliance and faithfulness as separate metrics; our ladder is a statement about the reader,
    not about model quality.
11. M. Schall, G. de Melo. _Token-Oriented Object Notation vs JSON: A Benchmark of Plain and Constrained
    Decoding Generation._ arXiv 2603.03306. — notation comparison under constrained decoding, including
    the fixed instructional overhead a non-standard notation has to amortise.
12. _YAML Ain't Markup Language (YAML) revision 1.2.2_ and its specification change log
    (<https://yaml.org/spec/1.2.2/ext/changes/>); go-yaml issue #214, _Boolean support inconsistent with
    the YAML 1.2 spec_ (<https://github.com/go-yaml/yaml/issues/214>). — the documented core-schema change
    and the long tail of parser disagreement that the hostile-construct arm rests on.
13. V. Kumar, K. Kanishka, B. Mandora. _Structure Tax: How Structured Output Affects LLM Performance._
    arXiv 2610.12056. — the aggregate penalty for asking for structure, which §5.1 reads as a bundle
    whose parts have different tier behaviour.
14. I. Y. Lee, L. D'Antoni, T. Berg-Kirkpatrick. _The Format Tax._ arXiv 2604.03616. — the same aggregate
    null this paper measures at 4B; the decomposition is the contribution, not the null.
15. H. Fan. _Capacity, Not Format: Rethinking Structured Reasoning Failures._ arXiv 2606.09410. — the
    capacity-over-format thesis; §5.2 is the case where a format sub-treatment survives the capacity
    axis, so the split is not clean.
16. D. Fraile Navarro, J. Sheng, F. Magrabi. _Evaluation Format, Not Only Model Capability, Shapes
    Measured Triage Failure in Consumer Health AI._ arXiv 2603.11413. — the instrument changes which
    failure mode is measured at fixed capability, the same distinction §5.4 draws between the two
    channels.
17. T. Bogavelli, O. Bamgbose, G. Gauthier Melançon, et al. _Evaluating Robustness of Large Language
    Models in Enterprise Applications: Benchmarks for Perturbation Consistency Across Formats and
    Languages._ arXiv 2601.06341. — the reason every arm here is reported in two languages, and why the
    margin result of §5.11 is stated as language-dependent.
18. J. Chen, S. Chen, H. Zhu, et al. _Understanding Agent-Reactive Bugs at the Model-Harness Boundary:
    An Empirical Study of LLM Agent Issue Reports._ arXiv 2607.15684. — evidence that reader-side
    parsing failures at the boundary are a reported bug class in deployed systems; the engineering
    motivation for pricing tolerance instead of assuming it.
19. Y. Li. _When JSON Is Not Enough: Semantic Reliability of Schema-Constrained LLM Ordering Agents._
    arXiv 2607.18261. — output that parses and is still wrong; the published statement of the
    schema-less JSON-mode hazard that §5.7 measures.
20. M. Hind, B. Shbita, B. Wu, et al. _LLMON: An LLM-Native Markup Language to Leverage Structure and
    Semantics at the LLM Interface._ arXiv 2603.22519.
21. B. Shbita, M. Hind, C. DeLuca, et al. _Post-Training Large Language Models with LLMON._ arXiv
    2610.38120. — together, the notation-design and training line §2.1 states this paper does not enter:
    no arm here proposes a notation for its own sake, and no arm changes weights.
22. H. Deekeswar. _ONTO: A Token-Efficient Columnar Notation for LLM Input Optimization._ arXiv
    2604.17512. — a notation that declares field names once and carries hierarchy in indentation, which
    is where a reader will look for the comparison with §2.1; its evaluation is token count plus an
    aggregate accuracy check, which is the pairing this paper argues is not enough to rank anything.
23. V. Kotte. _PromptPort: A Reliability Layer for Cross-Model Structured Extraction._ arXiv
    2601.06151. — strict-parsing and post-repair scores published as a pair (its ROS/CSS), the shape §5.5
    prices one deterministic rung at a time; its repair layer uses a learned verifier, which the ladder
    deliberately does not.
24. J. Liu. _Bad Schemas could break your LLM Structured Outputs._ Instructor blog, 2024-09-26. — field
    naming as an ordinary tuning knob, reported years before this artifact; the reason §2.1 claims the
    measurement of the naming channel and never the effect itself.
25. K. Luoma, A. Kumar. _SNAILS: Schema Naming Assessments for Improved LLM-Based SQL Inference._ SIGMOD 2025. — schema identifier "naturalness" as a measured, statistically significant design variable; the
    oldest naming-as-treatment evidence in the screen.
26. _Variable Naming Impact on AI Code Completion: An Empirical Study._ Preprint, DOI
    10.21203/rs.3.rs-7180885/v1, 2025. — naming schemes (descriptive, minimal, obfuscated, case
    conventions) measured as treatments against one model; the same design idea in a different task.
27. S.-Y. Lin. _Your Prompt Is Not the Only Prompt: How Much Do LLMs Weight Structured-Output Schema
    Descriptions?_ arXiv 2608.08254. — the schema described as a second instruction channel, and prompts
    and schemas argued to be one instruction surface; the placement-side companion to entry 7.
28. F. Fang. _A Relaxed Parsing Method for Correcting Malformed JavaScript Object Notation from Language
    Models._ Technical Disclosure Commons, Defensive Publications Series 8721, 2025-10-15. — a tolerant
    reader for LLM output already defensive-published before this manuscript; the reason the reader side
    of §5.5 is framed as measurement, not as technique.
29. A. Abdelrahman. _Self-Healing JSON Generation in Small Language Models: A Systematic Evaluation of
    Syntax Repair, Schema Coercion, and Validator Feedback._ Preprint, DOI 10.21203/rs.3.rs-11641294/v1,
    2026-11. — the staged ladder on 360M–1.5B models, scored as cumulative pipeline stages against schema
    validity; the nearest neighbour to §5.5, and the reason the ladder claim is stated as per-rung
    specification options with per-case harm accounting.
30. _lightning-yaml_ `ParseOptions.strict`, live API documentation. — tolerance as a documented boolean on
    a spec-anchored parser, with the semantics that a lenient mode accepts more input without changing how
    valid input is read; the closest shipped statement of the rung semantics §5.5 assumes.
31. `llm-output-parser` 0.2.0 `ParseOptions` (`allow_code_fences`, `strip_think_tags`,
    `max_repair_attempts`), docs.rs. — tolerance switches as a public reader surface; defaults rather than
    profiles, and unmeasured.
32. J. Park, S. An, D. Youn, S. Ryu, et al. _JEST: N+1-Version Differential Testing of Both JavaScript
    Engines and Specification._ arXiv 2102.07498; ICSE 2021. — the specification tested alongside its
    implementations, which is the tradition the criteria package inherits.
33. N. Rao, E. Gilbert, et al. _DiffSpec: Differential Testing with LLMs using Natural Language
    Specifications and Code Artifacts._ arXiv 2410.04249. — driving a differential comparison from the
    specification text, which is how the second implementation of §5.5 was written.
34. D. Y. Su, S. Y. Su, Q. Sun, et al. _Disentangling Structure and Semantics: How Schema Representation
    Affects LLM-Based SQL Generation._ arXiv 2608.20356. — a factorial crossing of structure and schema
    semantics, motivated by prior work studying each axis alone: the decomposition question asked in
    another setting, and the closest methodological neighbour to §5.1's arm design.
35. Z. Yang, Y. Hou, et al. _Accuracy Hides How Language Models Fail: Measuring Failure States Under
    Matched Output Budgets._ arXiv 2607.24268. — execution evidence (termination, answer exposure,
    parseability) scored as a layer below correctness; the published form of the `noans%` against
    `acc|ans` split §3.3 and §5.4 rely on.
36. G. Srinath Seetha Ram, A. Vasudevan, R. Elavazhagan. _The Validity–Fidelity Gap: A Controlled Study of
    Representation Drift in Structured Extraction Under Redundant Contexts._ Findings of AACL 2026
    (`2026.findings-aacl.107`). — a validity check that stays perfect while content degrades; the
    controlled version of the write-side hazard §5.7 measures with its schema-less JSON-mode row.
37. A. Verma, et al. _Why Does Structured Output Fail? An Empirical Study of Prompt-Enforced Pydantic
    Schemas Across Nine LLMs._ arXiv 2610.33949. — the case against summarising reliability as one
    validity rate, which is the case the per-case ladder report makes structurally.
38. K.-H. Wu Lu, Y. A. Setiawan, et al. _No Hindsight for LLM Fact-Checkers: Measuring Leakage Channels in
    Misinformation Detection._ arXiv 2610.04888. — a two-pass control that masks the entities a model
    could recall an answer from, with the wording and structure intact: the same shape as the no-message
    control in Table `controls`.
39. _@isdk/json-repair_ 0.1.1 / 0.1.2 / 0.1.3 / 0.2.0, published by this paper's authors:
    <https://github.com/isdk/json-repair.js> (first commit 2026-01-30) and npm publish times
    2026-01-30T02:18:35Z, 2026-01-30T10:19:08Z, 2026-11-30T23:19:07Z and 2026-12-01T11:12:32Z,
    MIT-licensed.
    — a **self-disclosure**, cited so the manuscript does not quietly claim what it already published:
    schema-guided repair with key matching across case and separators, declared-key value boundaries
    including unquoted multi-word keys, coercion to the declared type that keeps leading zeros, and
    keep/remove for undeclared keys. From `0.2.0` it also locates JSON inside prose and reads a record as
    one item of a declared list by default, which is why §4 states what the ladder relies on. §4 says
    which rung calls it, which release that rung means, and what stays independent of it.

Identifiers, venues and titles were re-checked against arXiv, ACL Anthology, LREC proceedings and
yaml.org on 2026-11-29 and, for entries 13-23, on 2026-11-30 (arXiv API, `id_list` lookup). Entries 24-38
were checked on 2026-12-01, against the arXiv API (`id_list` and `search_query`), doi.org, ACL Anthology
(including the article PDF for the entry 36 author list, which the search index had wrong for entry 35),
docs.rs and the TD Commons abstract page; entry 39 was checked against the local repository's commit and
tag dates and against the npm registry. The full screen, its queries and its negative results are in
`PRIOR-ART-2026-12-01.md`. Two entries are index-verified rather than page-verified: entry 24 (the site
returns 404 to non-browser clients, so the date and figures come from the site's own archive and category
listings) and entry 26 (date from the index). Adjacent work whose identifier could not be re-verified is
not cited, including one item in the project's own reading notes.

## Appendix A — Run manifest

Table `runs` names every recorded run cited above, with its model, language, condition, decode
blocks, payload count, fingerprint, and whether it carries capture-time provenance.

## Appendix B — Tables

<!-- BEGIN TABLE formats-by-scale -->

**The format axis tracks measured capability, not parameters: 23.3 pp at MiniCPM5-1B, 5.9 pp at Qwen3.5-0.8B, 0.0 pp at Qwen3.5-4B**

| format arm | 0.8B acc% (Qwen3.5) | 1B acc% (MiniCPM5) | 2B acc% (Qwen3.5) | 4B acc% (Qwen3.5) | 0.8B slope | 1B slope | 2B slope | 4B slope |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| prose | 93.3 | 92.2 | 95.6 | 100.0 | 0.00 | -0.28 | 0.00 | 0.00 |
| nobj | 97.8 | 88.9 | 94.8 | 100.0 | 0.00 | -0.28 | -0.37 | 0.00 |
| json | 98.5 | 83.9 | 97.8 | 100.0 | 0.37 | -3.33 | 0.74 | 0.00 |
| xml | 97.8 | 68.9 | 96.3 | 100.0 | 0.00 | -3.61 | -0.37 | 0.00 |
| yaml | 99.3 | 82.8 | 98.5 | 100.0 | 0.37 | -0.56 | -0.37 | 0.00 |
| yaml_hazard | 93.3 | 89.4 | 94.1 | 100.0 | 0.00 | 0.56 | -0.74 | 0.00 |
| **spread (max − min)** | 5.9 | 23.3 | 4.4 | 0.0 | | | | |
| **mean over these arms** | 96.7 | 84.4 | 96.2 | 100.0 | | | | |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: 0.8B = `bench/model-read/out/scale-08b-en.jsonl` (sha `e331e71244d1`)<br>1B (CPU) = `bench/model-read/out/fixed-en-cpu.jsonl` (sha `06cb8dbb6c90`)<br>2B = `bench/model-read/out/scale-2b-en.jsonl` (sha `53750c52164c`)<br>4B = `bench/model-read/out/scale-4b-en.jsonl` (sha `6587298d8e90`)
Note: `noans%` (share of questions with no usable answer) is not a column here because it is the subject of its own table: accuracy among answered questions is in the split table `answer-protocol`. In these passes it is 0.0 at 0.8B and 2B/4B, and up to 16.7 at 1B.
Note: the 1B column is re-graded from the recorded replies by the scorer stamped at the foot of this table. The vectors the collector stored predate two scorer fixes - a gold value of `12` against the reply "the population is 12 million", and a spelled-out gold (`eleven`) against `11` - which had inflated this spread; re-grading is what `analyze.mts --rescore=1` does and no model was re-run.
Note: depth slope in pp per nesting level, depths 1/4/7, same facts per depth. Pairing is by question; greedy (protocol block) only.
Note: the 0.8B pass is the same family as the 2B and 4B passes, and same recorded prompt length in 18 of 18 (arm, depth) cells against the 2B pass; the two passes therefore ask the same questions of the same renderings, and the family ladder (0.8B → 2B → 4B) is a ladder inside one family.
Note: the 0.8B pass also collected `nobj_verbose`, whose rendering has changed since these passes were recorded, so that arm is not pooled into this table. Only the six arms above are compared.

<!-- END TABLE formats-by-scale -->

<!-- BEGIN TABLE representation-cost -->

**Representation overhead per arm, counted by the model’s own tokenizer**

| arm (lang/format) | tokenizer | mean tokens | d1 | d7 | token growth d1→d7 | chars/token |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `en/nobj` | MiniCPM5-1B-Q4_K_M | 475.1 | 448 | 502 | +12.1% | 3.96 |
| `en/nobj_snake` | MiniCPM5-1B-Q4_K_M | 457.1 | 430 | 484 | +12.6% | 3.52 |
| `en/nobj_camel` | MiniCPM5-1B-Q4_K_M | 460.1 | 433 | 487 | +12.5% | 3.71 |
| `en/nobj_verbose` | MiniCPM5-1B-Q4_K_M | 604.1 | 577 | 631 | +9.4% | 3.84 |
| `en/nobj_rare` | MiniCPM5-1B-Q4_K_M | 604.1 | 577 | 631 | +9.4% | 3.65 |
| `en/nobj_abbrev` | MiniCPM5-1B-Q4_K_M | 418.1 | 391 | 445 | +13.8% | 3.20 |
| `en/nobj_opaque` | MiniCPM5-1B-Q4_K_M | 508.1 | 481 | 535 | +11.2% | 2.98 |
| `en/json` | MiniCPM5-1B-Q4_K_M | 590.3 | 522 | 660 | +26.4% | 3.53 |
| `en/xml` | MiniCPM5-1B-Q4_K_M | 707.1 | 625 | 793 | +26.9% | 3.57 |
| `en/yaml` | MiniCPM5-1B-Q4_K_M | 446.1 | 419 | 473 | +12.9% | 3.81 |
| `en/yaml_hazard` | MiniCPM5-1B-Q4_K_M | 549.1 | 506 | 584 | +15.4% | 3.85 |
| `en/prose` | MiniCPM5-1B-Q4_K_M | 457.1 | 457 | 457 | +0.0% | 4.14 |
| `zh/nobj` | MiniCPM5-1B-Q4_K_M | 556.8 | 521 | 593 | +13.8% | 1.68 |
| `zh/nobj_snake` | MiniCPM5-1B-Q4_K_M | 499.8 | 464 | 536 | +15.5% | 2.33 |
| `zh/nobj_verbose` | MiniCPM5-1B-Q4_K_M | 646.8 | 611 | 683 | +11.8% | 2.90 |
| `zh/nobj_cjkstack` | MiniCPM5-1B-Q4_K_M | 610.8 | 575 | 647 | +12.5% | 1.69 |
| `zh/nobj_pinyin` | MiniCPM5-1B-Q4_K_M | 604.8 | 569 | 641 | +12.7% | 1.95 |
| `zh/nobj_opaque` | MiniCPM5-1B-Q4_K_M | 550.8 | 515 | 587 | +14.0% | 1.94 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: tokenize output = `bench/model-read/out/tokens-keyarms-en.json` (sha `805df07c22a5`)<br>tokenize output = `bench/model-read/out/tokens-formats-en.json` (sha `cb1e680a75cd`)<br>tokenize output = `bench/model-read/out/tokens-keyarms-zh.json` (sha `fb1edfeb3895`)
Note: Two controls live here. (1) The low-frequency-stack arm and the rare-word arm have the SAME token count, so an accuracy gap between them cannot be a token-budget effect. (2) Prose has one token count at every depth, and its accuracy does not move with depth: depth itself is not what is paid for — what is paid for is the marker/token growth that depth brings in the bracketed formats.
Note: Produced by `npx tsx bench/model-read/token-cost.mts --base-url … --model … --formats … --depths 1,4,7 --items 8 --langs en,zh --json …` against a loaded server: the tokenizer is the model’s own, not a character estimate.
Note: Two collections measured the same `en/nobj` and `en/nobj_snake` arms; the duplicate rows are collapsed and the numbers agreed.

<!-- END TABLE representation-cost -->

<!-- BEGIN TABLE keyname-1b -->

**Key names carry the effect; structure markers do not (1B, English)**

| key-name arm | keys as rendered (capital · currency · flag colours) | acc% [95%CI] | n | noans% | McNemar vs `nobj_snake` | depth slope pp/level |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `display` | `Capital · Currency · Number of colours on the flag` | 91.4 [91.4±2.9] | 360 | 0.0 | 6/27 z=-3.66 p<0.01 | -0.69 |
| `verbose` | `country_capital_city · country_currency · flag_number_of_colors` | 91.4 [91.4±2.9] | 360 | 0.0 | 7/28 z=-3.55 p<0.01 | 0.97 |
| `camel` | `capital · currency · flagColors` | 90.6 [90.6±3.0] | 360 | 0.0 | 2/20 z=-3.84 p<0.01 | 0.00 |
| `snake` | `capital · currency · flag_colors` | 85.6 [85.6±3.6] | 360 | 0.0 | (reference) | -1.53 |
| `rare` | `administrative_seat · legal_tender · vexillary_colour_count` | 78.1 [78.1±4.3] | 360 | 0.0 | 51/24 z=3.12 p<0.01 | 0.83 |
| `abbrev` | `cap · curr · ncolors` | 69.2 [69.2±4.7] | 360 | 0.0 | 68/9 z=6.72 p<0.01 | -0.97 |
| `opaque` | `attr_01 · attr_03 · attr_06` | 5.3 [5.3±2.3] | 360 | 0.0 | 296/7 z=16.60 p<0.01 | -0.28 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: run = `bench/model-read/out/keys6-en-vk.jsonl` (sha `c5f9ec2384cd`)<br>run = `bench/model-read/out/rare-en-vk.jsonl` (sha `4fbd6bc5237e`)
Note: spread (max − min) = 86.1 pp; unit of observation = one answered question; depths 1/4/7, 8 payloads, 15 questions each.
Note: the largest contrast among naming conventions, with the placeholder arm excluded, is `abbrev` against `snake`: 16.4 pp; the placeholder arm is reported separately in the rows above.
Note: pairing: question level, reference arm fixed to `nobj_snake` (a design choice, not the observed winner).

<!-- END TABLE keyname-1b -->

<!-- BEGIN TABLE keyname-1b-cpu -->

**The same key-name arms replayed on a second inference backend (1B, English, CPU)**

| key-name arm | keys as rendered (capital · currency · flag colours) | acc% [95%CI] | n | noans% | McNemar vs `nobj_snake` | depth slope pp/level |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `display` | `Capital · Currency · Number of colours on the flag` | 90.8 [90.8±3.0] | 360 | 0.0 | 6/33 z=-4.32 p<0.01 | -0.42 |
| `camel` | `capital · currency · flagColors` | 90.3 [90.3±3.1] | 360 | 0.0 | 3/28 z=-4.49 p<0.01 | -0.42 |
| `verbose` | `country_capital_city · country_currency · flag_number_of_colors` | 90.3 [90.3±3.1] | 360 | 0.0 | 11/36 z=-3.65 p<0.01 | 0.97 |
| `snake` | `capital · currency · flag_colors` | 83.3 [83.3±3.8] | 360 | 0.0 | (reference) | -1.81 |
| `rare` | `administrative_seat · legal_tender · vexillary_colour_count` | 77.2 [77.2±4.3] | 360 | 0.0 | 54/32 z=2.37 p<0.05 | 0.00 |
| `abbrev` | `cap · curr · ncolors` | 68.3 [68.3±4.8] | 360 | 3.3 | 70/16 z=5.82 p<0.01 | -0.69 |
| `opaque` | `attr_01 · attr_03 · attr_06` | 5.3 [5.3±2.3] | 360 | 3.3 | 288/7 z=16.36 p<0.01 | -0.83 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: run = `bench/model-read/out/keys1b-en-cpu.jsonl` (sha `0a26a74b4c40`)<br>run = `bench/model-read/out/keys1b-en-cpu-rare.jsonl` (sha `4e6d4c0c4d60`)
Note: spread (max − min) = 85.6 pp; unit of observation = one answered question; depths 1/4/7, 8 payloads, 15 questions each.
Note: the largest contrast among naming conventions, with the placeholder arm excluded, is `abbrev` against `snake`: 15.0 pp; the placeholder arm is reported separately in the rows above.
Note: pairing: question level, reference arm fixed to `nobj_snake` (a design choice, not the observed winner).
Note: replication check against the other pass: the rendered prompt has the same recorded length in 168 of 168 (arm, depth, payload) cells and differs in 0. The two passes therefore differ in the serving stack, not in what was asked.

<!-- END TABLE keyname-1b-cpu -->

<!-- BEGIN TABLE keyname-2b -->

**The same arms at 2B: what scale absorbs and what it does not**

| key-name arm | keys as rendered (capital · currency · flag colours) | acc% [95%CI] | n | noans% | McNemar vs `nobj_snake` | depth slope pp/level |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `camel` | `capital · currency · flagColors` | 96.7 [96.7±1.9] | 360 | 0.0 | 3/6 z=-1.00 n.s. | 0.28 |
| `snake` | `capital · currency · flag_colors` | 95.8 [95.8±2.1] | 360 | 0.0 | (reference) | 0.14 |
| `rare` | `administrative_seat · legal_tender · vexillary_colour_count` | 94.7 [94.7±2.3] | 360 | 0.0 | 10/6 z=1.00 n.s. | -1.39 |
| `verbose` | `country_capital_city · country_currency · flag_number_of_colors` | 94.7 [94.7±2.3] | 360 | 0.0 | 13/9 z=0.85 n.s. | -0.69 |
| `display` | `Capital · Currency · Number of colours on the flag` | 93.6 [93.6±2.6] | 360 | 0.0 | 8/0 z=2.83 p<0.01 | 0.00 |
| `abbrev` | `cap · curr · ncolors` | 92.2 [92.2±2.8] | 360 | 0.0 | 18/5 z=2.71 p<0.01 | 0.56 |
| `opaque` | `attr_01 · attr_03 · attr_06` | 63.3 [63.3±5.0] | 360 | 0.0 | 118/1 z=10.73 p<0.01 | -4.31 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: run = `bench/model-read/out/keys7-2b-en.jsonl` (sha `746da8fb0160`)
Note: spread (max − min) = 33.3 pp; unit of observation = one answered question; depths 1/4/7, 8 payloads, 15 questions each.
Note: the largest contrast among naming conventions, with the placeholder arm excluded, is `abbrev` against `snake`: 3.6 pp; the placeholder arm is reported separately in the rows above.
Note: pairing: question level, reference arm fixed to `nobj_snake` (a design choice, not the observed winner).

<!-- END TABLE keyname-2b -->

<!-- BEGIN TABLE keyname-08b -->

**The same arms at 0.8B, the family the 2B and 4B tiers came from: the naming effect is still 47.8 pp wide**

| key-name arm | keys as rendered (capital · currency · flag colours) | acc% [95%CI] | n | noans% | McNemar vs `nobj_snake` | depth slope pp/level |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `camel` | `capital · currency · flagColors` | 96.9 [96.9±1.8] | 360 | 0.0 | 1/8 z=-2.33 p<0.05 | 0.56 |
| `display` | `Capital · Currency · Number of colours on the flag` | 95.6 [95.6±2.2] | 360 | 0.0 | 4/6 z=-0.63 n.s. | 0.14 |
| `snake` | `capital · currency · flag_colors` | 95.0 [95.0±2.3] | 360 | 0.0 | (reference) | 1.11 |
| `verbose` | `country_capital_city · country_currency · flag_number_of_colors` | 92.8 [92.8±2.7] | 360 | 0.0 | 8/0 z=2.83 p<0.01 | 0.14 |
| `abbrev` | `cap · curr · ncolors` | 91.7 [91.7±2.9] | 360 | 0.0 | 17/5 z=2.56 p<0.05 | -0.28 |
| `opaque` | `attr_01 · attr_03 · attr_06` | 49.2 [49.2±5.1] | 360 | 0.0 | 170/5 z=12.47 p<0.01 | -2.08 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: run = `bench/model-read/out/keys6-en-vk-08b.jsonl` (sha `23cbcd1f4e91`)
Note: spread (max − min) = 47.8 pp; unit of observation = one answered question; depths 1/4/7, 8 payloads, 15 questions each.
Note: the largest contrast among naming conventions, with the placeholder arm excluded, is `abbrev` against `snake`: 3.3 pp; the placeholder arm is reported separately in the rows above.
Note: pairing: question level, reference arm fixed to `nobj_snake` (a design choice, not the observed winner).
Note: replication check against the other pass: the rendered prompt has the same recorded length in 144 of 144 (arm, depth, payload) cells and differs in 0. The two passes therefore differ in the serving stack, not in what was asked.

<!-- END TABLE keyname-08b -->

<!-- BEGIN TABLE wording -->

**Question wording moves the score further than any naming convention does**

| key-name arm | natural (baseline) acc% | + per-question instruction acc% (Δpp) | paired McNemar | field-reference wording acc% (Δpp) | paired McNemar |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `display` | 91.4 | 53.6 (-37.8) | 143/7 z=11.10 p<0.01 | 73.9 (-17.5) | 67/4 z=7.48 p<0.01 |
| `snake` | 85.6 | 57.8 (-27.8) | 106/6 z=9.45 p<0.01 | 74.7 (-10.8) | 59/20 z=4.39 p<0.01 |
| `verbose` | 91.4 | 77.8 (-13.6) | 54/5 z=6.38 p<0.01 | 75.6 (-15.8) | 61/4 z=7.07 p<0.01 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: natural = `bench/model-read/out/keys6-en-vk.jsonl` (sha `c5f9ec2384cd`)<br>per-question instruction = `bench/model-read/out/keys3-en-vk-instr.jsonl` (sha `7f5b693f8630`)<br>field reference = `bench/model-read/out/keys3-en-vk-fieldref.jsonl` (sha `64c5a2f7c4ec`)
Note: Three collections of the SAME design (1B, Vulkan, greedy, items 0–7, depths 1/4/7); the columns are not one factorial run, so the comparison is paired question-by-question across runs (`pairwise-compare.mts`), never a pooled mean.
Note: the ranking in the title is a within-table comparison at one tier: the largest wording effect in this table is 37.8 pp, and the widest gap between the naming conventions shown here is 5.8 pp. The placeholder arm of Table `keyname-1b` is a naming convention too, and its spread belongs to that table, not to this claim.
Note: `per-question instruction` = the natural question plus “Answer with the value only.” repeated on every question; `field reference` = asks for the value written in the declared field (which also repeats the instruction).
Note: nobj: n=360 paired questions
Note: nobj_snake: n=360 paired questions
Note: nobj_verbose: n=360 paired questions

<!-- END TABLE wording -->

<!-- BEGIN TABLE answer-protocol -->

**Two failure channels: comprehension (acc|ans) and answer protocol (noans)**

_MiniCPM5-1B-Q4_K_M, lang=zh, spread 28.6 pp_

| key-name arm | acc% | noans% | acc\|ans | n | McNemar vs best |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `display` | 24.7 | 66.7 | 74.2 | 360 | 75/15 z=6.32 p<0.01 |
| `cjkstack` | 20.3 | 70.8 | 69.5 | 360 | 85/9 z=7.84 p<0.01 |
| `snake` | 19.7 | 70.8 | 67.6 | 360 | 87/9 z=7.96 p<0.01 |
| `verbose` | 41.4 | 33.3 | 62.1 | 360 | (reference) |
| `pinyin` | 16.1 | 12.5 | 18.4 | 360 | 115/24 z=7.72 p<0.01 |
| `opaque` | 12.8 | 20.8 | 16.1 | 360 | 124/21 z=8.55 p<0.01 |

_Qwen3.5-2B-Q4_K_M, lang=zh, spread 44.4 pp_

| key-name arm | acc% | noans% | acc\|ans | n | McNemar vs best |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `display` | 91.9 | 0.0 | 91.9 | 360 | (reference) |
| `verbose` | 82.2 | 0.0 | 82.2 | 360 | 39/4 z=5.34 p<0.01 |
| `opaque` | 47.5 | 0.0 | 47.5 | 360 | 165/5 z=12.27 p<0.01 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: zh arms 1B = `bench/model-read/out/keys6-zh-1b.jsonl` (sha `b38a7c6dde6a`)<br>zh arms 2B = `bench/model-read/out/keys3-zh-2b.jsonl` (sha `14dfb886ea9c`)
Note: The ranking by `acc%` and by `acc|ans` is not the same: at 1B the CJK display arm has the best comprehension (best acc|ans) and the worst answer protocol (highest noans), so its `acc%` under-ranks it. At 2B the noans channel closes to 0 and the ordering follows comprehension.

<!-- END TABLE answer-protocol -->

<!-- BEGIN TABLE decode-blocks -->

**Greedy and sampled decode rank the same formats differently**

| model | decode block | format arm | acc% | noans% | acc\|ans | n |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| MiniCPM5-1B-fixed | protocol | `json` | 83.9 | 8.3 | 91.5 | 180 |
| MiniCPM5-1B-fixed | protocol | `nobj` | 88.9 | 0.0 | 88.9 | 180 |
| MiniCPM5-1B-fixed | protocol | `nobj_snake` | 84.4 | 0.0 | 84.4 | 180 |
| MiniCPM5-1B-fixed | protocol | `prose` | 92.2 | 0.0 | 92.2 | 180 |
| MiniCPM5-1B-fixed | protocol | `xml` | 68.9 | 16.7 | 82.7 | 180 |
| MiniCPM5-1B-fixed | protocol | `yaml` | 82.8 | 0.0 | 82.8 | 180 |
| MiniCPM5-1B-fixed | protocol | `yaml_hazard` | 89.4 | 0.0 | 89.4 | 180 |
| MiniCPM5-1B-fixed | replicate | `json` | 83.6 | 4.2 | 87.2 | 360 |
| MiniCPM5-1B-fixed | replicate | `nobj` | 74.2 | 12.5 | 84.8 | 360 |
| MiniCPM5-1B-fixed | replicate | `nobj_snake` | 69.2 | 16.7 | 83.0 | 360 |
| MiniCPM5-1B-fixed | replicate | `prose` | 89.2 | 0.0 | 89.2 | 360 |
| MiniCPM5-1B-fixed | replicate | `xml` | 66.4 | 20.8 | 83.9 | 360 |
| MiniCPM5-1B-fixed | replicate | `yaml` | 65.0 | 16.7 | 78.0 | 360 |
| MiniCPM5-1B-fixed | replicate | `yaml_hazard` | 74.4 | 12.5 | 85.1 | 360 |
| Qwen3.5-2B-Q4_K_M | protocol | `json` | 97.8 | 0.0 | 97.8 | 135 |
| Qwen3.5-2B-Q4_K_M | protocol | `nobj` | 94.8 | 0.0 | 94.8 | 135 |
| Qwen3.5-2B-Q4_K_M | protocol | `nobj_snake` | 97.0 | 0.0 | 97.0 | 135 |
| Qwen3.5-2B-Q4_K_M | protocol | `nobj_verbose` | 97.8 | 0.0 | 97.8 | 135 |
| Qwen3.5-2B-Q4_K_M | protocol | `prose` | 95.6 | 0.0 | 95.6 | 135 |
| Qwen3.5-2B-Q4_K_M | protocol | `xml` | 96.3 | 0.0 | 96.3 | 135 |
| Qwen3.5-2B-Q4_K_M | protocol | `yaml` | 98.5 | 0.0 | 98.5 | 135 |
| Qwen3.5-2B-Q4_K_M | protocol | `yaml_hazard` | 94.1 | 0.0 | 94.1 | 135 |
| Qwen3.5-2B-Q4_K_M | replicate | `json` | 97.0 | 0.0 | 97.0 | 135 |
| Qwen3.5-2B-Q4_K_M | replicate | `nobj` | 92.6 | 0.0 | 92.6 | 135 |
| Qwen3.5-2B-Q4_K_M | replicate | `nobj_snake` | 94.8 | 0.0 | 94.8 | 135 |
| Qwen3.5-2B-Q4_K_M | replicate | `nobj_verbose` | 94.8 | 0.0 | 94.8 | 135 |
| Qwen3.5-2B-Q4_K_M | replicate | `prose` | 95.6 | 0.0 | 95.6 | 135 |
| Qwen3.5-2B-Q4_K_M | replicate | `xml` | 93.3 | 0.0 | 93.3 | 135 |
| Qwen3.5-2B-Q4_K_M | replicate | `yaml` | 97.0 | 0.0 | 97.0 | 135 |
| Qwen3.5-2B-Q4_K_M | replicate | `yaml_hazard` | 91.1 | 0.0 | 91.1 | 135 |
| Qwen3.5-4B-Q4_K_M | protocol | `json` | 100.0 | 0.0 | 100.0 | 135 |
| Qwen3.5-4B-Q4_K_M | protocol | `nobj` | 100.0 | 0.0 | 100.0 | 135 |
| Qwen3.5-4B-Q4_K_M | protocol | `nobj_snake` | 100.0 | 0.0 | 100.0 | 135 |
| Qwen3.5-4B-Q4_K_M | protocol | `nobj_verbose` | 100.0 | 0.0 | 100.0 | 135 |
| Qwen3.5-4B-Q4_K_M | protocol | `prose` | 100.0 | 0.0 | 100.0 | 135 |
| Qwen3.5-4B-Q4_K_M | protocol | `xml` | 100.0 | 0.0 | 100.0 | 135 |
| Qwen3.5-4B-Q4_K_M | protocol | `yaml` | 100.0 | 0.0 | 100.0 | 135 |
| Qwen3.5-4B-Q4_K_M | protocol | `yaml_hazard` | 100.0 | 0.0 | 100.0 | 135 |
| Qwen3.5-4B-Q4_K_M | replicate | `json` | 100.0 | 0.0 | 100.0 | 135 |
| Qwen3.5-4B-Q4_K_M | replicate | `nobj` | 100.0 | 0.0 | 100.0 | 135 |
| Qwen3.5-4B-Q4_K_M | replicate | `nobj_snake` | 100.0 | 0.0 | 100.0 | 135 |
| Qwen3.5-4B-Q4_K_M | replicate | `nobj_verbose` | 100.0 | 0.0 | 100.0 | 135 |
| Qwen3.5-4B-Q4_K_M | replicate | `prose` | 100.0 | 0.0 | 100.0 | 135 |
| Qwen3.5-4B-Q4_K_M | replicate | `xml` | 100.0 | 0.0 | 100.0 | 135 |
| Qwen3.5-4B-Q4_K_M | replicate | `yaml` | 100.0 | 0.0 | 100.0 | 135 |
| Qwen3.5-4B-Q4_K_M | replicate | `yaml_hazard` | 100.0 | 0.0 | 100.0 | 135 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: run = `bench/model-read/out/fixed-en-cpu.jsonl` (sha `06cb8dbb6c90`)<br>run = `bench/model-read/out/scale-2b-en.jsonl` (sha `53750c52164c`)<br>run = `bench/model-read/out/scale-4b-en.jsonl` (sha `6587298d8e90`)
Note: `protocol` = temperature 0, top_p 1, seed 42. `replicate` = temperature 0.7, top_p 0.8, seeds 1337+r (3 seeds). The blocks are collected in the same pass; ranking differences are reported, not averaged away.

<!-- END TABLE decode-blocks -->

<!-- BEGIN TABLE reader-bracket -->

**Same recorded outputs, seven readers (nothing re-run)**

| output group | reader | recall% | wrong% | miss% | fail% | extra fields | raw presence cap |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hazard\|freeform | `json_strict` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 100.0 |
| hazard\|freeform | `json_repair` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 100.0 |
| hazard\|freeform | `yaml` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 100.0 |
| hazard\|freeform | `nobj` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 100.0 |
| hazard\|freeform | `nobj_schema` | 75.0 | 6.3 | 18.8 | 0.0 | 0 | 100.0 |
| hazard\|freeform | `nobj_schema_core` | 75.0 | 6.3 | 18.8 | 0.0 | 0 | 100.0 |
| hazard\|freeform | `regex_line` | 81.3 | 0.0 | 18.8 | 0.0 | 0 | 100.0 |
| hazard\|json | `json_strict` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 100.0 |
| hazard\|json | `json_repair` | 81.3 | 0.0 | 18.8 | 0.0 | 16 | 100.0 |
| hazard\|json | `yaml` | 81.3 | 0.0 | 18.8 | 0.0 | 24 | 100.0 |
| hazard\|json | `nobj` | 81.3 | 0.0 | 18.8 | 0.0 | 16 | 100.0 |
| hazard\|json | `nobj_schema` | 81.3 | 0.0 | 18.8 | 0.0 | 16 | 100.0 |
| hazard\|json | `nobj_schema_core` | 75.0 | 6.3 | 18.8 | 0.0 | 0 | 100.0 |
| hazard\|json | `regex_line` | 0.0 | 81.3 | 18.8 | 0.0 | 0 | 100.0 |
| hazard\|nobj | `json_strict` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 81.3 |
| hazard\|nobj | `json_repair` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 81.3 |
| hazard\|nobj | `yaml` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 81.3 |
| hazard\|nobj | `nobj` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 81.3 |
| hazard\|nobj | `nobj_schema` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 81.3 |
| hazard\|nobj | `nobj_schema_core` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 81.3 |
| hazard\|nobj | `regex_line` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 81.3 |
| hazard\|yaml | `json_strict` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 81.3 |
| hazard\|yaml | `json_repair` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 81.3 |
| hazard\|yaml | `yaml` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 81.3 |
| hazard\|yaml | `nobj` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 81.3 |
| hazard\|yaml | `nobj_schema` | 50.0 | 18.8 | 31.3 | 0.0 | 0 | 81.3 |
| hazard\|yaml | `nobj_schema_core` | 50.0 | 12.5 | 37.5 | 0.0 | 16 | 81.3 |
| hazard\|yaml | `regex_line` | 68.8 | 0.0 | 31.3 | 0.0 | 16 | 81.3 |
| plain\|freeform | `json_strict` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 100.0 |
| plain\|freeform | `json_repair` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 100.0 |
| plain\|freeform | `yaml` | 93.8 | 6.3 | 0.0 | 0.0 | 0 | 100.0 |
| plain\|freeform | `nobj` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 100.0 |
| plain\|freeform | `nobj_schema` | 100.0 | 0.0 | 0.0 | 0.0 | 0 | 100.0 |
| plain\|freeform | `nobj_schema_core` | 100.0 | 0.0 | 0.0 | 0.0 | 0 | 100.0 |
| plain\|freeform | `regex_line` | 100.0 | 0.0 | 0.0 | 0.0 | 0 | 100.0 |
| plain\|json | `json_strict` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 100.0 |
| plain\|json | `json_repair` | 81.3 | 0.0 | 18.8 | 0.0 | 16 | 100.0 |
| plain\|json | `yaml` | 81.3 | 0.0 | 18.8 | 0.0 | 24 | 100.0 |
| plain\|json | `nobj` | 81.3 | 0.0 | 18.8 | 0.0 | 16 | 100.0 |
| plain\|json | `nobj_schema` | 81.3 | 0.0 | 18.8 | 0.0 | 16 | 100.0 |
| plain\|json | `nobj_schema_core` | 75.0 | 6.3 | 18.8 | 0.0 | 0 | 100.0 |
| plain\|json | `regex_line` | 0.0 | 81.3 | 18.8 | 0.0 | 0 | 100.0 |
| plain\|nobj | `json_strict` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 100.0 |
| plain\|nobj | `json_repair` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 100.0 |
| plain\|nobj | `yaml` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 100.0 |
| plain\|nobj | `nobj` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 100.0 |
| plain\|nobj | `nobj_schema` | 75.0 | 6.3 | 18.8 | 0.0 | 0 | 100.0 |
| plain\|nobj | `nobj_schema_core` | 75.0 | 6.3 | 18.8 | 0.0 | 0 | 100.0 |
| plain\|nobj | `regex_line` | 81.3 | 0.0 | 18.8 | 0.0 | 0 | 100.0 |
| plain\|yaml | `json_strict` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 100.0 |
| plain\|yaml | `json_repair` | 0.0 | 0.0 | 0.0 | 100.0 | 0 | 100.0 |
| plain\|yaml | `yaml` | 68.8 | 6.3 | 25.0 | 0.0 | 32 | 100.0 |
| plain\|yaml | `nobj` | 68.8 | 6.3 | 25.0 | 0.0 | 32 | 100.0 |
| plain\|yaml | `nobj_schema` | 62.5 | 12.5 | 25.0 | 0.0 | 0 | 100.0 |
| plain\|yaml | `nobj_schema_core` | 56.3 | 18.8 | 25.0 | 0.0 | 0 | 100.0 |
| plain\|yaml | `regex_line` | 75.0 | 0.0 | 25.0 | 0.0 | 32 | 100.0 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: recorded model outputs = `bench/model-write/out/writer-1b.jsonl` (sha `ec8f30e2d499`)
Note: `recall%` counts a field as recovered only when its value equals the gold literal; `wrong%` = field present but value differs (silent coercion), which is how a parser can “parse more” and be less right. `raw presence cap` = share of gold values that appear anywhere in the model text: the ceiling any reader could reach.
Note: `yaml`/`json_*` receive fence stripping as preprocessing (without it they score 0 on every cell and the comparison is vacuous); NObj handles fences inside the reader. Stated here, not hidden in code.

<!-- END TABLE reader-bracket -->

<!-- BEGIN TABLE reader-ceiling -->

**On the read side, a forgiving extractor buys almost nothing**

| run (question wording) | arm | positional acc% | binding ceiling acc% | gap pp | answered facts |
| :--- | ---: | ---: | ---: | ---: | ---: |
| natural wording | `display` | 91.4 | 91.4 | +0.00 | 360 |
| natural wording | `snake` | 85.6 | 85.8 | +0.28 | 360 |
| natural wording | `abbrev` | 69.2 | 71.1 | +1.94 | 360 |
| natural wording | `opaque` | 5.3 | 5.6 | +0.28 | 360 |
| natural wording | `camel` | 90.6 | 90.6 | +0.00 | 360 |
| natural wording | `verbose` | 91.4 | 91.4 | +0.00 | 360 |
| per-question instruction | `display` | 53.6 | 56.1 | +2.50 | 360 |
| per-question instruction | `snake` | 57.8 | 59.2 | +1.39 | 360 |
| per-question instruction | `verbose` | 77.8 | 78.1 | +0.28 | 360 |
| field-reference wording | `display` | 73.9 | 74.4 | +0.56 | 360 |
| field-reference wording | `snake` | 74.7 | 76.1 | +1.39 | 360 |
| field-reference wording | `verbose` | 75.6 | 76.4 | +0.83 | 360 |
| rare-word arm (natural wording) | `rare` | 78.1 | 78.1 | +0.00 | 360 |
| Chinese arms, restatement run | `display` | 20.0 | 20.0 | +0.00 | 135 |
| Chinese arms, restatement run | `yaml` | 12.6 | 12.6 | +0.00 | 135 |
| Chinese arms, restatement run | `prose` | 64.4 | 64.4 | +0.00 | 135 |
| Chinese arms, restatement run | `snake` | 26.7 | 26.7 | +0.00 | 135 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: natural wording = `bench/model-read/out/keys6-en-vk.jsonl` (sha `c5f9ec2384cd`)<br>per-question instruction = `bench/model-read/out/keys3-en-vk-instr.jsonl` (sha `7f5b693f8630`)<br>field-reference wording = `bench/model-read/out/keys3-en-vk-fieldref.jsonl` (sha `64c5a2f7c4ec`)<br>rare-word arm (natural wording) = `bench/model-read/out/rare-en-vk.jsonl` (sha `4fbd6bc5237e`)<br>Chinese arms, restatement run = `bench/model-read/out/fixed-zh-cpu.jsonl` (sha `11f3dfaf42e0`)
Note: The ceiling ignores which question a line was attached to: every expected value may be matched against any unused line of the reply, so it is an upper bound on what any more forgiving read-side extractor could recover. Computed by the same scorer module the bench uses (`bindingCeiling` in `bench/lib/answer-score.mts`) — one implementation, so the tool and the paper cannot disagree about what "could have been recovered" means.
Note: Read against Table `ladder`, where the same kind of tolerance on the write side is worth tens of points: tolerance is a property of the direction, not of the format.
Note: The one large extraction artifact this project found on the read side was in its own scorer, which counted a restated question as an answer; fixing it moved scores by tens of points and is recorded as scorer history, not as a format effect.

<!-- END TABLE reader-ceiling -->

<!-- BEGIN TABLE ladder-2b -->

**The same ladder over a second model’s recorded replies (2B)**

_field recall % per tolerance rung (key identity judged after scorer normalization)_

| output group | L0 | L1 | L2 | L3 | L4 | L5 | L6 | L7 |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hazard\|freeform | 0.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 0.0 |
| hazard\|json | 0.0 | 75.0 | 75.0 | 81.3 | 81.3 | 81.3 | 81.3 | 81.3 |
| hazard\|nobj | 0.0 | 9.4 | 9.4 | 9.4 | 9.4 | 9.4 | 9.4 | 0.0 |
| hazard\|yaml | 0.0 | 55.5 | 55.5 | 55.5 | 55.5 | 55.5 | 68.0 | 0.0 |
| plain\|freeform | 0.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 0.0 |
| plain\|json | 0.0 | 75.0 | 75.0 | 81.3 | 81.3 | 81.3 | 81.3 | 81.3 |
| plain\|nobj | 0.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 0.0 |
| plain\|yaml | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |

_the same recalls when the declared key must match BYTE-EXACT (what a name-indexed consumer sees)_

| output group | L0 | L1 | L2 | L3 | L4 | L5 | L6 | L7 |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hazard\|freeform | 0.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 0.0 |
| hazard\|json | 0.0 | 75.0 | 75.0 | 81.3 | 81.3 | 81.3 | 81.3 | 81.3 |
| hazard\|nobj | 0.0 | 9.4 | 9.4 | 9.4 | 9.4 | 9.4 | 9.4 | 0.0 |
| hazard\|yaml | 0.0 | 18.8 | 55.5 | 55.5 | 55.5 | 55.5 | 68.0 | 0.0 |
| plain\|freeform | 0.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 0.0 |
| plain\|json | 0.0 | 75.0 | 75.0 | 81.3 | 81.3 | 81.3 | 81.3 | 81.3 |
| plain\|nobj | 0.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 0.0 |
| plain\|yaml | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |

_what one rung does (Δpp, gained/lost fields, changed-value/helped/hurt, significance)_

| output group | rung step | Δpp | gained/lost | changed/helped/hurt | sig. |
| :--- | ---: | ---: | ---: | ---: | ---: |
| hazard\|freeform | L0→L1 | +75.0 | 96/0 | 0/0/0 | p<0.01 |
| hazard\|freeform | L1→L2 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|freeform | L2→L3 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|freeform | L3→L4 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|freeform | L4→L5 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|freeform | L5→L6 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|freeform | L6→L7 | -75.0 | 0/96 | 0/0/96 | p<0.01 |
| hazard\|json | L0→L1 | +75.0 | 96/0 | 0/0/0 | p<0.01 |
| hazard\|json | L1→L2 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|json | L2→L3 | +6.3 | 8/0 | 8/8/0 | p<0.01 |
| hazard\|json | L3→L4 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|json | L4→L5 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|json | L5→L6 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|json | L6→L7 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|nobj | L0→L1 | +9.4 | 12/0 | 0/0/0 | p<0.01 |
| hazard\|nobj | L1→L2 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|nobj | L2→L3 | +0.0 | 0/0 | 7/0/0 | no discordant pairs |
| hazard\|nobj | L3→L4 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|nobj | L4→L5 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|nobj | L5→L6 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|nobj | L6→L7 | -9.4 | 0/12 | 0/0/12 | p<0.01 |
| hazard\|yaml | L0→L1 | +55.5 | 71/0 | 0/0/0 | p<0.01 |
| hazard\|yaml | L1→L2 | +0.0 | 16/16 | 24/16/16 | n.s. |
| hazard\|yaml | L2→L3 | +0.0 | 0/0 | 8/0/0 | no discordant pairs |
| hazard\|yaml | L3→L4 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|yaml | L4→L5 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|yaml | L5→L6 | +12.5 | 16/0 | 16/16/0 | p<0.01 |
| hazard\|yaml | L6→L7 | -68.0 | 0/87 | 0/0/87 | p<0.01 |
| plain\|freeform | L0→L1 | +100.0 | 128/0 | 0/0/0 | p<0.01 |
| plain\|freeform | L1→L2 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|freeform | L2→L3 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|freeform | L3→L4 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|freeform | L4→L5 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|freeform | L5→L6 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|freeform | L6→L7 | -100.0 | 0/128 | 0/0/128 | p<0.01 |
| plain\|json | L0→L1 | +75.0 | 96/0 | 0/0/0 | p<0.01 |
| plain\|json | L1→L2 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|json | L2→L3 | +6.3 | 8/0 | 8/8/0 | p<0.01 |
| plain\|json | L3→L4 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|json | L4→L5 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|json | L5→L6 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|json | L6→L7 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|nobj | L0→L1 | +75.0 | 96/0 | 0/0/0 | p<0.01 |
| plain\|nobj | L1→L2 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|nobj | L2→L3 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|nobj | L3→L4 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|nobj | L4→L5 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|nobj | L5→L6 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|nobj | L6→L7 | -75.0 | 0/96 | 0/0/96 | p<0.01 |
| plain\|yaml | L0→L1 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|yaml | L1→L2 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|yaml | L2→L3 | +0.0 | 0/0 | 8/0/0 | no discordant pairs |
| plain\|yaml | L3→L4 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|yaml | L4→L5 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|yaml | L5→L6 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|yaml | L6→L7 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |

_key-name compliance, counted BEFORE normalization_

| output group | keys typed | byte-exact hit | only normalized | renamed/invented | markdown-decorated |
| :--- | ---: | ---: | ---: | ---: | ---: |
| plain\|json | 80 | 80 | 0 | 0 | 80 |
| plain\|yaml | 121 | 0 | 105 | 16 | 0 |
| plain\|nobj | 80 | 80 | 0 | 0 | 0 |
| plain\|freeform | 104 | 104 | 0 | 0 | 0 |
| hazard\|json | 80 | 80 | 0 | 0 | 80 |
| hazard\|yaml | 111 | 0 | 88 | 23 | 0 |
| hazard\|nobj | 52 | 10 | 0 | 42 | 0 |
| hazard\|freeform | 80 | 80 | 0 | 0 | 0 |

_how many output groups moved at each rung step (the unit is the group, not the field)_

| rung step | groups improved | groups worsened | groups moved | sign test p |
| :--- | ---: | ---: | ---: | ---: |
| L0→L1 | 7 | 0 | 7 | 0.016 |
| L1→L2 | 0 | 0 | 0 | — |
| L2→L3 | 2 | 0 | 2 | 0.500 |
| L3→L4 | 0 | 0 | 0 | — |
| L4→L5 | 0 | 0 | 0 | — |
| L5→L6 | 1 | 0 | 1 | 1.000 |
| L6→L7 | 0 | 5 | 5 | 0.063 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: ladder report = `bench/tolerance/out/ladder-writer-2b.json` (sha `8f5a0ea24ed8`)<br>recorded model outputs = `bench/model-write/out/writer-2b.jsonl` (sha `18fb5e17b15d`)
Note: 64 recorded replies (10 distinct), 8 output groups, 1024 gold fields per rung. Within an output group the recorded rows are greedy repeats of the same task, so the field-level McNemar columns are optimistic and are shown as descriptive; the sign test over output groups is the statistic this paper leans on.
Note: the ladder report itself is an artifact: `bench/tolerance/out/ladder-writer-2b.json` re-reads `bench/model-write/out/writer-2b.jsonl` with readers built from the criteria option domain.
Note: of the 64 recorded replies, 39 begin with a code fence, 0 parse as JSON as-is, and 0 contain JSON even inside the fence — including the replies produced under the "write it as JSON" instruction. L0 (strict JSON) therefore scores 0 by construction of the corpus, not because the reader is broken.
Note: collection provenance recorded at capture time: input sha `18fb5e17b15d`; see `bench/tolerance/RESULTS.md` for the full stamp set (implementation commit, source fingerprint, scorer fingerprint, criteria fingerprint, dependency releases).
Note: L0 (strict JSON) and L7 (external JSON repair over raw bytes) are BRACKETS, not formats we ship.
Note: L7 is measured at the repair library's own defaults: `@isdk/json-repair@0.2.0+5dd9e86` read these bytes, and the release the rung means is pinned by `REPAIR_BRACKET` in `bench/tolerance/ladder.mts` (a different minor is refused as an instrument defect, ISSUES I-40).
Note: what that library makes of these bytes: at best 81.3, and 0 on 6 of 8 output groups — it locates a brace-shaped fragment inside fence and prose, and there is nothing to locate in bytes that carry labels and margins only.
Note: L6 (`boundaries: any-field-line`) measures a rule the specification has NOT adopted (ISSUES I-11 open); the L1/L2 pair exposes the case-folding question that is still open (I-32).

<!-- END TABLE ladder-2b -->

<!-- BEGIN TABLE ladder -->

**Tolerance ladder: the same 1B recorded bytes re-read by 8 readers**

_field recall % per tolerance rung (key identity judged after scorer normalization)_

| output group | L0 | L1 | L2 | L3 | L4 | L5 | L6 | L7 |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hazard\|freeform | 0.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 0.0 |
| hazard\|json | 0.0 | 75.0 | 75.0 | 81.3 | 81.3 | 81.3 | 81.3 | 81.3 |
| hazard\|nobj | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| hazard\|yaml | 0.0 | 50.0 | 50.0 | 50.0 | 50.0 | 50.0 | 62.5 | 0.0 |
| plain\|freeform | 0.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 0.0 |
| plain\|json | 0.0 | 75.0 | 75.0 | 81.3 | 81.3 | 81.3 | 81.3 | 81.3 |
| plain\|nobj | 0.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 0.0 |
| plain\|yaml | 0.0 | 56.3 | 56.3 | 62.5 | 62.5 | 62.5 | 75.0 | 0.0 |

_the same recalls when the declared key must match BYTE-EXACT (what a name-indexed consumer sees)_

| output group | L0 | L1 | L2 | L3 | L4 | L5 | L6 | L7 |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| hazard\|freeform | 0.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 0.0 |
| hazard\|json | 0.0 | 75.0 | 75.0 | 81.3 | 81.3 | 81.3 | 81.3 | 81.3 |
| hazard\|nobj | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| hazard\|yaml | 0.0 | 18.8 | 50.0 | 50.0 | 50.0 | 50.0 | 62.5 | 0.0 |
| plain\|freeform | 0.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 0.0 |
| plain\|json | 0.0 | 75.0 | 75.0 | 81.3 | 81.3 | 81.3 | 81.3 | 81.3 |
| plain\|nobj | 0.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 0.0 |
| plain\|yaml | 0.0 | 56.3 | 56.3 | 62.5 | 62.5 | 62.5 | 75.0 | 0.0 |

_what one rung does (Δpp, gained/lost fields, changed-value/helped/hurt, significance)_

| output group | rung step | Δpp | gained/lost | changed/helped/hurt | sig. |
| :--- | ---: | ---: | ---: | ---: | ---: |
| hazard\|freeform | L0→L1 | +75.0 | 96/0 | 0/0/0 | p<0.01 |
| hazard\|freeform | L1→L2 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|freeform | L2→L3 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|freeform | L3→L4 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|freeform | L4→L5 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|freeform | L5→L6 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|freeform | L6→L7 | -75.0 | 0/96 | 0/0/96 | p<0.01 |
| hazard\|json | L0→L1 | +75.0 | 96/0 | 0/0/0 | p<0.01 |
| hazard\|json | L1→L2 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|json | L2→L3 | +6.3 | 8/0 | 8/8/0 | p<0.01 |
| hazard\|json | L3→L4 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|json | L4→L5 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|json | L5→L6 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|json | L6→L7 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|nobj | L0→L1 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|nobj | L1→L2 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|nobj | L2→L3 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|nobj | L3→L4 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|nobj | L4→L5 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|nobj | L5→L6 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|nobj | L6→L7 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|yaml | L0→L1 | +50.0 | 64/0 | 0/0/0 | p<0.01 |
| hazard\|yaml | L1→L2 | +0.0 | 16/16 | 24/16/16 | n.s. |
| hazard\|yaml | L2→L3 | +0.0 | 0/0 | 8/0/0 | no discordant pairs |
| hazard\|yaml | L3→L4 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|yaml | L4→L5 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| hazard\|yaml | L5→L6 | +12.5 | 16/0 | 16/16/0 | p<0.01 |
| hazard\|yaml | L6→L7 | -62.5 | 0/80 | 0/0/80 | p<0.01 |
| plain\|freeform | L0→L1 | +100.0 | 128/0 | 0/0/0 | p<0.01 |
| plain\|freeform | L1→L2 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|freeform | L2→L3 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|freeform | L3→L4 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|freeform | L4→L5 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|freeform | L5→L6 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|freeform | L6→L7 | -100.0 | 0/128 | 0/0/128 | p<0.01 |
| plain\|json | L0→L1 | +75.0 | 96/0 | 0/0/0 | p<0.01 |
| plain\|json | L1→L2 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|json | L2→L3 | +6.3 | 8/0 | 8/8/0 | p<0.01 |
| plain\|json | L3→L4 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|json | L4→L5 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|json | L5→L6 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|json | L6→L7 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|nobj | L0→L1 | +75.0 | 96/0 | 0/0/0 | p<0.01 |
| plain\|nobj | L1→L2 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|nobj | L2→L3 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|nobj | L3→L4 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|nobj | L4→L5 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|nobj | L5→L6 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|nobj | L6→L7 | -75.0 | 0/96 | 0/0/96 | p<0.01 |
| plain\|yaml | L0→L1 | +56.3 | 72/0 | 0/0/0 | p<0.01 |
| plain\|yaml | L1→L2 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|yaml | L2→L3 | +6.3 | 8/0 | 8/8/0 | p<0.01 |
| plain\|yaml | L3→L4 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|yaml | L4→L5 | +0.0 | 0/0 | 0/0/0 | no discordant pairs |
| plain\|yaml | L5→L6 | +12.5 | 16/0 | 16/16/0 | p<0.01 |
| plain\|yaml | L6→L7 | -75.0 | 0/96 | 0/0/96 | p<0.01 |

_key-name compliance, counted BEFORE normalization_

| output group | keys typed | byte-exact hit | only normalized | renamed/invented | markdown-decorated |
| :--- | ---: | ---: | ---: | ---: | ---: |
| plain\|json | 80 | 80 | 0 | 0 | 80 |
| plain\|yaml | 128 | 0 | 96 | 32 | 0 |
| plain\|nobj | 80 | 80 | 0 | 0 | 0 |
| plain\|freeform | 104 | 104 | 0 | 0 | 0 |
| hazard\|json | 80 | 80 | 0 | 0 | 80 |
| hazard\|yaml | 104 | 0 | 88 | 16 | 0 |
| hazard\|nobj | 0 | 0 | 0 | 0 | 0 |
| hazard\|freeform | 80 | 80 | 0 | 0 | 0 |

_how many output groups moved at each rung step (the unit is the group, not the field)_

| rung step | groups improved | groups worsened | groups moved | sign test p |
| :--- | ---: | ---: | ---: | ---: |
| L0→L1 | 7 | 0 | 7 | 0.016 |
| L1→L2 | 0 | 0 | 0 | — |
| L2→L3 | 3 | 0 | 3 | 0.250 |
| L3→L4 | 0 | 0 | 0 | — |
| L4→L5 | 0 | 0 | 0 | — |
| L5→L6 | 2 | 0 | 2 | 0.500 |
| L6→L7 | 0 | 5 | 5 | 0.063 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: ladder report = `bench/tolerance/out/ladder-writer-1b.json` (sha `de2920392104`)<br>recorded model outputs = `bench/model-write/out/writer-1b.jsonl` (sha `ec8f30e2d499`)
Note: 64 recorded replies (8 distinct), 8 output groups, 1024 gold fields per rung. Within an output group the recorded rows are greedy repeats of the same task, so the field-level McNemar columns are optimistic and are shown as descriptive; the sign test over output groups is the statistic this paper leans on.
Note: the ladder report itself is an artifact: `bench/tolerance/out/ladder-writer-1b.json` re-reads `bench/model-write/out/writer-1b.jsonl` with readers built from the criteria option domain.
Note: of the 64 recorded replies, 40 begin with a code fence, 0 parse as JSON as-is, and 0 contain JSON even inside the fence — including the replies produced under the "write it as JSON" instruction. L0 (strict JSON) therefore scores 0 by construction of the corpus, not because the reader is broken.
Note: collection provenance recorded at capture time: input sha `ec8f30e2d499`; see `bench/tolerance/RESULTS.md` for the full stamp set (implementation commit, source fingerprint, scorer fingerprint, criteria fingerprint, dependency releases).
Note: L0 (strict JSON) and L7 (external JSON repair over raw bytes) are BRACKETS, not formats we ship.
Note: L7 is measured at the repair library's own defaults: `@isdk/json-repair@0.2.0+5dd9e86` read these bytes, and the release the rung means is pinned by `REPAIR_BRACKET` in `bench/tolerance/ladder.mts` (a different minor is refused as an instrument defect, ISSUES I-40).
Note: what that library makes of these bytes: at best 81.3, and 0 on 6 of 8 output groups — it locates a brace-shaped fragment inside fence and prose, and there is nothing to locate in bytes that carry labels and margins only.
Note: L6 (`boundaries: any-field-line`) measures a rule the specification has NOT adopted (ISSUES I-11 open); the L1/L2 pair exposes the case-folding question that is still open (I-32).

<!-- END TABLE ladder -->

<!-- BEGIN TABLE criteria -->

**The criteria package: what the tolerance rungs are defined on**

| implementation | role | graded pass | graded fail | ungraded probe | skipped |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `nobj-ref` | reference | 165 | 0 | 6 | 0 |
| `nobj-py` | core | 85 | 0 | 6 | 80 |

| claim | denominator | value |
| :--- | ---: | ---: |
| engineering conformance of the reference implementation | 165 graded cases | 165/165 |
| core-profile independence (second implementation, written from the profile text) | 85 graded cases | 85/85 |
| cross-implementation coverage | 165 graded cases | 85 (52%) |
| divergences among jointly graded cases | 85 | 0 |
| open disagreements (no expected value in the corpus) | not counted | 5 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: generated report = `conformance/REPORT.json` (sha `908a061fc853`)
Note: suite `nobj-conformance/0.1.0`, corpus fingerprint `3f9da5ce5c65`
Note: This table measures IMPLEMENTATIONS, not models. It is cited for construct validity: the ladder rungs are option values in the criteria package (`OPTION_DOMAINS`), each with adjudicated cases, so “one rung looser” is a defined operation rather than a description of one parser.
Note: skipped reasons on the second implementation: {"requires profile 'full'":79,"render examples are not covered by this implementation":1} — cross-implementation agreement therefore covers only 52% of graded cases.

<!-- END TABLE criteria -->

<!-- BEGIN TABLE controls -->

**Two controls that keep the read-side result from being an artifact**

_no message given (the model cannot have read the facts)_:

| model | format arm | acc% with no message | n |
| :--- | ---: | ---: | ---: |
| MiniCPM5-1B | `json` | 0.0 [0.0±5.7] | 30 |
| MiniCPM5-1B | `nobj` | 0.0 [0.0±5.7] | 30 |
| MiniCPM5-1B | `prose` | 0.0 [0.0±5.7] | 30 |
| MiniCPM5-1B | `yaml` | 0.0 [0.0±5.7] | 30 |
| Qwen3.5-0.8B-Q4_0 | `nobj` | 3.3 [3.3±8.0] | 30 |
| Qwen3.5-0.8B-Q4_0 | `prose` | 3.3 [3.3±8.0] | 30 |
| Qwen3.5-0.8B-Q4_0 | `yaml` | 3.3 [3.3±8.0] | 30 |
| Qwen3.5-2B-Q4_K_M | `nobj` | 0.0 [0.0±5.7] | 30 |
| Qwen3.5-2B-Q4_K_M | `prose` | 0.0 [0.0±5.7] | 30 |
| Qwen3.5-2B-Q4_K_M | `yaml` | 0.0 [0.0±5.7] | 30 |

_the YAML arms are YAML 1.2 (js-yaml), including the hazard arm_:

| depth | arm | parse | top-level keys |
| :--- | ---: | ---: | ---: |
| `depth=1` | `yaml` | parses | top-level keys=18 |
| `depth=1` | `yaml_hazard` | parses | top-level keys=19 |
| `depth=1` | `yaml_ind4` | parses | top-level keys=18 |
| `depth=3` | `yaml` | parses | top-level keys=7 |
| `depth=3` | `yaml_hazard` | parses | top-level keys=8 |
| `depth=3` | `yaml_ind4` | parses | top-level keys=7 |
| `depth=6` | `yaml` | parses | top-level keys=4 |
| `depth=6` | `yaml_hazard` | parses | top-level keys=5 |
| `depth=6` | `yaml_ind4` | parses | top-level keys=4 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: leak control 1B = `bench/model-read/out/1b-cs-leak.jsonl` (sha `0f5ad950c6fe`)<br>leak control 2B = `bench/model-read/out/leak-2b.jsonl` (sha `1959b71a5369`)<br>leak control 0.8B = `bench/model-read/out/leak-08b.jsonl` (sha `6440a29a75b1`)
Note: The leak arms are small by design (they are a check that the corpus has no parametric answer to copy, not an effect size) — cite the n, not a percentage alone.
Note: The hazard arm uses anchors/aliases, `<<` merge keys, block scalars, `!!str` tags and bare `yes`/`no`: it is legal YAML that a YAML-competent reader must still handle, so a low score on it is not a strawman.

<!-- END TABLE controls -->

<!-- BEGIN TABLE runs -->

**Recorded runs cited by the manuscript**

| file | rows | model | lang | arm | qstyle | decode blocks | depths | payloads | constraint | sha12 | capture stamp | serving config |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `keys6-en-vk.jsonl` | 144 | MiniCPM5-1B-Q4_K_M | en | cs | natural | protocol | 1 4 7 | 8 | none | c5f9ec2384cd | — (pre-provenance) | — (not recorded) |
| `keys7-2b-en.jsonl` | 168 | Qwen3.5-2B-Q4_K_M | en | cs | natural | protocol | 1 4 7 | 8 | none | 746da8fb0160 | — (pre-provenance) | — (not recorded) |
| `keys1b-en-cpu.jsonl` | 144 | MiniCPM5-1B-Q4_K_M | en | cs | natural | protocol | 1 4 7 | 8 | none | 0a26a74b4c40 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/MiniCPM5-1B-Q4_K_M.gguf` · build=b12187-cf659f240 |
| `keys1b-en-cpu-rare.jsonl` | 24 | MiniCPM5-1B-Q4_K_M | en | cs | natural | protocol | 1 4 7 | 8 | none | 4e6d4c0c4d60 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/MiniCPM5-1B-Q4_K_M.gguf` · build=b12187-cf659f240 |
| `rare-en-vk.jsonl` | 24 | MiniCPM5-1B-Q4_K_M | en | cs | natural | protocol | 1 4 7 | 8 | none | 4fbd6bc5237e | — (pre-provenance) | — (not recorded) |
| `keys6-zh-1b.jsonl` | 144 | MiniCPM5-1B-Q4_K_M | zh | cs | natural | protocol | 1 4 7 | 8 | none | b38a7c6dde6a | — (pre-provenance) | — (not recorded) |
| `keys3-zh-2b.jsonl` | 72 | Qwen3.5-2B-Q4_K_M | zh | cs | natural | protocol | 1 4 7 | 8 | none | 14dfb886ea9c | — (pre-provenance) | — (not recorded) |
| `keys6-en-vk-08b.jsonl` | 144 | Qwen3.5-0.8B-Q4_0 | en | cs | natural | protocol | 1 4 7 | 8 | none | 23cbcd1f4e91 | stored | n_ctx=? · alias=`llama-server` · build=b12844-db1165480 |
| `scale-08b-en.jsonl` | 144 | Qwen3.5-0.8B-Q4_0 | en | cs | natural | protocol replicate | 1 4 7 | 3 | none | e331e71244d1 | stored | n_ctx=? · alias=`llama-server` · build=b12844-db1165480 |
| `keys3-en-vk-instr.jsonl` | 72 | MiniCPM5-1B-Q4_K_M | en | cs | instr | protocol | 1 4 7 | 8 | none | 7f5b693f8630 | — (pre-provenance) | — (not recorded) |
| `keys3-en-vk-fieldref.jsonl` | 72 | MiniCPM5-1B-Q4_K_M | en | cs | fieldref | protocol | 1 4 7 | 8 | none | 64c5a2f7c4ec | — (pre-provenance) | — (not recorded) |
| `fixed-en-cpu.jsonl` | 252 | MiniCPM5-1B-fixed | en | cs | undefined | protocol replicate | 1 4 7 | 4 | none | 06cb8dbb6c90 | — (pre-provenance) | — (not recorded) |
| `1b-cs-en-vk.jsonl` | 252 | MiniCPM5-1B | en | cs | undefined | protocol replicate | 1 4 7 | 4 | none | f452301379e6 | — (pre-provenance) | — (not recorded) |
| `scale-2b-en.jsonl` | 144 | Qwen3.5-2B-Q4_K_M | en | cs | undefined | protocol replicate | 1 4 7 | 3 | none | 53750c52164c | — (pre-provenance) | — (not recorded) |
| `scale-4b-en.jsonl` | 144 | Qwen3.5-4B-Q4_K_M | en | cs | undefined | protocol replicate | 1 4 7 | 3 | none | 6587298d8e90 | — (pre-provenance) | — (not recorded) |
| `fixed-zh-cpu.jsonl` | 36 | MiniCPM5-1B-fixed | zh | cs | undefined | protocol | 1 4 7 | 3 | none | 11f3dfaf42e0 | — (pre-provenance) | — (not recorded) |
| `1b-cs-leak.jsonl` | 8 | MiniCPM5-1B | en | leak | undefined | protocol | 4 | 2 | none | 0f5ad950c6fe | — (pre-provenance) | — (not recorded) |
| `leak-2b.jsonl` | 6 | Qwen3.5-2B-Q4_K_M | en | leak | undefined | protocol | 4 | 2 | none | 1959b71a5369 | — (pre-provenance) | — (not recorded) |
| `leak-08b.jsonl` | 6 | Qwen3.5-0.8B-Q4_0 | en | leak | natural | protocol | 4 | 2 | none | 6440a29a75b1 | stored | n_ctx=? · alias=`llama-server` · build=b12844-db1165480 |
| `register-en-1b.jsonl` | 120 | MiniCPM5-1B-Q4_K_M | en | cs | natural | protocol | 1 4 7 | 8 | none | 7514cb0db000 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/MiniCPM5-1B-Q4_K_M.gguf` · build=b12627-225a5345b |
| `register-zh-1b.jsonl` | 96 | MiniCPM5-1B-Q4_K_M | zh | cs | natural | protocol | 1 4 7 | 8 | none | dd20ed8fa650 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/MiniCPM5-1B-Q4_K_M.gguf` · build=b12627-225a5345b |
| `register-en-2b.jsonl` | 120 | Qwen3.5-2B-Q4_K_M | en | cs | natural | protocol | 1 4 7 | 8 | none | 5538e07e1f90 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/Qwen3.5-2B-Q4_K_M.gguf` · build=b12627-225a5345b |
| `register-zh-2b.jsonl` | 96 | Qwen3.5-2B-Q4_K_M | zh | cs | natural | protocol | 1 4 7 | 8 | none | 3afc76a98fc8 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/Qwen3.5-2B-Q4_K_M.gguf` · build=b12627-225a5345b |
| `register-en-4b.jsonl` | 120 | Qwen3.5-4B-Q4_K_M | en | cs | natural | protocol | 1 4 7 | 8 | none | a58c9d361736 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/Qwen3.5-4B-Q4_K_M.gguf` · build=b12627-225a5345b |
| `register-zh-4b.jsonl` | 96 | Qwen3.5-4B-Q4_K_M | zh | cs | natural | protocol | 1 4 7 | 8 | none | 43e8b9fb0c29 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/Qwen3.5-4B-Q4_K_M.gguf` · build=b12627-225a5345b |
| `indent3-en-1b.jsonl` | 84 | MiniCPM5-1B-Q4_K_M | en | cs | natural | protocol | 1 4 7 | 4 | none | 411d03584308 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/MiniCPM5-1B-Q4_K_M.gguf` · build=b12187-cf659f240 |
| `indent3-en-2b.jsonl` | 84 | Qwen3.5-2B-Q4_K_M | en | cs | natural | protocol | 1 4 7 | 4 | none | 3cdb2351383f | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/Qwen3.5-2B-Q4_K_M.gguf` · build=b12627-225a5345b |
| `indent3-en-4b.jsonl` | 84 | Qwen3.5-4B-Q4_K_M | en | cs | natural | protocol | 1 4 7 | 4 | none | c3712593f2de | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/Qwen3.5-4B-Q4_K_M.gguf` · build=b12627-225a5345b |
| `indent3-zh-1b.jsonl` | 84 | MiniCPM5-1B-Q4_K_M | zh | cs | natural | protocol | 1 4 7 | 4 | none | 2aae4420bc72 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/MiniCPM5-1B-Q4_K_M.gguf` · build=b12187-cf659f240 |
| `indent3-zh-2b.jsonl` | 84 | Qwen3.5-2B-Q4_K_M | zh | cs | natural | protocol | 1 4 7 | 4 | none | 7dcb56ca0333 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/Qwen3.5-2B-Q4_K_M.gguf` · build=b12627-225a5345b |
| `ragged-en-1b.jsonl` | 60 | MiniCPM5-1B-Q4_K_M | en | cs | natural | protocol | 1 4 7 | 4 | none | 6d743a3900ef | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/MiniCPM5-1B-Q4_K_M.gguf` · build=b12187-cf659f240 |
| `ragged-zh-1b.jsonl` | 60 | MiniCPM5-1B-Q4_K_M | zh | cs | natural | protocol | 1 4 7 | 4 | none | 422865c16867 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/MiniCPM5-1B-Q4_K_M.gguf` · build=b12187-cf659f240 |
| `ragged-en-2b.jsonl` | 60 | Qwen3.5-2B-Q4_K_M | en | cs | natural | protocol | 1 4 7 | 4 | none | ddfd23e18a41 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/Qwen3.5-2B-Q4_K_M.gguf` · build=b12627-225a5345b |
| `ragged-zh-2b.jsonl` | 60 | Qwen3.5-2B-Q4_K_M | zh | cs | natural | protocol | 1 4 7 | 4 | none | 7791047ea96f | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/Qwen3.5-2B-Q4_K_M.gguf` · build=b12627-225a5345b |
| `indentcopy-1b.jsonl` | 28 | MiniCPM5-1B-Q4_K_M | en | copy task | n/a | protocol (greedy) | 7 margin layouts | Kiln Row Rookery Steps Sand Gap Farm Weir Cottage | none | 416aee7219a1 | — (pre-provenance) | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/MiniCPM5-1B-Q4_K_M.gguf` · build=b12187-cf659f240 |
| `indentcopy-2b.jsonl` | 28 | Qwen3.5-2B-Q4_K_M | en | copy task | n/a | protocol (greedy) | 7 margin layouts | Kiln Row Rookery Steps Sand Gap Farm Weir Cottage | none | f0f592ba0768 | — (pre-provenance) | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/Qwen3.5-2B-Q4_K_M.gguf` · build=b12844-db1165480 |
| `writer-1b.jsonl` | 64 | MiniCPM5-1B-Q4_K_M | undefined | freeform json nobj yaml | undefined | protocol | undefined | 16 | none | ec8f30e2d499 | — (pre-provenance) | — (not recorded) |
| `writer-2b.jsonl` | 64 | Qwen3.5-2B-Q4_K_M | undefined | freeform json nobj yaml | undefined | protocol | undefined | 16 | none | 18fb5e17b15d | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/MiniCPM5-1B-Q4_K_M.gguf` · build=b12187-cf659f240 |
| `cd-line-display-1b.jsonl` | 16 | MiniCPM5-1B-Q4_K_M | undefined | nobj | undefined | protocol | undefined | 16 | line/display | 0cc54828d685 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/MiniCPM5-1B-Q4_K_M.gguf` · build=b12187-cf659f240 |
| `cd-line-abbrev-1b.jsonl` | 16 | MiniCPM5-1B-Q4_K_M | undefined | nobj | undefined | protocol | undefined | 16 | line/abbrev | f0d86836e01e | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/MiniCPM5-1B-Q4_K_M.gguf` · build=b12187-cf659f240 |
| `cd-line-opaque-1b.jsonl` | 16 | MiniCPM5-1B-Q4_K_M | undefined | nobj | undefined | protocol | undefined | 16 | line/opaque | 0d8d71104444 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/MiniCPM5-1B-Q4_K_M.gguf` · build=b12187-cf659f240 |
| `cd-json-display-1b.jsonl` | 16 | MiniCPM5-1B-Q4_K_M | undefined | json | undefined | protocol | undefined | 16 | json/display | e8dcdd8e93e5 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/MiniCPM5-1B-Q4_K_M.gguf` · build=b12187-cf659f240 |
| `cd-json-object-1b.jsonl` | 16 | MiniCPM5-1B-Q4_K_M | undefined | json | undefined | protocol | undefined | 16 | json-object/display | 9e851cee4e39 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/MiniCPM5-1B-Q4_K_M.gguf` · build=b12187-cf659f240 |
| `cd-line-display-2b.jsonl` | 16 | Qwen3.5-2B-Q4_K_M | undefined | nobj | undefined | protocol | undefined | 16 | line/display | 5c36ac0a0303 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/Qwen3.5-2B-Q4_K_M.gguf` · build=b12187-cf659f240 |
| `cd-line-abbrev-2b.jsonl` | 16 | Qwen3.5-2B-Q4_K_M | undefined | nobj | undefined | protocol | undefined | 16 | line/abbrev | db90c9d6e6ac | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/Qwen3.5-2B-Q4_K_M.gguf` · build=b12187-cf659f240 |
| `cd-line-opaque-2b.jsonl` | 16 | Qwen3.5-2B-Q4_K_M | undefined | nobj | undefined | protocol | undefined | 16 | line/opaque | 7ac9f89f4673 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/Qwen3.5-2B-Q4_K_M.gguf` · build=b12187-cf659f240 |
| `cd-json-display-2b.jsonl` | 16 | Qwen3.5-2B-Q4_K_M | undefined | json | undefined | protocol | undefined | 16 | json/display | 01b37273f332 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/Qwen3.5-2B-Q4_K_M.gguf` · build=b12187-cf659f240 |
| `cd-json-object-2b.jsonl` | 16 | Qwen3.5-2B-Q4_K_M | undefined | json | undefined | protocol | undefined | 16 | json-object/display | 9a63da2d2958 | stored | n_ctx=? · alias=`/home/riceball/.local/share/ai/brain/Qwen3.5-2B-Q4_K_M.gguf` · build=b12187-cf659f240 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: (no recorded run behind this table)
Note: `serving config` = what the collector read off the serving process (`GET /props`): context size, model alias, build. Context size alone can move an accuracy number, so a run whose server is unknown is marked, not assumed. Runs recorded before that stamp existed show `— (not recorded)`, which is the honest reading of a file name like `fixed-en-cpu`.
Note: this column caught a collection error: a probe file named for a larger model carried rows that a smaller model had answered, because that server still held the port. The rows were re-collected, and the probe collector now refuses to write anything when the model the serving process reports does not match the model the run claims (`bench/model-write/indent-copy.mts`), so the same mistake cannot reach a table again
Note: `capture stamp` = whether the JSONL rows carry the `code` provenance object (implementation commit, source fingerprint, scorer fingerprint, criteria fingerprint). Rows recorded before that rule was introduced carry only the file sha plus the protocol document, and the manuscript says so rather than calling them reproducible.

<!-- END TABLE runs -->

---

## Appendix C — The punctuation grids in full

Twenty arms, all of them moving one thing at a time in the prompt the model **reads**: ten put a mark at the
end of every value line or change the gap behind the separator (Table `stop`), ten change which script the
block's marks come from, including a full-width `：` inside English content and a block whose marks cross in
both directions at once (Table `coherence`), and Table `token-forms` reads the same edges off the serving
tokenizer. Arms are defined in `bench/model-read/serialization-arms.mts` and pinned by
`serialization-arms.test.mts`: cut an arm's own mark out and the arm is the baseline byte for byte, in both
languages and at depth 1/4/7; container lines always keep the baseline bytes, so a value-edge arm is not a
section-marker arm in disguise.

Two pairs of arms are byte-identical in English by construction (the width contrast is Chinese-only) and
inside one pass differ by 0.0-0.3 pp; five coherence arms were collected twice in independent passes,
where identical bytes moved at most 0.3 pp. That is this serving stack's run-to-run jitter and it is the
floor under every number in these grids: contrasts smaller than it are reported as n.s., not ranked.
Scoring cannot manufacture these differences either: `bench/lib/answer-score.mts` strips trailing terminator
marks from an answer before comparing, because the model mirrors the mark it read.

Every cell is a paired comparison against that model's own baseline in the same pass, and the coherence grid
carries a `pass` column rather than a pooled estimate: the arms' signs are not comparable across tiers.

<!-- BEGIN TABLE stop -->

**Where a value stops and where it begins: what the reading prompt may put at the edge of a value**

_1B, lang=en: same payload, keys, values, order, depth and questions; only the punctuation written into the reading prompt changes_

| what moves in the prompt | acc% | noans% | acc\|ans% (answered only) | n | Δ vs bare (pp) | paired McNemar vs bare | mean tokens | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| bare `Key: value` | 92.2 | 0.0 | 92.2 | 360 | — | (reference) | 475.1 | +0.0% |
| value ends `.` | 91.4 | 0.0 | 91.4 | 360 | -0.8 | 7/4 n.s. | 476.1 | +0.2% |
| value ends `;` | 91.7 | 0.0 | 91.7 | 360 | -0.6 | 3/1 n.s. | 476.1 | +0.2% |
| value ends `,` | 91.4 | 0.0 | 91.4 | 360 | -0.8 | 6/3 n.s. | 476.1 | +0.2% |
| value ends `!` | 89.2 | 0.0 | 89.2 | 360 | -3.1 | 13/2 p<0.01 | 476.1 | +0.2% |
| value ends `.` — the same bytes as the row above | 91.4 | 0.0 | 91.4 | 360 | -0.8 | 7/4 n.s. | 476.1 | +0.2% |
| value then two spaces | 84.7 | 0.0 | 84.7 | 360 | -7.5 | 27/0 p<0.01 | 476.1 | +0.2% |
| `:` then value, no space | 91.7 | 0.0 | 91.7 | 360 | -0.6 | 8/6 n.s. | 459.9 | -3.2% |
| `:` then two spaces | 90.0 | 0.6 | 90.5 | 360 | -2.2 | 9/1 p<0.05 | 523.1 | +10.1% |
| no space after `:` — the same bytes as the row above | 91.4 | 0.0 | 91.4 | 360 | -0.8 | 9/6 n.s. | 459.9 | -3.2% |

_depth profile of the same pass (question-level accuracy by payload depth)_

| what moves in the prompt | d1 | d4 | d7 | d7 − d1 (pp) |
| :--- | ---: | ---: | ---: | ---: |
| bare `Key: value` | 94.2 | 90.8 | 91.7 | -2.5 |
| value ends `.` | 95.0 | 90.0 | 89.2 | -5.8 |
| value ends `;` | 94.2 | 89.2 | 91.7 | -2.5 |
| value ends `,` | 92.5 | 88.3 | 93.3 | +0.8 |
| value ends `!` | 88.3 | 90.0 | 89.2 | +0.8 |
| value ends `.` — the same bytes as the row above | 95.0 | 90.0 | 89.2 | -5.8 |
| value then two spaces | 86.7 | 83.3 | 84.2 | -2.5 |
| `:` then value, no space | 93.3 | 93.3 | 88.3 | -5.0 |
| `:` then two spaces | 90.8 | 90.8 | 88.3 | -2.5 |
| no space after `:` — the same bytes as the row above | 93.3 | 92.5 | 88.3 | -5.0 |

_1B, lang=zh: same payload, keys, values, order, depth and questions; only the punctuation written into the reading prompt changes_

| what moves in the prompt | acc% | noans% | acc\|ans% (answered only) | n | Δ vs bare (pp) | paired McNemar vs bare | mean tokens | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| bare `键： value` | 24.2 | 66.7 | 72.5 | 360 | — | (reference) | 556.8 | +0.0% |
| value ends `。` | 28.1 | 62.5 | 74.8 | 360 | +3.9 | 0/14 p<0.01 | 557.8 | +0.2% |
| value ends `；` | 25.6 | 62.5 | 68.1 | 360 | +1.4 | 6/11 n.s. | 557.8 | +0.2% |
| value ends `，` | 36.7 | 50.0 | 73.3 | 360 | +12.5 | 1/46 p<0.01 | 557.8 | +0.2% |
| value ends `！` | 26.7 | 66.7 | 80.0 | 360 | +2.5 | 15/24 n.s. | 557.8 | +0.2% |
| value ends ASCII `.` (mark from the other script) | 28.3 | 62.5 | 75.6 | 360 | +4.2 | 1/16 p<0.01 | 557.8 | +0.2% |
| value then two spaces | 28.1 | 62.5 | 74.8 | 360 | +3.9 | 1/15 p<0.01 | 557.8 | +0.2% |
| `：` then value, no space | 15.8 | 75.0 | 63.3 | 360 | -8.3 | 32/2 p<0.01 | 513.5 | -7.8% |
| `：` then two spaces | 25.0 | 66.7 | 75.0 | 360 | +0.8 | 1/4 n.s. | 604.8 | +8.6% |
| ASCII `:` then value, no space | 16.4 | 75.0 | 65.6 | 360 | -7.8 | 32/4 p<0.01 | 518.5 | -6.9% |

_depth profile of the same pass (question-level accuracy by payload depth)_

| what moves in the prompt | d1 | d4 | d7 | d7 − d1 (pp) |
| :--- | ---: | ---: | ---: | ---: |
| bare `键： value` | 27.5 | 28.3 | 16.7 | -10.8 |
| value ends `。` | 28.3 | 28.3 | 27.5 | -0.8 |
| value ends `；` | 25.0 | 26.7 | 25.0 | +0.0 |
| value ends `，` | 56.7 | 28.3 | 25.0 | -31.7 |
| value ends `！` | 43.3 | 20.0 | 16.7 | -26.7 |
| value ends ASCII `.` (mark from the other script) | 29.2 | 28.3 | 27.5 | -1.7 |
| value then two spaces | 29.2 | 27.5 | 27.5 | -1.7 |
| `：` then value, no space | 17.5 | 14.2 | 15.8 | -1.7 |
| `：` then two spaces | 29.2 | 28.3 | 17.5 | -11.7 |
| ASCII `:` then value, no space | 18.3 | 14.2 | 16.7 | -1.7 |

_2B, lang=en: same payload, keys, values, order, depth and questions; only the punctuation written into the reading prompt changes_

| what moves in the prompt | acc% | noans% | acc\|ans% (answered only) | n | Δ vs bare (pp) | paired McNemar vs bare | mean tokens | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| bare `Key: value` | 94.7 | 0.0 | 94.7 | 360 | — | (reference) | 519.8 | +0.0% |
| value ends `.` | 93.6 | 0.0 | 93.6 | 360 | -1.1 | 6/2 n.s. | 567.8 | +9.2% |
| value ends `;` | 93.1 | 0.0 | 93.1 | 360 | -1.7 | 8/2 p<0.10 | 567.8 | +9.2% |
| value ends `,` | 92.5 | 0.0 | 92.5 | 360 | -2.2 | 9/1 p<0.05 | 567.8 | +9.2% |
| value ends `!` | 92.5 | 0.0 | 92.5 | 360 | -2.2 | 10/2 p<0.05 | 567.8 | +9.2% |
| value ends `.` — the same bytes as the row above | 93.6 | 0.0 | 93.6 | 360 | -1.1 | 6/2 n.s. | 567.8 | +9.2% |
| value then two spaces | 94.7 | 0.0 | 94.7 | 360 | +0.0 | 3/3 n.s. | 520.8 | +0.2% |
| `:` then value, no space | 93.3 | 0.0 | 93.3 | 360 | -1.4 | 8/3 n.s. | 502.6 | -3.3% |
| `:` then two spaces | 93.3 | 0.0 | 93.3 | 360 | -1.4 | 7/2 p<0.10 | 567.8 | +9.2% |
| no space after `:` — the same bytes as the row above | 93.3 | 0.0 | 93.3 | 360 | -1.4 | 8/3 n.s. | 502.6 | -3.3% |

_depth profile of the same pass (question-level accuracy by payload depth)_

| what moves in the prompt | d1 | d4 | d7 | d7 − d1 (pp) |
| :--- | ---: | ---: | ---: | ---: |
| bare `Key: value` | 95.0 | 94.2 | 95.0 | +0.0 |
| value ends `.` | 94.2 | 92.5 | 94.2 | +0.0 |
| value ends `;` | 92.5 | 92.5 | 94.2 | +1.7 |
| value ends `,` | 92.5 | 92.5 | 92.5 | +0.0 |
| value ends `!` | 92.5 | 92.5 | 92.5 | +0.0 |
| value ends `.` — the same bytes as the row above | 94.2 | 92.5 | 94.2 | +0.0 |
| value then two spaces | 93.3 | 93.3 | 97.5 | +4.2 |
| `:` then value, no space | 91.7 | 92.5 | 95.8 | +4.2 |
| `:` then two spaces | 92.5 | 91.7 | 95.8 | +3.3 |
| no space after `:` — the same bytes as the row above | 91.7 | 92.5 | 95.8 | +4.2 |

_2B, lang=zh: same payload, keys, values, order, depth and questions; only the punctuation written into the reading prompt changes_

| what moves in the prompt | acc% | noans% | acc\|ans% (answered only) | n | Δ vs bare (pp) | paired McNemar vs bare | mean tokens | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| bare `键： value` | 91.1 | 0.0 | 91.1 | 360 | — | (reference) | 606.9 | +0.0% |
| value ends `。` | 90.0 | 0.0 | 90.0 | 360 | -1.1 | 5/1 n.s. | 654.9 | +7.9% |
| value ends `；` | 91.4 | 0.0 | 91.4 | 360 | +0.3 | 2/3 n.s. | 654.9 | +7.9% |
| value ends `，` | 91.7 | 0.0 | 91.7 | 360 | +0.6 | 2/4 n.s. | 654.9 | +7.9% |
| value ends `！` | 89.2 | 0.0 | 89.2 | 360 | -1.9 | 11/4 p<0.10 | 654.9 | +7.9% |
| value ends ASCII `.` (mark from the other script) | 90.3 | 0.0 | 90.3 | 360 | -0.8 | 4/1 n.s. | 654.9 | +7.9% |
| value then two spaces | 90.8 | 0.0 | 90.8 | 360 | -0.3 | 3/2 n.s. | 607.9 | +0.2% |
| `：` then value, no space | 91.1 | 0.0 | 91.1 | 360 | +0.0 | 2/2 n.s. | 561.9 | -7.4% |
| `：` then two spaces | 91.4 | 0.0 | 91.4 | 360 | +0.3 | 2/3 n.s. | 654.9 | +7.9% |
| ASCII `:` then value, no space | 90.6 | 0.0 | 90.6 | 360 | -0.6 | 4/2 n.s. | 558.9 | -7.9% |

_depth profile of the same pass (question-level accuracy by payload depth)_

| what moves in the prompt | d1 | d4 | d7 | d7 − d1 (pp) |
| :--- | ---: | ---: | ---: | ---: |
| bare `键： value` | 92.5 | 91.7 | 89.2 | -3.3 |
| value ends `。` | 90.0 | 91.7 | 88.3 | -1.7 |
| value ends `；` | 91.7 | 92.5 | 90.0 | -1.7 |
| value ends `，` | 91.7 | 92.5 | 90.8 | -0.8 |
| value ends `！` | 90.0 | 90.8 | 86.7 | -3.3 |
| value ends ASCII `.` (mark from the other script) | 90.8 | 91.7 | 88.3 | -2.5 |
| value then two spaces | 90.8 | 91.7 | 90.0 | -0.8 |
| `：` then value, no space | 92.5 | 91.7 | 89.2 | -3.3 |
| `：` then two spaces | 91.7 | 92.5 | 90.0 | -1.7 |
| ASCII `:` then value, no space | 91.7 | 91.7 | 88.3 | -3.3 |

_4B, lang=en: same payload, keys, values, order, depth and questions; only the punctuation written into the reading prompt changes_

| what moves in the prompt | acc% | noans% | acc\|ans% (answered only) | n | Δ vs bare (pp) | paired McNemar vs bare | mean tokens | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| bare `Key: value` | 100.0 | 0.0 | 100.0 | 360 | — | (reference) | 519.8 | +0.0% |
| value ends `.` | 100.0 | 0.0 | 100.0 | 360 | +0.0 | 0/0 no discordant pairs | 567.8 | +9.2% |
| value ends `;` | 100.0 | 0.0 | 100.0 | 360 | +0.0 | 0/0 no discordant pairs | 567.8 | +9.2% |
| value ends `,` | 100.0 | 0.0 | 100.0 | 360 | +0.0 | 0/0 no discordant pairs | 567.8 | +9.2% |
| value ends `!` | 100.0 | 0.0 | 100.0 | 360 | +0.0 | 0/0 no discordant pairs | 567.8 | +9.2% |
| value ends `.` — the same bytes as the row above | 100.0 | 0.0 | 100.0 | 360 | +0.0 | 0/0 no discordant pairs | 567.8 | +9.2% |
| value then two spaces | 100.0 | 0.0 | 100.0 | 360 | +0.0 | 0/0 no discordant pairs | 520.8 | +0.2% |
| `:` then value, no space | 100.0 | 0.0 | 100.0 | 360 | +0.0 | 0/0 no discordant pairs | 502.6 | -3.3% |
| `:` then two spaces | 100.0 | 0.0 | 100.0 | 360 | +0.0 | 0/0 no discordant pairs | 567.8 | +9.2% |
| no space after `:` — the same bytes as the row above | 100.0 | 0.0 | 100.0 | 360 | +0.0 | 0/0 no discordant pairs | 502.6 | -3.3% |

_depth profile of the same pass (question-level accuracy by payload depth)_

| what moves in the prompt | d1 | d4 | d7 | d7 − d1 (pp) |
| :--- | ---: | ---: | ---: | ---: |
| bare `Key: value` | 100.0 | 100.0 | 100.0 | +0.0 |
| value ends `.` | 100.0 | 100.0 | 100.0 | +0.0 |
| value ends `;` | 100.0 | 100.0 | 100.0 | +0.0 |
| value ends `,` | 100.0 | 100.0 | 100.0 | +0.0 |
| value ends `!` | 100.0 | 100.0 | 100.0 | +0.0 |
| value ends `.` — the same bytes as the row above | 100.0 | 100.0 | 100.0 | +0.0 |
| value then two spaces | 100.0 | 100.0 | 100.0 | +0.0 |
| `:` then value, no space | 100.0 | 100.0 | 100.0 | +0.0 |
| `:` then two spaces | 100.0 | 100.0 | 100.0 | +0.0 |
| no space after `:` — the same bytes as the row above | 100.0 | 100.0 | 100.0 | +0.0 |

_4B, lang=zh: same payload, keys, values, order, depth and questions; only the punctuation written into the reading prompt changes_

| what moves in the prompt | acc% | noans% | acc\|ans% (answered only) | n | Δ vs bare (pp) | paired McNemar vs bare | mean tokens | Δ tokens |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| bare `键： value` | 90.8 | 0.0 | 90.8 | 360 | — | (reference) | 606.9 | +0.0% |
| value ends `。` | 91.1 | 0.0 | 91.1 | 360 | +0.3 | 0/1 n.s. | 654.9 | +7.9% |
| value ends `；` | 90.8 | 0.0 | 90.8 | 360 | +0.0 | 0/0 no discordant pairs | 654.9 | +7.9% |
| value ends `，` | 90.6 | 0.0 | 90.6 | 360 | -0.3 | 1/0 n.s. | 654.9 | +7.9% |
| value ends `！` | 90.6 | 0.0 | 90.6 | 360 | -0.3 | 7/6 n.s. | 654.9 | +7.9% |
| value ends ASCII `.` (mark from the other script) | 91.1 | 0.0 | 91.1 | 360 | +0.3 | 0/1 n.s. | 654.9 | +7.9% |
| value then two spaces | 90.8 | 0.0 | 90.8 | 360 | +0.0 | 0/0 no discordant pairs | 607.9 | +0.2% |
| `：` then value, no space | 90.6 | 0.0 | 90.6 | 360 | -0.3 | 1/0 n.s. | 561.9 | -7.4% |
| `：` then two spaces | 90.6 | 0.0 | 90.6 | 360 | -0.3 | 1/0 n.s. | 654.9 | +7.9% |
| ASCII `:` then value, no space | 90.8 | 0.0 | 90.8 | 360 | +0.0 | 0/0 no discordant pairs | 558.9 | -7.9% |

_depth profile of the same pass (question-level accuracy by payload depth)_

| what moves in the prompt | d1 | d4 | d7 | d7 − d1 (pp) |
| :--- | ---: | ---: | ---: | ---: |
| bare `键： value` | 91.7 | 91.7 | 89.2 | -2.5 |
| value ends `。` | 91.7 | 91.7 | 90.0 | -1.7 |
| value ends `；` | 91.7 | 91.7 | 89.2 | -2.5 |
| value ends `，` | 91.7 | 90.8 | 89.2 | -2.5 |
| value ends `！` | 90.8 | 91.7 | 89.2 | -1.7 |
| value ends ASCII `.` (mark from the other script) | 91.7 | 91.7 | 90.0 | -1.7 |
| value then two spaces | 91.7 | 91.7 | 89.2 | -2.5 |
| `：` then value, no space | 91.7 | 90.8 | 89.2 | -2.5 |
| `：` then two spaces | 91.7 | 90.8 | 89.2 | -2.5 |
| ASCII `:` then value, no space | 91.7 | 91.7 | 89.2 | -2.5 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: 1B en = `bench/model-read/out/stop-en-1b.jsonl` (sha `aa65157b7cfa`)<br>1B zh = `bench/model-read/out/stop-zh-1b.jsonl` (sha `292a429e44c4`)<br>2B en = `bench/model-read/out/stop-en-2b.jsonl` (sha `253e2fea93c5`)<br>2B zh = `bench/model-read/out/stop-zh-2b.jsonl` (sha `83aca252bd96`)<br>4B en = `bench/model-read/out/stop-en-4b.jsonl` (sha `f0f6f5c7803a`)<br>4B zh = `bench/model-read/out/stop-zh-4b.jsonl` (sha `91a9175c6823`)
Note: arms are defined in `bench/model-read/serialization-arms.mts` and pinned by `serialization-arms.test.mts`: cut the arm’s own mark off the end of every value line and the arm is the reference arm byte for byte, in both languages at depth 1/4/7; container lines always keep the reference bytes, so the treatment is a value edge and not a section marker
Note: the mark and the gap are separate factors, and in Chinese they cross: full-width `：` vs ASCII `:` x a space vs none is a 2x2 (`nobj`, `nobj_ascii`, `nobj_sep_tight`, `nobj_ascii_tight`), separating the width of the mark from the width of the gap behind it
Note: scoring cannot manufacture these differences: `bench/lib/answer-score.mts` strips trailing terminator marks from an answer before comparing, because the model mirrors the mark it read (`Q1: 柏林！`); a terminator that leaked into the answer line is scored identically to the bare arm
Note: the token columns come from the tokenizer of the model that ran the grid (`tokens-stop-*.json`), so a mark that costs accuracy while costing no tokens is visible as exactly that; Table `token-forms` shows what the tokenizer does at each edge
Note: the English block contains two pairs of arms that are BYTE-IDENTICAL by construction (the width contrast is Chinese-only). They differ by at most 0.3 pp: that is the serving stack's own run-to-run jitter, and it is the floor below which this design cannot resolve a punctuation effect - which is why the small English deltas are reported as n.s. rather than ranked
Note: the `!`/`！` row in the 2B Chinese block reads 89.2 against a 91.1 baseline. The same recorded replies scored 69.2 before `bench/lib/answer-score.mts` learned to strip a terminator the model mirrored out of the prompt, because its substring fallback needs an expected value of at least 3 characters and a two-character CJK value never reaches it: a 21.9 pp gap that belonged to the scorer. The raw text is unchanged and `analyze.mts --rescore=1` reproduces this column from it.
Note: the Chinese 1B blocks are dominated by the answer channel, not the comprehension channel: `noans%` (no usable answer - the model restates the questionnaire) moves 66.7 → 50.0 with a trailing `，` and 66.7 → 75.0 when the gap after `：` is removed, while accuracy AMONG ANSWERED questions stays inside 63.3–80.0 (n≈120 per arm, ±8.6). See §5.4 and Table `answer-protocol`

<!-- END TABLE stop -->

<!-- BEGIN TABLE token-forms -->

**What the tokenizer does at a value edge: same token count, different token**

_MiniCPM5-1B-Q4_K_M (the tokenizer of the model that ran the grid)_

| lang | line (`·`=space `⏎`=newline) | tokens | token sequence | token carrying the value edge |
| :--- | ---: | ---: | ---: | ---: |
| en | `Capital:·Berlin⏎` | 4 | `Capital` `:` `·Berlin` `⏎` | `·Berlin` |
| en | `Capital:·Berlin.⏎` | 4 | `Capital` `:` `·Berlin` `.⏎` | `·Berlin` |
| en | `Capital:·Berlin,⏎` | 4 | `Capital` `:` `·Berlin` `,⏎` | `·Berlin` |
| en | `Capital:·Berlin!⏎` | 4 | `Capital` `:` `·Berlin` `!⏎` | `·Berlin` |
| en | `Capital:·Berlin··⏎` | 4 | `Capital` `:` `·Berlin` `··⏎` | `·Berlin` |
| en | `Capital:Berlin⏎` | 4 | `Capital` `:` `Berlin` `⏎` | `Berlin` |
| en | `Capital:··Berlin⏎` | 5 | `Capital` `:` `·` `·Berlin` `⏎` | `·Berlin` |
| zh | `首都：·柏林⏎` | 5 | `首都` `：` `·` `柏林` `⏎` | `柏林` |
| zh | `首都：柏林⏎` | 4 | `首都` `：` `柏林` `⏎` | `柏林` |
| zh | `首都:·柏林⏎` | 5 | `首都` `:` `·` `柏林` `⏎` | `柏林` |
| zh | `首都:柏林⏎` | 4 | `首都` `:` `柏林` `⏎` | `柏林` |
| zh | `首都：··柏林⏎` | 6 | `首都` `：` `·` `·` `柏林` `⏎` | `柏林` |
| zh | `首都：·柏林。⏎` | 5 | `首都` `：` `·` `柏林` `。⏎` | `柏林` |
| zh | `首都：·柏林.⏎` | 5 | `首都` `：` `·` `柏林` `.⏎` | `柏林` |
| zh | `首都：·柏林··⏎` | 5 | `首都` `：` `·` `柏林` `··⏎` | `柏林` |

_Qwen3.5-2B-Q4_K_M (the tokenizer of the model that ran the grid)_

| lang | line (`·`=space `⏎`=newline) | tokens | token sequence | token carrying the value edge |
| :--- | ---: | ---: | ---: | ---: |
| en | `Capital:·Berlin⏎` | 4 | `Capital` `:` `·Berlin` `⏎` | `·Berlin` |
| en | `Capital:·Berlin.⏎` | 5 | `Capital` `:` `·Berlin` `.` `⏎` | `·Berlin` |
| en | `Capital:·Berlin,⏎` | 5 | `Capital` `:` `·Berlin` `,` `⏎` | `·Berlin` |
| en | `Capital:·Berlin!⏎` | 5 | `Capital` `:` `·Berlin` `!` `⏎` | `·Berlin` |
| en | `Capital:·Berlin··⏎` | 4 | `Capital` `:` `·Berlin` `··⏎` | `·Berlin` |
| en | `Capital:Berlin⏎` | 4 | `Capital` `:` `Berlin` `⏎` | `Berlin` |
| en | `Capital:··Berlin⏎` | 5 | `Capital` `:` `·` `·Berlin` `⏎` | `·Berlin` |
| zh | `首都：·柏林⏎` | 5 | `首都` `：` `·` `柏林` `⏎` | `柏林` |
| zh | `首都：柏林⏎` | 4 | `首都` `：` `柏林` `⏎` | `柏林` |
| zh | `首都:·柏林⏎` | 5 | `首都` `:` `·` `柏林` `⏎` | `柏林` |
| zh | `首都:柏林⏎` | 4 | `首都` `:` `柏林` `⏎` | `柏林` |
| zh | `首都：··柏林⏎` | 6 | `首都` `：` `·` `·` `柏林` `⏎` | `柏林` |
| zh | `首都：·柏林。⏎` | 6 | `首都` `：` `·` `柏林` `。` `⏎` | `柏林` |
| zh | `首都：·柏林.⏎` | 6 | `首都` `：` `·` `柏林` `.` `⏎` | `柏林` |
| zh | `首都：·柏林··⏎` | 5 | `首都` `：` `·` `柏林` `··⏎` | `柏林` |

_Qwen3.5-4B-Q4_K_M (the tokenizer of the model that ran the grid)_

| lang | line (`·`=space `⏎`=newline) | tokens | token sequence | token carrying the value edge |
| :--- | ---: | ---: | ---: | ---: |
| en | `Capital:·Berlin⏎` | 4 | `Capital` `:` `·Berlin` `⏎` | `·Berlin` |
| en | `Capital:·Berlin.⏎` | 5 | `Capital` `:` `·Berlin` `.` `⏎` | `·Berlin` |
| en | `Capital:·Berlin,⏎` | 5 | `Capital` `:` `·Berlin` `,` `⏎` | `·Berlin` |
| en | `Capital:·Berlin!⏎` | 5 | `Capital` `:` `·Berlin` `!` `⏎` | `·Berlin` |
| en | `Capital:·Berlin··⏎` | 4 | `Capital` `:` `·Berlin` `··⏎` | `·Berlin` |
| en | `Capital:Berlin⏎` | 4 | `Capital` `:` `Berlin` `⏎` | `Berlin` |
| en | `Capital:··Berlin⏎` | 5 | `Capital` `:` `·` `·Berlin` `⏎` | `·Berlin` |
| zh | `首都：·柏林⏎` | 5 | `首都` `：` `·` `柏林` `⏎` | `柏林` |
| zh | `首都：柏林⏎` | 4 | `首都` `：` `柏林` `⏎` | `柏林` |
| zh | `首都:·柏林⏎` | 5 | `首都` `:` `·` `柏林` `⏎` | `柏林` |
| zh | `首都:柏林⏎` | 4 | `首都` `:` `柏林` `⏎` | `柏林` |
| zh | `首都：··柏林⏎` | 6 | `首都` `：` `·` `·` `柏林` `⏎` | `柏林` |
| zh | `首都：·柏林。⏎` | 6 | `首都` `：` `·` `柏林` `。` `⏎` | `柏林` |
| zh | `首都：·柏林.⏎` | 6 | `首都` `：` `·` `柏林` `.` `⏎` | `柏林` |
| zh | `首都：·柏林··⏎` | 5 | `首都` `：` `·` `柏林` `··⏎` | `柏林` |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: 1B = `bench/model-read/out/tokenforms-stop-1b.json` (sha `cdaf70a836eb`)<br>2B = `bench/model-read/out/tokenforms-stop-2b.json` (sha `bff2f9bfd7e3`)<br>4B = `bench/model-read/out/tokenforms-stop-4b.json` (sha `939bbea98c77`)
Note: generated by `bench/model-read/token-boundary-forms.mts`, which asks the SERVING process to tokenize and detokenize probe lines — it names the server tokenizer instead of assuming one, and calls no model, so it is free to re-run after a renderer change
Note: the two trailing spaces cost one extra token at most and fuse with the newline (`··⏎`): the count barely moves while the token that ends the line changes. That is why the accuracy grid cannot be read as a token-budget story
Note: the Chinese tight separator DELETES a token (the space after `：` is its own token), i.e. it is the cheaper rendering - and it is the arm the 1B fails by 8.4 pp

<!-- END TABLE token-forms -->

<!-- BEGIN TABLE coherence -->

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

<!-- END TABLE coherence -->
