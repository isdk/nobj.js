## Tolerance ladder: the same recorded bytes re-read by 8 readers

_field recall % per tolerance rung (key identity judged after scorer normalization)_

| output group | L0 | L1 | L2 | L3 | L4 | L5 | L6 | L7 |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|
| hazard\|freeform | 0.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 0.0 |
| hazard\|json | 0.0 | 75.0 | 75.0 | 81.3 | 81.3 | 81.3 | 81.3 | 0.0 |
| hazard\|nobj | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| hazard\|yaml | 0.0 | 50.0 | 50.0 | 50.0 | 50.0 | 50.0 | 62.5 | 0.0 |
| plain\|freeform | 0.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 0.0 |
| plain\|json | 0.0 | 75.0 | 75.0 | 81.3 | 81.3 | 81.3 | 81.3 | 0.0 |
| plain\|nobj | 0.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 0.0 |
| plain\|yaml | 0.0 | 56.3 | 56.3 | 62.5 | 62.5 | 62.5 | 75.0 | 0.0 |

_the same recalls when the declared key must match BYTE-EXACT (what a name-indexed consumer sees)_

| output group | L0 | L1 | L2 | L3 | L4 | L5 | L6 | L7 |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|
| hazard\|freeform | 0.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 0.0 |
| hazard\|json | 0.0 | 75.0 | 75.0 | 81.3 | 81.3 | 81.3 | 81.3 | 0.0 |
| hazard\|nobj | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| hazard\|yaml | 0.0 | 18.8 | 50.0 | 50.0 | 50.0 | 50.0 | 62.5 | 0.0 |
| plain\|freeform | 0.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 100.0 | 0.0 |
| plain\|json | 0.0 | 75.0 | 75.0 | 81.3 | 81.3 | 81.3 | 81.3 | 0.0 |
| plain\|nobj | 0.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 75.0 | 0.0 |
| plain\|yaml | 0.0 | 56.3 | 56.3 | 62.5 | 62.5 | 62.5 | 75.0 | 0.0 |

_what one rung does (Δpp, gained/lost fields, changed-value/helped/hurt, significance)_

| output group | rung step | Δpp | gained/lost | changed/helped/hurt | sig. |
|:---|---:|---:|---:|---:|---:|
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
| hazard\|json | L6→L7 | -81.3 | 0/104 | 0/0/104 | p<0.01 |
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
| plain\|json | L6→L7 | -81.3 | 0/104 | 0/0/104 | p<0.01 |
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
|:---|---:|---:|---:|---:|---:|
| plain\|json | 80 | 80 | 0 | 0 | 80 |
| plain\|yaml | 128 | 0 | 96 | 32 | 0 |
| plain\|nobj | 80 | 80 | 0 | 0 | 0 |
| plain\|freeform | 104 | 104 | 0 | 0 | 0 |
| hazard\|json | 80 | 80 | 0 | 0 | 80 |
| hazard\|yaml | 104 | 0 | 88 | 16 | 0 |
| hazard\|nobj | 0 | 0 | 0 | 0 | 0 |
| hazard\|freeform | 80 | 80 | 0 | 0 | 0 |

<!-- GENERATED by npx tsx paper/gen-tables.mts — do not edit; edit the generator or the sources -->

Sources: recorded model outputs = `bench/model-write/out/writer-1b.jsonl` (sha `ec8f30e2d499`)
Note: 64 recorded replies, 8 output groups, 1024 gold fields per rung; every rung re-reads the SAME bytes, so a rung-to-rung difference is a paired difference at field level.
Note: of the 64 recorded replies, 40 begin with a code fence, 0 parse as JSON as-is, and 0 contain JSON even inside the fence — including the replies produced under the "write it as JSON" instruction. L0 and L7 (both bracket rungs) therefore score 0 by construction of the corpus, not because the readers are broken.
Note: collection provenance recorded at capture time: input sha `ec8f30e2d499`; see `bench/tolerance/RESULTS.md` for the full stamp set (implementation commit, source fingerprint, scorer fingerprint, criteria fingerprint).
Note: L0 (strict JSON) and L7 (external JSON repair over raw bytes) are BRACKETS, not formats we ship.
Note: L6 (`boundaries: any-field-line`) measures a rule the specification has NOT adopted (ISSUES I-11 open); the L1/L2 pair exposes the case-folding question that is still open (I-32).
