# NObj conformance report (generated — do not edit)

Suite `nobj-conformance/0.1.0` · corpus fingerprint `3f9da5ce5c65a0d9` · 171 cases (165 graded, 6 unadjudicated)

Produced from: implementation commit `b4db651` clean, source fingerprint `a6ba5839e60e122c` · judge `nobj-conformance/0.1.0` commit `648936f` clean, generator fingerprint `706880c1226bfa39`.

| implementation | role | graded pass | graded fail | ungraded | skipped |
|---|---|---|---|---|---|
| nobj-ref | reference | 165 | 0 | 6 | 0 |
| nobj-py | core | 85 | 0 | 6 | 80 |

Every row adds up: nobj-ref 165+0+6+0=171 · nobj-py 85+0+6+80=171 = 171 cases.

## Three claims, three denominators

- **engineering conformance** — `nobj-ref` (declared `role: reference`, profiles `core-0.1`, `full`): 165/165 graded cases pass.
- **core-profile independence** — `nobj-py` (independent implementation of `core-0.1`, written from the profile text, not from the reference source): 85/85 graded cases pass. Not covered: 80 (79 × requires profile 'full', 1 × render examples are not covered by this implementation).
- **cross-implementation agreement** — `nobj-ref` vs `nobj-py` over the 85 cases both grade: 0 divergence(s) + 5 open probe disagreement(s). That set is 52% of the 165 graded cases; the rest has single-implementation evidence only.

Single-implementation evidence: 80 graded case(s), 0 unadjudicated case(s): `doc-01-object-basic`, `doc-02-infer-object`, `doc-03-infer-fallback`, `doc-04-inline-array`, `doc-05-implicit-array`, `doc-07-oneof`, `doc-09-pseudo-json`, `doc-10-xsep-regex`, `doc-11-xsep-escape`, `doc-17-strict-additional-properties`, `doc-18-empty-value-null-mode`, `doc-19-empty-value-raw-mode`, …

**No divergences.**

## Open disagreements (5) — unadjudicated, not failures

The corpus has no expected value for these cases, so the two implementations answering
differently is a missing ruling, not a regression. Adjudicate them (ISSUES.md /
OPEN-QUESTIONS.md), then move them into the graded set.

### ind-mix-005 — siblings where one is indented with a tab and the other with two spaces (probe, not judged)
- profile: `core-0.1`
- nobj-ref: `{"Outer":{"A":1}}`
- nobj-py: `{"Outer":{"A":1},"B":"2"}`

### ind-ragged-down-003 — a sibling shallower than the previous one: does it close the block? (probe, not judged)
- profile: `core-0.1`
- nobj-ref: `{"Outer":{"A":1}}`
- nobj-py: `{"Outer":{"A":1,"B":2}}`

### ind-ragged-up-002 — a sibling one space deeper: sibling, or child of the previous key? (probe, not judged)
- profile: `core-0.1`
- nobj-ref: `{"Outer":{"A":1}}`
- nobj-py: `{"Outer":{"A":1,"B":2}}`

### ind-tab-004 — does one tab count as one indent unit? (probe, not judged)
- profile: `core-0.1`
- nobj-ref: `{"Outer":{"A":1,"B":2}}`
- nobj-py: `{"A":"1","B":"2"}`

### kn-casefold-probe-021 — is a DECLARED key matched case-insensitively on core-0.1? (probe, not judged)
- profile: `core-0.1`
- nobj-ref: `{"Country":"France","official_language":"Italian"}`
- nobj-py: `{"country":"France","official_language":"Italian"}`

