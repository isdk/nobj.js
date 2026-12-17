[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / DOC\_MARKER\_TAGS

# Variable: DOC\_MARKER\_TAGS

> `const` **DOC\_MARKER\_TAGS**: readonly \[`"yaml"`, `"yml"`, `"json"`, `"ini"`, `"toml"`\]

Defined in: [line-kind.ts:50](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/line-kind.ts#L50)

The format names that may follow a rule line. Closed on purpose: the word after the rule has to
name a format whose body NObj can read as fields, so `--- 以下是正文` or `--- python` stays text.
`json` is listed because a fenced/labeled wrapper is one shape regardless of channel; the bracketed
body itself is handled by the pseudo-JSON rung (`pseudoJson` / `locate`), not by this line rule.
