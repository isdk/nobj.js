# NObj conformance report (generated — do not edit)

Suite `nobj-conformance/0.1.0` · corpus fingerprint `f1b14079ac929d90` · 147 cases (144 graded, 3 unadjudicated)

| implementation | role | graded pass | graded fail | ungraded | skipped |
|---|---|---|---|---|---|
| nobj-py | paper | 75 | 0 | 0 | 72 |
| nobj-ref | reference | 144 | 0 | 3 | 0 |

Every row adds up: nobj-py 75+0+0+72=147 · nobj-ref 144+0+3+0=147 = 147 cases.

## Three claims, three denominators

- **engineering conformance** — `nobj-ref` (the implementation shipped in `src/`): 144/144 graded cases pass, over every profile.
- **paper-core conformance** — `nobj-py` (independent implementation, written from the profile text): 75/75 graded cases pass. Not covered: 72 (71 × requires profile 'full', 1 × render examples are not covered by this implementation).
- **cross-implementation agreement** — `nobj-py` vs `nobj-ref` over the 75 cases both grade: 0 divergence(s). That set is 52% of the 144 graded cases; the rest has single-implementation evidence only.

Single-implementation evidence: 69 graded case(s), 3 unadjudicated case(s): `doc-01-object-basic`, `doc-02-infer-object`, `doc-03-infer-fallback`, `doc-04-inline-array`, `doc-05-implicit-array`, `doc-07-oneof`, `doc-09-pseudo-json`, `doc-10-xsep-regex`, `doc-11-xsep-escape`, `doc-17-strict-additional-properties`, `doc-18-empty-value-null-mode`, `doc-19-empty-value-raw-mode`, …

**No divergences.**

