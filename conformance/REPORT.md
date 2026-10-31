# NObj conformance report (generated — do not edit)

Suite: nobj-conformance/0.1.0 · Cases: 28 · Implementations: nobj-py, nobj-ref

| implementation | pass | fail | ungraded (probe / descriptive) | skipped (profile not covered) |
|---|---|---|---|---|
| nobj-py | 15 | 0 | 13 | 9 |
| nobj-ref | 24 | 0 | 4 | 0 |

## Divergences (3)

### core-arr-003 — array value on the same line as the key is NOT split in core (no inline comma)
- profile: `core-0.1` · kind: impl-vs-impl
- nobj-py: `{"Tags":"coding, typescript"}`
- nobj-ref: `{"Tags":["coding","typescript"]}`

### core-obj-003 — unknown keys are ignored in core profile
- profile: `core-0.1` · kind: impl-vs-impl
- nobj-py: `{"A":"one"}`
- nobj-ref: `{"A":"one","Zzz":"noise"}`

### core-obj-004 — key with empty value yields empty string
- profile: `core-0.1` · kind: impl-vs-impl
- nobj-py: `{"A":null}`
- nobj-ref: `{}`

