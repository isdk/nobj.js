# SPDX-License-Identifier: Apache-2.0
"""NObj second implementation — Core profile 0.1 only.

Written independently against the specification text and the conformance corpus,
without reading the reference implementation's source. It implements exactly the
`core-0.1` profile declared in conformance/README.md and reports every `full`
profile case as skipped rather than guessing.

Supported (core-0.1):
  * `Key: value` lines, keys matched literally against schema.properties
  * the key separator is `:` (U+003A) or fullwidth `\uff1a` (U+FF1A) (D7)
  * undeclared keys are kept when they follow the declared ones (D2; before or between
    declared keys they are dropped / absorbed — pinned by examples 12/13/14)
  * a key carrying no value yields an *absent* key, not null and not "" (D3)
  * nested objects by indentation
  * arrays via "- " bullets, nested arrays via "- -"
  * scalars: string / integer / number / boolean (true|false only, D4) / null
  * surrounding double quotes stripped from strings
  * multi-line string continuation by indentation
  * CJK keys and values
Not supported (deliberately): markdown noise, pseudo-JSON noise, inline comma
arrays, implicit object arrays, additionalProperties/patternProperties,
strict inference, oneOf/anyOf, x-sep.

Totality (D4): a coercion miss is never an error in the reader. `type: boolean` given `no`
yields the source text; reporting the resulting type violation belongs to the contract
layer, which `core-0.1` deliberately does not carry.

Contract of this file (what the paper is entitled to claim):
  * read-only: it parses, it never writes text, so `render` examples are skipped by declaration;
  * one profile (`core-0.1`) and one fixed behaviour per rule — the option values it does
    correspond to are declared in SUPPORTED_OPTIONS, anything else makes a case not comparable
    and is reported as skipped, never accepted and ignored;
  * an absent schema is `{}` (D5), not "unsupported": the case that pins D5 must be judged here;
  * graded / probe / skipped are decided by is_graded()/is_probe(), which mirror isGraded()/isProbe()
    in conformance/corpus.ts. conformance/second-impl.test.ts checks the two languages agree,
    because a runner that silently stops asserting a case still reports zero failures.

Every change to this file cites the ruling it follows (D2/D3/D4/D5/D6/D7, I-14/I-21/I-23).
That is the whole point: the implementation follows the adjudicated text, never the JS source.
"""
import hashlib
import json
import re
import sys
from pathlib import Path

PROFILE = "core-0.1"


def corpus_sha(cases_dir: Path) -> str:
    """Fingerprint of the corpus this run actually read.

    Same algorithm as conformance/corpus.ts: for each file, sorted by name,
    "<name>\\t<sha256-hex(bytes)>\\n", hashed again. report.ts refuses to merge a results
    file whose fingerprint does not match the corpus on disk, because a stale results file
    looks exactly like a fresh one (ISSUES I-16 / I-17 / I-22). conformance/report.test.ts
    asserts that both languages compute the same value.
    """
    files = sorted(p for p in cases_dir.iterdir() if p.suffix == ".json")
    buf = "".join(f"{p.name}\t{_sha(p.read_bytes())}\n" for p in files)
    return _sha(buf.encode("utf-8"))


def _sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


# A key that carries no value is absent — distinct from an explicit `null`.
ABSENT = object()

KEY_RE = re.compile(r"^([^:\n\uff1a]{1,64})[:\uff1a]\s*(.*)$")  # D7: ASCII colon or fullwidth colon

# --- What counts as a field label when the key is NOT declared (ISSUES I-14) ---------------
# Ruling: 1-3 words of letters/digits/_/-/$ (any script), no space before the colon, and after an
# ASCII colon a space is required before the value (the full-width colon needs none: 首都：柏林).
# A numeric-only label (14:30) is never a key. Declared keys keep the tolerant KEY_RE above:
# they are matched by name, so nothing is guessed (fl-002 / fl-010 pin both sides).
_LABEL_WORD = r"[\w$][\w$-]{0,58}"
# Emphasis / quote markers around a label are tolerated at every tier: they are part of the label
# GRAMMAR (I-14: the grammar is tier-independent), not of markdown hygiene (which is a FULL feature,
# I-21 ruling A). Annotation forms mirror the reference parser: (city), 、城市〉, [x], 【x】.
_ANNOTATION = r"(?:[ \t]*(?:\([^)]*\)|（[^）]*）|\[[^\]]*\]|【[^】]*】))?"
FIELD_LABEL_RE = re.compile(
    r"""^[*]*['"“”]?(%s(?: %s){0,2})['"“”]?[*]*%s"""
    r"""(?::[ \t]+(?=\S)|:[ \t]*$|\uff1a[ \t]*(?=\S)|\uff1a[ \t]*$)"""
    % (_LABEL_WORD, _LABEL_WORD, _ANNOTATION))
NUMERIC_ONLY = re.compile(r"^[\d.,]+$")
# An emphasized label: `**key**: value` and `**key:** value` (colon inside or outside the wrapper).
# Tier-independent grammar, not markdown hygiene (I-14 / I-18 / I-21 ruling A).
WRAPPED_KEY_RE = re.compile(r'^([*_]+)(.+?)\1[ \t]*[:\uff1a]?[ \t]*(.*)$')
# markers wrapping a label, tolerated at every tier: emphasis is part of the label grammar
# (I-14: grammar is tier-independent), not of markdown hygiene (a FULL feature, I-21 ruling A)
LABEL_MARKER_RE = re.compile('^[*_]+|[*_]+$|^[\u201c\u201d"]+|[\u201c\u201d"]+$')


def field_label(content):
    """Label of a field-shaped line, or None (see FIELD_LABEL_RE)."""
    m = FIELD_LABEL_RE.match(content)
    if not m:
        return None
    label = m.group(1).strip()
    if not label or len(label) > 64 or NUMERIC_ONLY.match(label):
        return None
    return label
BULLET_RE = re.compile(r"^[-*]\s+(.*)$")  # whitespace required: `**key**:` is emphasis, not a bullet


def whole_line_quoted(content):
    """Owner ruling 2026-11-09 (I-23): a line wrapped in ONE pair of quotes is a STRING, not a field.

    `"Notice text: Italian"` means the string `Notice text: Italian`. Turning it into a field would
    reinterpret quoted content as another type, which the ruling rejects. A quoted LABEL
    (`"Notice text": Italian`) is different and stays a field: only the key is quoted there.
    """
    c = content.strip()
    return len(c) >= 2 and c[0] == c[-1] and c[0] in "\"'"


class Line:
    __slots__ = ("indent", "text", "bullet", "content")

    def __init__(self, raw):
        stripped = raw.rstrip()
        self.indent = len(stripped) - len(stripped.lstrip(" "))
        body = stripped.strip()
        m = BULLET_RE.match(body)
        self.bullet = bool(m)
        self.content = m.group(1) if m else body
        self.text = body


def lines_of(text):
    return [Line(l) for l in text.split("\n") if l.strip()]


def types_of(schema):
    t = (schema or {}).get("type")
    if t is None:
        return []
    return t if isinstance(t, list) else [t]


def strip_quotes(s):
    """Remove one matched pair of surrounding quotes (core-0.1 quote stripping)."""
    s = s.strip()
    if len(s) >= 2 and s[0] == s[-1] and s[0] in "\"'":
        return s[1:-1]
    return s


def unwrap_emphasis(s):
    """Emphasis in front of a NON-string value is type noise: `**42**` under `integer` is 42.
    A string value never gets this (its emphasis is content)."""
    m = re.match(r"^(?:[*_]{1,3})(\S[\s\S]*?)(?:[*_]{1,3})$", s.strip())
    return m.group(1).strip() if m else s


def coerce(value_text, schema):
    ts = types_of(schema)
    if ts == ["string"] or not ts:
        s = value_text.strip()
        if len(s) >= 2 and s[0] == s[-1] and s[0] in "\"'":
            s = s[1:-1]
        return s
    value_text = unwrap_emphasis(value_text)
    if "null" in ts and value_text.strip() in ("null", "~", ""):
        return None
    if "boolean" in ts:
        v = value_text.strip()
        if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
            v = v[1:-1]
        lv = v.lower()
        if lv == "true":
            return True
        if lv == "false":
            return False
        # D4: core knows only true/false; `yes`/`no`/`是`/`否` are `full` words.
        # D6: for a single declared type the reader is total — it hands back the source text
        # instead of raising, and reporting the type violation belongs to the contract layer.
        if ts == ["boolean"]:
            return v
        raise ValueError(f"not a boolean: {value_text!r}")
    if "integer" in ts:
        try:
            return int(value_text.strip())
        except ValueError:
            if ts == ["integer"]:
                return strip_quotes(value_text)  # D6
            raise
    if "number" in ts:
        try:
            return float(value_text.strip())
        except ValueError:
            if ts == ["number"]:
                return strip_quotes(value_text)  # D6
            raise
    # mixed type list: try the scalar types in declaration order
    for t in ts:
        if t in ("object", "array"):
            continue
        try:
            return coerce(value_text, {"type": t})
        except ValueError:
            continue
    s = value_text.strip()
    if len(s) >= 2 and s[0] == s[-1] and s[0] in "\"'":
        s = s[1:-1]
    return s


def parse(lines, schema):
    if not lines:
        return None
    ts = types_of(schema)
    if "array" in ts:
        return parse_array(lines, schema)
    if "object" in ts or schema.get("additionalProperties") is True:
        return parse_object(lines, schema)
    return parse_scalar_block(lines, schema)


def parse_scalar_block(lines, schema):
    body = lines[0].content
    # D9: a continuation line keeps its bytes; a leading list marker is content here, because a
    # list marker only means "array element" inside an array context. Indentation is structure.
    rest = [l.text for l in lines[1:]]
    if rest:
        body = "\n".join([body] + rest)
    return coerce(body, schema)


def parse_object(lines, schema):
    props = schema.get("properties") or {}
    base = min(l.indent for l in lines)
    anchors = []
    for i, l in enumerate(lines):
        if l.indent < base:
            continue
        # Line.content has already had a member prefix (`- `, `* `) removed, so a declared key
        # behind one is grammar, not a markdown tolerance.
        if whole_line_quoted(l.content):
            continue
        m = KEY_RE.match(l.content)
        if not m:
            continue
        key = m.group(1).strip()
        clean = LABEL_MARKER_RE.sub("", key).strip() or key
        value = m.group(2)
        if "*" in key or "_" in key:
            w = WRAPPED_KEY_RE.match(l.content)
            if w:
                clean = LABEL_MARKER_RE.sub("", w.group(2).rstrip(":\uff1a")).strip()
                value = w.group(3)
        if props and clean in props:
            anchors.append((i, clean, value))
    # D2 (core-0.1): undeclared keys are kept, but only once every declared key has
    # been seen — an undeclared key above or between declared keys stays part of the
    # surrounding text (examples 12/13/14 pin exactly this).
    last_declared = anchors[-1][0] if anchors else -1
    for i, l in enumerate(lines):
        if i <= last_declared or l.indent != base or l.bullet or whole_line_quoted(l.content):
            continue
        label = field_label(l.content)
        if label is not None:
            m = KEY_RE.match(l.content)
            anchors.append((i, label, m.group(2)))
    anchors.sort(key=lambda a: a[0])
    out = {}
    for n, (idx, key, inline) in enumerate(anchors):
        nxt = anchors[n + 1][0] if n + 1 < len(anchors) else len(lines)
        block = lines[idx + 1:nxt]
        sub = schema_key(props, key)
        ts = types_of(sub)
        scalar = bool(ts) and not any(t in ("object", "array") for t in ts)
        if inline.strip() and scalar:
            # a scalar value continues on the following non-key lines, whatever their indent
            # D9: continuation lines are text, so they keep their list markers (`l.text`, not
            # `l.content`): `Note: a` / `  *   x` is the string "a\n*   x", not "a\nx".
            out[key] = coerce("\n".join([inline.strip()] + [l.text for l in block]), sub)
        elif inline.strip():
            own = [Line((" " * lines[idx].indent) + inline.strip())]
            deeper = [l for l in block if l.indent > lines[idx].indent]
            out[key] = parse_value(own + deeper, sub, own[0].indent)
        else:
            value = parse_value(block, sub, base)
            if value is not ABSENT:
                out[key] = value
    return out


def schema_key(props, key):
    # an undeclared key has no schema: "no information", not None
    return (props or {}).get(key) or {}


def parse_value(block, sub, parent_indent):
    if not block:
        return ABSENT
    ts = types_of(sub)
    if not ts:
        # no type declared: build a structure when every line looks like an entry,
        # otherwise keep the text as written
        if all(field_label(l.content) is not None for l in block):
            return parse_object(block, sub or {})
        return parse_scalar_block(block, sub or {})
    if "array" in ts and any(l.bullet for l in block):
        return parse_array(block, sub)
    if "object" in ts:
        deeper = [l for l in block if l.indent > parent_indent]
        return parse_object(deeper or block, sub)
    return parse_scalar_block(block, sub)


def parse_array(lines, schema):
    items_schema = schema.get("items") or {}
    bullets = [l for l in lines if l.bullet]
    if not bullets:
        return None
    base = min(l.indent for l in bullets)
    entries = []          # (inline_content, following lines owned by this entry)
    scalar_items = [t for t in types_of(items_schema) if t not in ("array", "object")] == types_of(items_schema)
    i = 0
    while i < len(lines):
        l = lines[i]
        # scalar items: any deeper bullet is a sibling item, so accept indent > base
        if l.bullet and (l.indent >= base if scalar_items else l.indent == base):
            inline = l.content
            j = i + 1
            followers = []
            # an entry owns everything until the next bullet at its own level or above
            # deeper bullets are siblings when items are scalars; they belong to the
            # entry when items are objects or nested arrays
            while j < len(lines) and not (lines[j].bullet and (lines[j].indent <= base or scalar_items)):
                followers.append(lines[j])
                j += 1
            if inline.startswith("- ") or inline == "-":
                # "- - a1": the nested bullet is the first element of a sub-array
                followers = [Line("  " + inline)] + followers
                inline = ""
            entries.append((inline, followers))
            i = j
        else:
            i += 1
    out = []
    its = types_of(items_schema)
    for inline, followers in entries:
        if "array" in its:
            out.append(parse_array(followers, items_schema))
        elif "object" in its:
            out.append(parse_object([Line(inline)] + followers, items_schema))
        else:
            body = [inline] + [f.content for f in followers]
            out.append(coerce("\n".join(body), items_schema))
    return out


def nobj_parse(text, schema):
    """Read `text` as a Core-0.1 object against `schema`.

    There is no options parameter: core-0.1 has one fixed behaviour per rule, and the option
    values it happens to correspond to are declared in SUPPORTED_OPTIONS below. An option this
    implementation does not implement is reported as `skipped` by main() — never accepted and
    then ignored, which would score a case this implementation cannot see.
    """
    return parse(lines_of(text), schema)


# What this implementation can honestly claim to honour. `core-0.1` fixes one behaviour per
# rule, so a handful of option values *are* that fixed behaviour; every other value changes
# the reading and must not be graded here (D3, D5, D7).
SUPPORTED_OPTIONS = {
    "profile": (PROFILE,),
    "emptyValue": ("drop",),  # D3: a key with no value is absent
    "keyNames": ("literal",),  # keys match schema.properties literally
    "boundaries": ("declared-only",),  # only declared keys end a value
    "fences": ("off",),  # core strips no markdown noise
    "pseudoJson": ("off",),
}


def unsupported_options(c):
    """Option values a core-0.1 implementation cannot see, so the case is not comparable."""
    out = []
    for key, value in (c.get("options") or {}).items():
        if key not in SUPPORTED_OPTIONS or value not in SUPPORTED_OPTIONS[key]:
            out.append(f"{key}: {value!r}")
    return out


def is_probe(c):
    """Recorded but not adjudicated. Mirrors isProbe() in conformance/corpus.ts."""
    return c.get("probe") is True or c.get("descriptive") is True or c.get("expected") == "DIVERGENCE_PROBE"


def is_graded(c):
    """Has an expectation that must be asserted.

    `expected: null` IS graded: in JSON an absent key and a null value are different things, and
    reading `null` as "no expectation" is how a runner silently stops testing a case while the
    report still shows zero failures. Mirrors isGraded() in conformance/corpus.ts.
    """
    return "expected" in c and not is_probe(c)


def main(argv):
    here = Path(__file__).resolve().parent.parent
    cases = []
    for f in sorted((here / "cases").glob("*.json")):
        cases.extend(json.loads(f.read_text(encoding="utf-8"))["cases"])

    results = []
    for c in cases:
        entry = {"id": c["id"], "profile": c["profile"], "title": c.get("title", ""), "probe": c.get("probe")}
        if c["profile"] != PROFILE:
            entry["skipped"] = f"requires profile '{c['profile']}'"
            results.append(entry)
            continue
        if "nobj-py" in (c.get("skip_implementations") or []):
            entry["skipped"] = f"{c.get('kind', 'case')} examples are not covered by this implementation"
            results.append(entry)
            continue
        if "input" not in c:
            entry["skipped"] = "no input text (render example)"
            results.append(entry)
            continue
        blocked = unsupported_options(c)
        if blocked:
            entry["skipped"] = f"option(s) not implemented by this implementation: {', '.join(blocked)}"
            results.append(entry)
            continue
        try:
            # D5: an absent schema is the same shape as `{}`. Treating it as "unsupported" would
            # silently drop the very case that pins the no-schema ruling.
            actual = nobj_parse(c["input"], c["schema"] if c.get("schema") is not None else {})
            entry["actual"] = actual
            if is_graded(c):
                entry["match"] = json.dumps(actual, sort_keys=True, ensure_ascii=False) == json.dumps(
                    c["expected"], sort_keys=True, ensure_ascii=False)
        except Exception as exc:  # noqa: BLE001 - failures are data, not crashes
            entry["error"] = f"{type(exc).__name__}: {exc}"
            if is_graded(c):
                entry["match"] = False
        results.append(entry)

    out = {
        "impl": "nobj-py",
        "role": "paper",
        "version": "0.1.0",
        "suite": "nobj-conformance/0.1.0",
        "profiles": [PROFILE],
        "kinds": ["object"],
        "read_only": True,
        "options_supported": {k: list(v) for k, v in SUPPORTED_OPTIONS.items()},
        "stamps": {"corpus": corpus_sha(here / "cases")},
        "deps": {},
        "results": results,
    }
    # argv: --stdout (print the envelope, write nothing) | --out PATH
    args = list(argv[1:])
    payload = json.dumps(out, indent=2, ensure_ascii=False) + "\n"
    if "--stdout" in args:
        # A test that judges this implementation executes it. `--stdout` exists so the envelope
        # never has to become a file that could go stale and be mistaken for evidence (I-31).
        sys.stdout.write(payload)
        return
    path = here / ".out" / "results-nobj-py.json"
    if "--out" in args:
        path = Path(args[args.index("--out") + 1])
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(payload, encoding="utf-8")
    graded = [r for r in results if "match" in r]
    print(f"nobj-py: {sum(1 for r in graded if r['match'])}/{len(graded)} graded; "
          f"{len([r for r in results if 'skipped' in r])} skipped; "
          f"{len([r for r in results if 'match' not in r and 'skipped' not in r])} recorded, not judged")
    for r in results:
        if r.get("match") is False:
            print(f"  FAIL {r['id']}: {r.get('error') or json.dumps(r.get('actual'), ensure_ascii=False)}")


if __name__ == "__main__":
    main(sys.argv)
