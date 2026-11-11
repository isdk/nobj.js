# NObj conformance report (generated — do not edit)

Suite `nobj-conformance/0.1.0` · corpus fingerprint `f1b14079ac929d90` · 147 cases (144 graded, 3 unadjudicated)

| implementation | role | graded pass | graded fail | ungraded | skipped |
|---|---|---|---|---|---|
| nobj-py | paper | 74 | 0 | 0 | 73 |
| nobj-ref | reference | 144 | 0 | 3 | 0 |

Every row adds up: nobj-py 74+0+0+73=147 · nobj-ref 144+0+3+0=147 = 147 cases.

## Three claims, three denominators

- **engineering conformance** — `nobj-ref` (the implementation shipped in `src/`): 144/144 graded cases pass, over every profile.
- **paper-core conformance** — `nobj-py` (independent implementation, written from the profile text): 74/74 graded cases pass. Not covered: 73 (71 × requires profile 'full', 1 × render examples are not covered by this implementation, 1 × no schema section in the example file).
- **cross-implementation agreement** — `nobj-py` vs `nobj-ref` over the 74 cases both grade: 0 divergence(s). That set is 51% of the 144 graded cases; the rest has single-implementation evidence only.

Single-implementation evidence: 70 graded case(s), 3 unadjudicated case(s): `doc-01-object-basic`, `doc-02-infer-object`, `doc-03-infer-fallback`, `doc-04-inline-array`, `doc-05-implicit-array`, `doc-07-oneof`, `doc-09-pseudo-json`, `doc-10-xsep-regex`, `doc-11-xsep-escape`, `doc-17-strict-additional-properties`, `doc-18-empty-value-null-mode`, `doc-19-empty-value-raw-mode`, …

**No divergences.**

