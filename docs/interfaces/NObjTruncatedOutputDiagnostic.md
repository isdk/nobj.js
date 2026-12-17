[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / NObjTruncatedOutputDiagnostic

# Interface: NObjTruncatedOutputDiagnostic

Defined in: [options.ts:152](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L152)

A document the output never finished: a bracket the body opened was still open when the text
stopped (ruling D28). Reading back what arrived is a tolerance, and its cost is the rest of the
write, so it is stated (the demand D13 makes of every tolerance).

It is its own code and not `json_text_dropped` because the caller does something different with
each: wrapper prose is typesetting, an unfinished write is content that never came, and the answer
to that is to ask again.

`keys` names the members the cut created — a key the text wrote and then ran out behind. They are
**absent** from the result under every `emptyValue`: writing `null` / `""` / `[]` there would
finish the model's sentence for it. D26's licence is "the model named this member and gave it
nothing"; a cut never gave that fact. `dropped` is the fragment the cut took with it, which the
repair hands back.

## Properties

### code

> **code**: `"output_truncated"`

Defined in: [options.ts:153](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L153)

***

### dropped

> **dropped**: `string`[]

Defined in: [options.ts:159](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L159)

The text the cut took, as the repair named it.

***

### keys

> **keys**: `string`[]

Defined in: [options.ts:157](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L157)

The members the cut created, named as the Schema declares them; absent from the result.

***

### line

> **line**: `number`

Defined in: [options.ts:155](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L155)

1-based line the text stops on — where the cut fell.
