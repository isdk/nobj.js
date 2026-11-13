# NObj conformance report (generated — do not edit)

Suite `nobj-conformance/0.1.0` · corpus fingerprint `df975949bb92ae93` · 155 cases (154 graded, 1 unadjudicated)

Produced from: implementation commit `6fd0c4a` clean, source fingerprint `23c5a3bec747122d` · judge `nobj-conformance/0.1.0` commit `6702d1a` clean, generator fingerprint `16dd270cdbfc780d`.

| implementation | role | graded pass | graded fail | ungraded | skipped |
|---|---|---|---|---|---|
| nobj-ref | reference | 154 | 0 | 1 | 0 |
| nobj-py | core | 78 | 0 | 1 | 76 |

Every row adds up: nobj-ref 154+0+1+0=155 · nobj-py 78+0+1+76=155 = 155 cases.

## Three claims, three denominators

- **engineering conformance** — `nobj-ref` (declared `role: reference`, profiles `core-0.1`, `full`): 154/154 graded cases pass.
- **core-profile independence** — `nobj-py` (independent implementation of `core-0.1`, written from the profile text, not from the reference source): 78/78 graded cases pass. Not covered: 76 (75 × requires profile 'full', 1 × render examples are not covered by this implementation).
- **cross-implementation agreement** — `nobj-ref` vs `nobj-py` over the 78 cases both grade: 0 divergence(s) + 1 open probe disagreement(s). That set is 51% of the 154 graded cases; the rest has single-implementation evidence only.

Single-implementation evidence: 76 graded case(s), 0 unadjudicated case(s): `doc-01-object-basic`, `doc-02-infer-object`, `doc-03-infer-fallback`, `doc-04-inline-array`, `doc-05-implicit-array`, `doc-07-oneof`, `doc-09-pseudo-json`, `doc-10-xsep-regex`, `doc-11-xsep-escape`, `doc-17-strict-additional-properties`, `doc-18-empty-value-null-mode`, `doc-19-empty-value-raw-mode`, …

**No divergences.**

## Open disagreements (1) — unadjudicated, not failures

The corpus has no expected value for these cases, so the two implementations answering
differently is a missing ruling, not a regression. Adjudicate them (ISSUES.md /
OPEN-QUESTIONS.md), then move them into the graded set.

### kn-casefold-probe-021 — is a DECLARED key matched case-insensitively on core-0.1? (probe, not judged)
- profile: `core-0.1`
- nobj-ref: `{"Country":"France","official_language":"Italian"}`
- nobj-py: `{"country":"France","official_language":"Italian"}`

