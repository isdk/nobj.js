# NObj conformance report (generated — do not edit)

Suite `nobj-conformance/0.1.0` · corpus fingerprint `2ec5826de37e59d0` · 154 cases (154 graded, 0 unadjudicated)

| implementation | role | graded pass | graded fail | ungraded | skipped |
|---|---|---|---|---|---|
| nobj-py | paper | 78 | 0 | 0 | 76 |
| nobj-ref | reference | 154 | 0 | 0 | 0 |

Every row adds up: nobj-py 78+0+0+76=154 · nobj-ref 154+0+0+0=154 = 154 cases.

## Three claims, three denominators

- **engineering conformance** — `nobj-ref` (the implementation shipped in `src/`): 154/154 graded cases pass, over every profile.
- **paper-core conformance** — `nobj-py` (independent implementation, written from the profile text): 78/78 graded cases pass. Not covered: 76 (75 × requires profile 'full', 1 × render examples are not covered by this implementation).
- **cross-implementation agreement** — `nobj-py` vs `nobj-ref` over the 78 cases both grade: 0 divergence(s). That set is 51% of the 154 graded cases; the rest has single-implementation evidence only.

Single-implementation evidence: 76 graded case(s), 0 unadjudicated case(s): `doc-01-object-basic`, `doc-02-infer-object`, `doc-03-infer-fallback`, `doc-04-inline-array`, `doc-05-implicit-array`, `doc-07-oneof`, `doc-09-pseudo-json`, `doc-10-xsep-regex`, `doc-11-xsep-escape`, `doc-17-strict-additional-properties`, `doc-18-empty-value-null-mode`, `doc-19-empty-value-raw-mode`, …

**No divergences.**

