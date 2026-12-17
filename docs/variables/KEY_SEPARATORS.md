[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / KEY\_SEPARATORS

# Variable: KEY\_SEPARATORS

> `const` **KEY\_SEPARATORS**: readonly `string`[]

Defined in: [field-label.ts:51](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/field-label.ts#L51)

The characters that count as a word separator inside a field name: `official_language`,
`Official-Language`, `official language` are one name when the `separators` form is on.

Declared once because three readers have to agree on it — the folding that splits a label into
tokens, the pattern that joins them again, and the pseudo-JSON channel, which is handed this
very set rather than the repair library's own default. Two lists that drift are a contract that
drifts (ruling I-32).

Not in the set: `.`, which is content (`area.km2` is not `area km2`), and newlines, which end the
line a key lives on. camelCase is absent for a different reason: it writes the boundary as a
letter-case change, and only the `case` form can see it.
