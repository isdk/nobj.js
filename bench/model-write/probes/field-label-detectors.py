# SPDX-License-Identifier: Apache-2.0
"""
Key-shape detector comparison on REAL model replies (the evidence behind ISSUES I-10 / I-21).

Three candidate predicates for "this line is a field line":
  A   - the generic key regex the parser used to use (key body contains no spaces)
  B   - the owner's rule: strict line start, no bullet/heading prefix
  B2  - B, but allowing NObj member prefixes (`- `, `# `, `1. `)
Ground truth: the line starts with one of that row's gold labels.

Run: python3 bench/model-write/probes/field-label-detectors.py [jsonl...]
     (default: the writer + continuation runs in bench/model-write/out)
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
FILES = sys.argv[1:] or [os.path.join(HERE, '..', 'out', n) for n in ('writer-1b.jsonl', 'cont-1b.jsonl', 'cont-2b.jsonl')]
LABELS = {'writer': None, 'cont': ['Country', 'Capital', 'Highest mountain', 'Note']}
A = re.compile(r'^[ \t]*(?:[-*][ \t]+|#+[ \t]+|\d+[.][ \t]+)?([^\s:：\n]{1,64}?)\s*[:：]')
BODY = r'[\w][\w \-]{0,62}'
B = re.compile(r'^[ \t]*(' + BODY + r')[ \t]*[:：](?:[ \t]+\S|$)')          # user's rule: strict line start, no bullet prefix
B2 = re.compile(r'^[ \t]*(?:[-*][ \t]+|#+[ \t]+)?(' + BODY + r')[ \t]*[:：](?:[ \t]+\S|$)')  # allow NObj member prefixes
NOTDIGIT = re.compile(r'^[\d.,]+$')
def cand(rx, line):
    m = rx.match(line)
    if not m: return None
    k = m.group(1).strip()
    if not k or NOTDIGIT.match(k) or '://' in k: return None
    if k.count(' ') > 2: return None
    return k
rows = []
for f in FILES:
    for l in open(f):
        r = json.loads(l)
        labels = list(r['gold'].keys()) if 'gold' in r else LABELS['cont']
        rows.append((r.get('raw', ''), labels))
stats = {n: dict(tp=0, fp=0, fn=0, fp_junk=0, fp_other=[]) for n in ('A', 'B', 'B2')}
for raw, labels in rows:
    for line in raw.split('\n'):
        truth = next((lb for lb in labels if re.match(r'^[ \t]*(?:[-*][ \t]+|#+[ \t]+)?' + re.escape(lb) + r'[ \t]*[:：]', line)), None)
        for name, rx in (('A', A), ('B', B), ('B2', B2)):
            k = cand(rx, line)
            st = stats[name]
            if truth and k is None: st['fn'] += 1
            if k is not None:
                if truth: st['tp'] += 1
                else:
                    st['fp'] += 1
                    if re.search(r'[。！？!?]|\d{2,}', k): st['fp_junk'] += 1
                    elif len(st['fp_other']) < 3: st['fp_other'].append(line.strip()[:58])
print(f'lines measured: {sum(len(r[0].split(chr(10))) for r in rows)}   rows: {len(rows)}')
print(f"{'detector':24} {'TP':>4} {'FP':>4} {'FN':>4} {'precision':>10} {'recall':>8}  junk-FP")
for n in ('A', 'B', 'B2'):
    s = stats[n]; p = 100*s['tp']/(s['tp']+s['fp']) if s['tp']+s['fp'] else 0; rc = 100*s['tp']/(s['tp']+s['fn']) if s['tp']+s['fn'] else 0
    print(f"{n:24} {s['tp']:>4} {s['fp']:>4} {s['fn']:>4} {p:>9.1f}% {rc:>7.1f}% {s['fp_junk']:>8}")
for n in ('A', 'B2'):
    print(f'\n{n} FP examples (true field lines it did not recognise as gold, or prose colons):')
    for x in stats[n]['fp_other']: print('   ', x)
