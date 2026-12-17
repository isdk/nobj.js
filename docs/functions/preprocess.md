[**@isdk/nobj**](../README.md)

***

[@isdk/nobj](../globals.md) / preprocess

# Function: preprocess()

> **preprocess**(`text`, `separators?`): [`TextLine`](../interfaces/TextLine.md)[]

Defined in: [nobj-parse.ts:221](https://github.com/isdk/nobj.js/blob/6027359c4577e2ca106cb3c0f4ffc9e2d28b5fae/src/nobj-parse.ts#L221)

Preprocesses raw text into an array of TextLine objects.
Filters out empty lines and identifies list markers and indentation.

## Parameters

### text

`string`

Raw input text.

### separators?

`boolean` = `false`

the `separators` form in force: it decides what a word boundary inside a label
                    may look like, so the line taxonomy and the discovery regex cannot disagree
                    (ruling D19). `false` is the core grammar.

## Returns

[`TextLine`](../interfaces/TextLine.md)[]

Array of TextLine metadata objects.
