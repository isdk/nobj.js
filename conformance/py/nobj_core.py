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
"""
import json
import re
import sys
from pathlib import Path

PROFILE = "core-0.1"

# A key that carries no value is absent — distinct from an explicit `null`.
ABSENT = object()

KEY_RE = re.compile(r"^([^:\n\uff1a]{1,64})[:\uff1a]\s*(.*)$")  # D7: ASCII colon or fullwidth colon
BULLET_RE = re.compile(r"^[-*]\s?(.*)$")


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


def coerce(value_text, schema):
    ts = types_of(schema)
    if ts == ["string"] or not ts:
        s = value_text.strip()
        if len(s) >= 2 and s[0] == s[-1] and s[0] in "\"'":
            s = s[1:-1]
        return s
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
    rest = [l.content for l in lines[1:]]
    if rest:
        body = "\n".join([body] + rest)
    return coerce(body, schema)


def parse_object(lines, schema):
    props = schema.get("properties") or {}
    base = min(l.indent for l in lines)
    anchors = []
    for i, l in enumerate(lines):
        if l.indent < base or l.bullet:
            continue
        m = KEY_RE.match(l.content)
        if not m:
            continue
        key = m.group(1).strip()
        if props and key in props:
            anchors.append((i, key, m.group(2)))
    # D2 (core-0.1): undeclared keys are kept, but only once every declared key has
    # been seen — an undeclared key above or between declared keys stays part of the
    # surrounding text (examples 12/13/14 pin exactly this).
    last_declared = anchors[-1][0] if anchors else -1
    for i, l in enumerate(lines):
        if i <= last_declared or l.indent != base or l.bullet:
            continue
        m = KEY_RE.match(l.content)
        if m:
            anchors.append((i, m.group(1).strip(), m.group(2)))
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
            out[key] = coerce("\n".join([inline.strip()] + [l.content for l in block]), sub)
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
        if all(KEY_RE.match(l.content) for l in block):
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


def nobj_parse(text, schema, options=None):
    return parse(lines_of(text), schema)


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
        if "schema" not in c:
            entry["skipped"] = "no schema section in the example file"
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
        try:
            actual = nobj_parse(c["input"], c.get("schema") or {}, c.get("options"))
            entry["actual"] = actual
            if c.get("expected") not in (None, "DIVERGENCE_PROBE") and not c.get("descriptive"):
                entry["match"] = json.dumps(actual, sort_keys=True, ensure_ascii=False) == json.dumps(
                    c["expected"], sort_keys=True, ensure_ascii=False)
        except Exception as exc:  # noqa: BLE001 - failures are data, not crashes
            entry["error"] = f"{type(exc).__name__}: {exc}"
            if c.get("expected") not in (None, "DIVERGENCE_PROBE") and not c.get("descriptive"):
                entry["match"] = False
        results.append(entry)

    out = {"impl": "nobj-py", "version": "0.1.0", "profiles": [PROFILE], "suite": "nobj-conformance/0.1.0", "results": results}
    (here / "results-nobj-py.json").write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    graded = [r for r in results if "match" in r]
    print(f"nobj-py: {sum(1 for r in graded if r['match'])}/{len(graded)} graded; "
          f"{len([r for r in results if 'skipped' in r])} skipped (profile)")
    for r in results:
        if r.get("match") is False:
            print(f"  FAIL {r['id']}: {r.get('error') or json.dumps(r.get('actual'), ensure_ascii=False)}")


if __name__ == "__main__":
    main(sys.argv)
