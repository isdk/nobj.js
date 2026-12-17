[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / NObjCandidateChoiceDiagnostic

# Interface: NObjCandidateChoiceDiagnostic

Defined in: [options.ts:185](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L185)

A choice the reader made between the alternatives one Schema offered (`oneOf`, `anyOf`, or a type
written as an array). It is reported whether or not the choice was a guess, as `indent_mismatch`
is: `key_lines` / `markers` / `scalar` mean a candidate's structure matched the bytes, while
`null_word`, `string_fallback` and `no_candidate` mean nothing matched and the reader settled
(ruling D23). `no_candidate` is the loud one — the value's shape came from the first candidate
listed, so the same contract written in another order would have produced another value.

Reporting is not correcting: the reader does not refuse the field or change the value because a
ground is a guess. Deciding what to do with it belongs to the contract layer (ruling D13).

## Properties

### alternatives

> **alternatives**: `number`

Defined in: [options.ts:190](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L190)

How many alternatives the Schema put on offer.

***

### chosen

> **chosen**: `string`

Defined in: [options.ts:192](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L192)

The type of the candidate the reader settled on.

***

### code

> **code**: `"candidate_choice"`

Defined in: [options.ts:186](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L186)

***

### line

> **line**: `number`

Defined in: [options.ts:188](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L188)

1-based line where the block the alternatives were offered for starts.

***

### why

> **why**: `"key_lines"` \| `"markers"` \| `"scalar"` \| `"null_word"` \| `"string_fallback"` \| `"no_candidate"`

Defined in: [options.ts:194](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/options.ts#L194)

The ground the choice was made on.
