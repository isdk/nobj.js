// SPDX-License-Identifier: Apache-2.0
import { jsonRepairResult, locateJsonCandidates, type EmptyMember } from '@isdk/json-repair'
import { extractCodeBlock, parseYaml } from '@isdk/ai-tool'
import {
  type ResolvedNObjOptions,
  type NObjOptions,
  getSkipDirectives,
  isSkippedProperty,
  jsonRepairOptionsOf,
  resolveOptions,
} from './options'
import { adjustResolvedNObjValue, dropCutMembers, settleEmptyMembersByType } from './nobj-value'
import { declaredTypes } from './schema-walk'
import { fieldLabelOfLine, getGenericKeyRegex, isNumericLabel, MAX_FIELD_LABEL_LENGTH } from './field-label'
import { classifyLine, hasListMarker, markerTagOf, type LineKind } from './line-kind'
import { adoptRaggedKeys, type KeyLocation, type RaggedKey } from './key-indent'
import {
  getObjectKeyRegex,
  isKeyMatch,
  keyPatternRegex,
  foldKeyLabel,
  displayNameAliases,
  propertyKeyInfos,
  declaredLabelSet,
  isDeclaredLabel,
} from './key-matching'
import { markdownOptionsOf, removeMarkdown } from './markdown'

// Re-exported so `import { ... } from '@isdk/nobj'` keeps working; each lives in its own module.
export {
  DEFAULT_SKIP_DIRECTIVES,
  type NObjOptions,
  type NObjParseOptions,
  type FieldValueBoundaryMode,
  type KeyNameForm,
  type ResolvedKeyNames,
  type MarkdownEmphasisMode,
  type MarkdownFenceMode,
  type PseudoJsonRepairMode,
  type DocMarkerMode,
  type JsonRepairOptions,
  jsonRepairOptionsOf,
} from './options'
export { fieldLabelOfLine, fieldLabelPattern, getGenericKeyRegex, isNumericLabel, lineLooksLikeField, MAX_FIELD_LABEL_LENGTH } from './field-label'
export { DOC_MARKER_TAGS, isDocMarkerLine, markerTagOf, type DocMarkerTag, type LineKind } from './line-kind'
export {
  getObjectKeyRegex,
  isKeyMatch,
  keyPatternsOf,
  keyPatternRegex,
  foldKeyLabel,
  normalizeKeyName,
  displayNameAliases,
  propertyKeyInfos,
  removeKey,
} from './key-matching'
export { KEY_SEPARATORS, KEY_SEPARATOR_CLASS } from './field-label'
export { removeMarkdown, type MarkdownOptions } from './markdown'

/**
 * Represents a single line of text with its metadata.
 */
export interface TextLine {
  /** Content after trimming whitespace. */
  content: string;
  /** Original line content including whitespace. */
  rawContent: string;
  /** Indentation level (number of leading spaces). */
  indent: number;
  /** Original line number in the source text. */
  index: number;
  /** Whether the line starts with a list marker (e.g., '-', '*', '1.'). */
  isListItem: boolean;
  /**
   * What this line is, decided once in `preprocess` and read everywhere else (see `line-kind.ts`).
   * Schema-independent on purpose: the kind answers "what shape is this line", never "may this
   * profile drop it".
   */
  kind: LineKind;
  /**
   * True for the text left over on the same line after a key was removed (`Note: see below: x`
   * leaves `see below: x`). Such text is the value of that key: it must not be scanned for another
   * key, or a colon inside a sentence would invent a nested object.
   */
  isKeyRemainder?: boolean;
}

/** Regex for identifying markdown-style list markers. */
const LIST_ITEM_REGEX = /^([-*]|\d+\.)\s/;

/**
 * Boolean vocabulary, split by profile (D4).
 *
 * `core-0.1` accepts exactly `true` / `false` (case-insensitive ASCII). Everything else is
 * left as the source string, so the contract layer reports a type violation instead of the
 * reader guessing — the same rule that keeps `0644` from becoming 420 and `null` under a
 * string field from becoming `null`. `full` adds the natural-language spellings an LLM
 * actually emits in English, and the CJK spellings our CJK key/value support demands.
 *
 * This table applies to a **declared** `type: boolean` only. An undeclared property reads its type
 * from `UNTYPED_BASE_LITERALS` below (D22) — otherwise `Flag: 是` and an untyped `V: 是` disagreed,
 * and the pseudo-JSON channel knew neither word.
 */
export const CORE_TRUE_WORDS: readonly string[] = ['true']
export const CORE_FALSE_WORDS: readonly string[] = ['false']
export const FULL_EXTRA_TRUE_WORDS: readonly string[] =
  ['yes', 'y', 'on', 'ok', '是', '对', '有', '真', '开', '开启', '启用']
export const FULL_EXTRA_FALSE_WORDS: readonly string[] =
  ['no', 'n', 'off', '否', '不', '错', '无', '假', '关', '关闭', '禁用']

/**
 * The closed set a value may take a type from when the contract declares none (D22) — one set, read
 * the same way by both channels: what JSON itself spells, and nothing that needs a dictionary.
 *
 * `None`, `nil`, `undefined`, `yes`, `是`, `TRUE` are words; recognising them takes a table, and the
 * reader makes no dictionary guesses (D4/D6). Those tables stay where they belong: a declared
 * `type: boolean` still reads them (D4). `parseOneOf` below is the other place a null word is
 * consulted, to choose among *declared* candidates rather than to type an undeclared value — and it
 * reports that shortcut as `candidate_choice` / `why: 'null_word'` so the guess is auditable (D23).
 */
export const UNTYPED_BASE_LITERALS = new Map<string, null | boolean>([
  ['null', null],
  ['true', true],
  ['false', false],
])

/**
 * The number shape D22 admits: an optionally signed decimal with an optional fraction and exponent.
 * A leading zero is a written digit run, so `0644` is 644 — as the pseudo-JSON channel already reads
 * it — not an octal claim. What JavaScript's `Number()` took and no JSON writer emits stays text:
 * `0x10`, `Infinity`, `NaN`, `1_000`, and a number with a tail (`42 apples`).
 */
export const UNTYPED_NUMBER_PATTERN = /^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/

/**
 * The type a value's own bytes state for a property the contract left untyped, or `undefined` when
 * they state none and the value stays text.
 */
export function untypedValueOf(text: string): null | boolean | number | undefined {
  const written = text.trim()
  if (UNTYPED_BASE_LITERALS.has(written)) return UNTYPED_BASE_LITERALS.get(written)
  return UNTYPED_NUMBER_PATTERN.test(written) ? Number(written) : undefined
}

/** Is `lower` a truth word? On the core profile only the core table applies. */
function isTrueWord(lower: string, isCore: boolean): boolean {
  return CORE_TRUE_WORDS.includes(lower) || (!isCore && FULL_EXTRA_TRUE_WORDS.includes(lower))
}

/** Is `lower` a falsity word? On the core profile only the core table applies. */
function isFalseWord(lower: string, isCore: boolean): boolean {
  return CORE_FALSE_WORDS.includes(lower) || (!isCore && FULL_EXTRA_FALSE_WORDS.includes(lower))
}

/**
 * Main entry point for the next-generation NObj parser.
 * It uses a schema-guided recursive descent approach to parse structured natural language text.
 *
 * @param text - The natural language text to parse.
 * @param schema - The JSON Schema defining the expected structure.
 * @param options - Optional parsing configuration.
 * @returns The parsed object or array.
 */
export async function NObjParseNext(text: string, schema: any, options: NObjOptions = {}) {
  if (!text) return undefined;

  // Defaults are applied exactly ONCE, here, and the resolved object is what the recursion sees.
  // Re-deriving defaults deeper down is how a switch and a hard-coded default drift apart.
  // The default profile is `full` - the production profile; `core-0.1` is opt-in.
  const resolved = resolveOptions(options)

  // text = text.trim() // REMOVED: trim() destroys relative indentation of the first line
  if (resolved.fences === 'extract' && text.includes('```')) {
    const trimmedText = text.trim();
    let result: any = extractCodeBlock(trimmedText, ['json', 'yaml'])
    const lang = result?.lang
    if (lang === 'json') {
      const repaired = await repairJson(result + '', schema, resolved)
      // The repair library knows JSON, not NObj's value layer: skip-directive properties are
      // only removed here, where every channel rejoins it (I-26).
      if (repaired) return adjustResolvedNObjValue(repaired.value, schema, resolved)
    } else if (lang === 'yaml') {
      try {
        result = parseYaml(result + '')
        return adjustResolvedNObjValue(result, schema, resolved)
      } catch (err) {
        // console.log('nobj yaml try parse error:', err)
      }
    }
  }
  // A fence the output never closed, and a fence the extractor could not read, are cuts too: the bytes
  // still go to the repair rung, whose own gate decides whether a document is in them (ruling D28).
  // Only a fence path that produced a value ends the run. With `fences: 'off'` the gate refuses a
  // fenced text, so a switch the caller turned off is not undone from the other direction (D13).
  if (resolved.pseudoJson === 'repair' && isJsonObjectText(text.trim(), resolved)) {
    const repaired = await repairJson(text.trim(), schema, resolved)
    if (repaired) return adjustResolvedNObjValue(repaired.value, schema, resolved)
  }

  // 1. Preprocessing: Split into TextLine objects with metadata, then drop the document furniture
  //    the `full` profile is allowed to skip (ruling D16; `core-0.1` keeps every byte).
  const lines = skipDocMarkers(preprocess(text, resolved.keyNameForms.separators), schema, resolved);

  // 2. Recursive Parsing
  const result = parseNode(lines, schema, resolved);

  // 3. Shared value layer — the same code path the renderer uses (emptyValue, skipDirectives)
  return adjustResolvedNObjValue(result, schema, resolved);
}

/**
 * Preprocesses raw text into an array of TextLine objects.
 * Filters out empty lines and identifies list markers and indentation.
 *
 * @param text - Raw input text.
 * @param separators - the `separators` form in force: it decides what a word boundary inside a label
 *                     may look like, so the line taxonomy and the discovery regex cannot disagree
 *                     (ruling D19). `false` is the core grammar.
 * @returns Array of TextLine metadata objects.
 */
export function preprocess(text: string, separators: boolean = false): TextLine[] {
  const rawLines = text.split(/\r?\n/);
  const result: TextLine[] = [];

  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i];
    if (!raw.trim()) continue; // Skip empty lines

    // Calculate indent
    const match = raw.match(/^(\s*)/);
    const indent = match ? match[1].length : 0;

    const trimmed = raw.trim();

    // Check for list item markers: "- ", "* ", "1. "
    const isListItem = LIST_ITEM_REGEX.test(trimmed);

    result.push({
      content: trimmed,
      rawContent: raw,
      indent,
      index: i,
      isListItem,
      kind: 'continuation'
    });
  }

  // One classification pass, over the lines that survived the empty-line filter: `next` is therefore
  // the next line with content, so a blank line between `--- yaml` and its first field does not hide
  // the document under the marker.
  for (let i = 0; i < result.length; i++)
    result[i].kind = classifyLine(result[i].content, result[i + 1]?.content ?? null, separators);

  return result;
}

/**
 * Drop the lines ruling D16 calls document furniture — a rule (`---`, `***`, `___`, `- - -`), a
 * document end (`...`), or a rule naming a format (`--- yaml`) — and report each one dropped.
 *
 * Dropping happens **before** parsing, so no other code has to know: the old three sites that treated
 * a rule as a block end or an array separator are gone, and with them the case where the text after a
 * rule was silently lost. A marker line is not a boundary; the lines under it still belong to the
 * document.
 *
 * A tagged marker is kept when its guard fails: the tag is in the closed list, the line under it is
 * key-shaped (already decided by the classifier), and that label is one the **schema declares**.
 * Without the last one there is no document to unwrap, only bytes the writer typed.
 */
function skipDocMarkers(lines: TextLine[], schema: any, options: ResolvedNObjOptions): TextLine[] {
  if (options.markers === 'keep') return lines;
  const declared = declaredLabelSet(schema, options);
  const kept: TextLine[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.kind !== 'marker') {
      kept.push(line);
      continue;
    }
    if (markerTagOf(line.content) !== null) {
      const label = lineLabelOf(lines[i + 1], options.keyNameForms.separators);
      if (!label || !isDeclaredLabel(label, declared, options)) {
        kept.push(line); // no readable document under it: ordinary text
        continue;
      }
    }
    options.onDiagnostic?.({ code: 'noise_skipped', text: line.content, line: line.index + 1 });
  }
  return kept;
}

/** The field label of a line, if it is shaped like one (null for prose and for a missing line). */
function lineLabelOf(line: TextLine | undefined, separators: boolean): string | null {
  return line ? fieldLabelOfLine(line.content, MAX_FIELD_LABEL_LENGTH, separators) : null;
}

/**
 * Core recursive parsing function that dispatches based on schema type.
 *
 * @param lines - Block of lines to parse.
 * @param schema - Schema for this block.
 * @param options - Parser options.
 */
function parseNode(lines: TextLine[], schema: any, options: ResolvedNObjOptions): any {
  // An absent schema means "unconstrained" (D5) — the same shape as `{}`, not "hand the text back".
  if (!schema) schema = {};
  if (isSkippedProperty(schema, options)) return undefined;
  if (lines.length === 0) return undefined;

  // Handle oneOf / anyOf (Speculative Parsing)
  if (schema.oneOf || schema.anyOf) {
    return parseOneOf(lines, schema.oneOf || schema.anyOf, options);
  }

  const type = schema.type;

  if (type === 'object') {
    return parseObject(lines, schema, options);
  } else if (type === 'array') {
    return parseArray(lines, schema, options);
  } else if (type === 'null') {
    reportNullFromText(lines, options);
    return null;
  } else if (type === 'string' || type === 'number' || type === 'integer' || type === 'boolean') {
    if (isDirectiveLine(joinLines(lines), options)) return undefined;
    return parsePrimitive(lines, schema, options);
  } else {
    // No explicit type. Unconstrained inference is a `full` behaviour (D5): on `core-0.1` the
    // block keeps its source text and the contract layer reports the type violation.
    // Inference is all-or-nothing and ordered: an object if every line carries a key,
    // else an array if every line carries a list marker, else a string.
    if (!options.isCore &&
      (Object.keys(schema).length === 0 || schema.properties || schema.additionalProperties !== false || schema.patternProperties)) {
      const asObject = parseObject(lines, { ...schema, type: 'object' }, { ...options, _strictInference: true } as any);
      if (asObject !== undefined) return asObject;
      if (lines.length > 0 && lines.every(l => l.isListItem)) {
        const asArray = parseArray(lines, { ...schema, type: 'array' }, options);
        if (asArray !== undefined) return asArray;
      }
    }
    if (isDirectiveLine(joinLines(lines), options)) return undefined;
    return parsePrimitive(lines, schema, options);
  }
}

/**
 * Parses a block of lines into an object based on property keys defined in the schema.
 * Supports additionalProperties and patternProperties.
 * Dynamic keys must appear after all known properties and share the same indentation.
 *
 * @param lines - Lines belonging to the object.
 * @param schema - Object schema with properties.
 * @param options - Parser options.
 */
function parseObject(lines: TextLine[], schema: any, options: ResolvedNObjOptions): any {
  const result: any = {};
  const properties = schema.properties || {};
  const patternProperties = schema.patternProperties || {};
  const additionalProperties = schema.additionalProperties;
  const isStrict = (options as any)._strictInference;

  // Canonical key AND declared display name are both accepted (owner ruling, see keyPatternsOf).
  const keyInfos = propertyKeyInfos(schema, options)
  // Which names the text may use is one question with one answer here (ruling I-32): the forms
  // decide the patterns a line is matched with, the same forms decide whether a key-shaped line is
  // a KNOWN key. In core an unrecognized-but-key-shaped line is an UNDECLARED key (kept, D2) - it
  // must not be silently claimed as "a known key we chose not to bind", which is what made known
  // labels swallow their neighbours' lines.
  const forms = options.keyNameForms
  const folding = forms.case || forms.separators
  const knownKeyNames = new Set<string>();
  for (const i of keyInfos) {
    knownKeyNames.add(i.key)
    knownKeyNames.add(i.displayName)
    if (folding) { knownKeyNames.add(foldKeyLabel(i.key, forms)); knownKeyNames.add(foldKeyLabel(i.displayName, forms)) }
  }
  const isKnownKeyName = (name: string) => knownKeyNames.has(name) || (folding && knownKeyNames.has(foldKeyLabel(name, forms)));
  const skippedNames: string[] = [];

  for (const key of Object.keys(properties)) {
    const propSchema = properties[key];
    if (isSkippedProperty(propSchema, options)) {
      skippedNames.push(key);
      if (propSchema.name) skippedNames.push(propSchema.name);
    }
  }

  // 1. Locate all property keys in the text
  const keyLocations: KeyLocation[] = [];
  let baseIndent: number | null = null;
  // The indent of this level, decided once and then applied to every line (ruling D20): the first line
  // that names a field the Schema declares, and failing that the first field-shaped line (Phase 2).
  // What it is NOT: the minimum indent in the block — the second implementation used that, and with a
  // third reading available in this file, ragged siblings had three answers to one question. The
  // indent test applies to a declared key like to any other; being named by the Schema buys a field,
  // it does not buy an exemption from the level's indent (ruling D17).
  let maxKnownLineIdx = -1;

  // Phase 1: Scan for known properties
  // A declared key at another indent is not a key site (ruling D17: a value ends at the next
  // key-shaped line at the SAME indent), so it would otherwise vanish without a trace: collect it as
  // a candidate and let `adoptRaggedKeys` decide, and say (I-38).
  const raggedKeys: RaggedKey[] = []
  lines.forEach((line, idx) => {
    if (line.isKeyRemainder) return; // leftover text after a key is that key's value, not a key site
    for (const info of keyInfos) {
      const pattern = info.patterns.find(pt => keyPatternRegex(pt, false, forms).test(line.content));
      if (pattern !== undefined) {
        if (baseIndent === null) baseIndent = line.indent;
        // For known properties, we are more lenient but still prefer baseIndent
        if (baseIndent === null || line.indent === baseIndent) {
          const propSchema = isSkippedProperty(properties[info.key], options) ? null : properties[info.key];
          keyLocations.push({ key: info.key, displayName: info.displayName, pattern, lineIndex: idx, matchedStr: line.content, propSchema });
          maxKnownLineIdx = idx;
        } else {
          raggedKeys.push({ key: info.key, displayName: info.displayName, pattern, lineIndex: idx });
        }
        break;
      }
    }
  });

  // Phase 2: Scan for dynamic properties (patternProperties & additionalProperties)
  const genericRegex = getGenericKeyRegex(false, options.keyNameForms.separators);
  const matchedIndices = new Set(keyLocations.map(loc => loc.lineIndex));
  // D17: shape and indent decide whether a line is a key site; where it sits relative to the
  // declared keys never does. `declared-only` is the compatibility arm and restores the old
  // positional gate, so it stays reachable and observable (D13).
  const anyFieldLine = (options.boundaries ?? 'any-field-line') === 'any-field-line';

  for (let i = 0; i < lines.length; i++) {
    if (matchedIndices.has(i)) continue;

    const line = lines[i];
    if (line.isKeyRemainder) continue; // same-value text, not a key site (see TextLine.isKeyRemainder)
    const match = genericRegex.exec(line.content);
    if (match) {
      const dynamicKey = match[3];
      // D11 (supplemented 2026-12-03): digits are not a name, so a numeric candidate is not a key
      // site — and no schema can commit it. A numeric key that the contract *names* binds in Phase 1;
      // a `patternProperties` pattern matches a name without declaring one. This is also what makes
      // `TextLine.kind` (same grammar) and the key-location table answer that question once.
      if (isNumericLabel(dynamicKey)) continue;
      const skipDirectives = getSkipDirectives(options);
      let isDirective = skipDirectives.includes(dynamicKey) || skippedNames.includes(dynamicKey);
      let matchedSchema: any;

      if (!isDirective) {
        // Try patternProperties
        for (const pattern in patternProperties) {
          if (new RegExp(pattern).test(dynamicKey)) {
            matchedSchema = patternProperties[pattern];
            break;
          }
        }

        // Try additionalProperties
        if (matchedSchema === undefined) {
          if (additionalProperties !== false) {
            matchedSchema = (typeof additionalProperties === 'object' && additionalProperties !== null)
              ? additionalProperties
              : {}; // Default to empty schema
          } else {
            matchedSchema = null; // Boundary only
            // full profile only: dropping an undeclared key must stay auditable
            const onDiagnostic = options.onDiagnostic
            if (onDiagnostic)
              onDiagnostic({ code: 'dropped_key', key: dynamicKey, line: (line.index ?? i) + 1 });
          }
        }

        if (matchedSchema && isSkippedProperty(matchedSchema, options)) {
          isDirective = true;
          matchedSchema = null;
        }
      } else {
        matchedSchema = null;
      }

      if (baseIndent === null) baseIndent = line.indent;

      // A line that starts with a list marker is a member, not a discovered key, on `core-0.1`
      // (D8; `nobj-py` has always read it this way). On `full` the marker is the formatting a label
      // sits behind, so `*   **Members**: x` is a field line there (D12) — a difference in markdown
      // hygiene, not in the boundary rule.
      const memberLine = options.isCore && hasListMarker(line.content)
      // Directives can appear anywhere. Otherwise a key-shaped line at the object's indent is a key
      // site wherever it sits (D17); only the compatibility arm asks where the declared keys were.
      if (!memberLine && line.indent === baseIndent && !isKnownKeyName(dynamicKey) && (isDirective || anyFieldLine || i > maxKnownLineIdx)) {
        keyLocations.push({ key: dynamicKey, displayName: dynamicKey, lineIndex: i, matchedStr: line.content, propSchema: matchedSchema });
      }
    }
  }

  // Ensure key locations are in order after interleaved Phase 2 matches
  keyLocations.sort((a, b) => a.lineIndex - b.lineIndex);

  adoptRaggedKeys(raggedKeys, keyLocations, lines, schema, properties, baseIndent ?? 0, options)

  // Strict inference check: all lines at baseIndent must be keys
  if (isStrict) {
    if (keyLocations.length === 0) return undefined;
    const linesAtBase = lines.filter(l => l.indent === baseIndent).length;
    if (keyLocations.length < linesAtBase) return undefined;
  }

  if (keyLocations.length === 0) {
    return {};
  }

  // 2. Slice the lines into blocks for each property and recurse
  for (let i = 0; i < keyLocations.length; i++) {
    const current = keyLocations[i];
    if (current.propSchema === null) continue; // Skip unknown properties when additionalProperties is false

    const next = keyLocations[i + 1];

    const startLineIdx = current.lineIndex;
    const endLineIdx = next ? next.lineIndex : lines.length;

    const keyLines: TextLine[] = [];

    // Process the line where the key was found: remove the key prefix
    const regex = getObjectKeyRegex(current.displayName, true, current.pattern, options.keyNameForms);
    const content = removeMarkdown(lines[startLineIdx].content, markdownOptionsOf(options));
    const match = regex.exec(content);
    if (match) {
      const consumed = match[0].length;
      const firstLineContent = content.slice(consumed).trim();
      if (firstLineContent) {
        keyLines.push({
          ...lines[startLineIdx],
          content: firstLineContent,
          indent: lines[startLineIdx].indent + consumed,
          isListItem: isListItem(firstLineContent),
          isKeyRemainder: true,
        });
      }
    }

    // Collect the lines of this value: the next key location already ended the block, and a document
    // marker line was dropped before parsing began (ruling D16) — it ends nothing here.
    for (let j = startLineIdx + 1; j < endLineIdx; j++) {
      keyLines.push(lines[j]);
    }

    // Recursively parse the collected block
    result[current.key] = parseNode(keyLines, current.propSchema, options);
  }

  return result;
}

/**
 * Parses a block of lines into an array.
 * Supports:
 * 1. Explicit separators via `x-sep` (string or RegExp) in schema.
 * 2. Marked lists (markdown style: "-", "*", "1.").
 * 3. Implicit lists (repeated property keys in objects).
 * 4. Comma-separated primitives.
 *
 * @param lines - Lines belonging to the array.
 * @param schema - Array schema with items definition.
 * @param options - Parser options.
 */
function parseArray(lines: TextLine[], schema: any, options: ResolvedNObjOptions): any {
  const text = joinLines(lines);
  if (/^\[\s*\]($|\r?\n)/.test(text)) return [];

  const result: any[] = [];
  const itemSchema = schema.items;
  const xSep = schema['x-sep'];

  if (xSep) {
    let processingText = text;
    if (processingText[0] === '[' && processingText[processingText.length - 1] === ']') {
      processingText = processingText.slice(1, -1);
    }
    const parts = splitBySeparator(processingText, xSep);
    for (const rawPart of parts) {
      // The backslash that hid a separator from the splitter is not content (I-41).
      const part = unescapeSeparators(rawPart, xSep);
      // Split each item into virtual lines.
      // If the item is expected to be an object, we also split by common property separators (comma).
      const internalSep = isObjectSchema(itemSchema) ? /[,，、\n]/ : /\r?\n/;
      const segments = splitBySeparator(part, internalSep);
      // A newline is never hidden by a backslash, so only the comma family is unescaped here.
      const hidden = isObjectSchema(itemSchema) ? /[,，、]/ : null;
      const partLines = segments.map((content, idx) => ({
        content: (hidden ? unescapeSeparators(content, hidden) : content).trim(),
        rawContent: content,
        indent: 0,
        index: idx,
        isListItem: false,
        // a fragment of one split line gets the same shape label a real line would get
        kind: classifyLine((hidden ? unescapeSeparators(content, hidden) : content).trim(), null, options.keyNameForms.separators)
      })).filter(l => l.content);

      if (partLines.length === 0) continue;

      const val = parseNode(partLines, itemSchema, options);
      if (val !== undefined) result.push(val);
    }
    return result;
  }

  // 1. Identify items
  // Check if it's a marked list starting with markers like "-", "*", or "1. "
  let isMarked = false;
  let firstLineIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    const content = lines[i].content.trim();
    if (!content || content === '[' || content === ']') continue;
    isMarked = lines[i].isListItem;
    firstLineIdx = i;
    break;
  }

  if (isMarked) {
    const items: TextLine[][] = [];
    let currentItemLines: TextLine[] = [];
    let baseIndent: number | null = null;
    // how many items came from an actual marker line (as opposed to continuation text)
    let markedItems = 0;

    for (let i = firstLineIdx; i < lines.length; i++) {
      const line = lines[i];

      if (line.isListItem) {
        if (baseIndent === null) {
          baseIndent = line.indent;
          const match = line.content.match(LIST_ITEM_REGEX);
          const consumed = match ? match[0].length : 0;
          const cleanContent = line.content.slice(consumed).trim();
          markedItems++;
          currentItemLines.push({
            ...line,
            content: cleanContent,
            indent: line.indent + consumed,
            isListItem: isListItem(cleanContent)
          });
        } else if (line.indent <= baseIndent) {
          // New list item found at same or shallower indent level
          if (currentItemLines.length > 0) items.push(currentItemLines);
          currentItemLines = [];
          const match = line.content.match(LIST_ITEM_REGEX);
          const consumed = match ? match[0].length : 0;
          const cleanContent = line.content.slice(consumed).trim();
          markedItems++;
          currentItemLines.push({
            ...line,
            content: cleanContent,
            indent: line.indent + consumed,
            isListItem: isListItem(cleanContent)
          });
        } else {
          // Indented line under current list item. A marker line deeper than the list's own indent is
          // the same hazard as a ragged key (I-38), but there is no declared name behind it to vouch
          // for the line, so it is only ever reported. A nested array is the exception: writing its
          // inner items one level deeper is how the core shape works (`- - a1` / `  - a2`).
          if (!declaredTypes(itemSchema).includes('array'))
            options.onDiagnostic?.({
              code: 'indent_mismatch',
              what: 'item',
              key: null,
              line: line.index + 1,
              indent: line.indent,
              expectedIndent: baseIndent,
              fixed: false,
              why: 'array_item',
            })
          // Indented line under current list item
          currentItemLines.push(line);
        }
      } else {
        currentItemLines.push(line);
      }
    }
    if (currentItemLines.length > 0) items.push(currentItemLines);

    // If multiple items found, or it's an object list, parse them
    if (items.length > 1 || (items.length === 1 && !isStringSchema(itemSchema))) {
      for (const itemLines of items) {
        const val = parseNode(itemLines, itemSchema, options);
        if (val !== undefined) result.push(val);
      }
      return result;
    }
    // Fallback if only one item and it's a string (might be comma separated).
    // A marker line really was the item, though, so a single marked item is still a
    // one-element list: `- - b1` is [["b1"]], not the string "b1".
    if (items.length === 1 && markedItems === 0) {
      lines = items[0];
    }
    else if (items.length === 1) {
      const val = parseNode(items[0], itemSchema, options);
      if (val !== undefined) result.push(val);
      return result;
    }
  }

  // Fallback: Implicit list (repeated keys in text)
  if (itemSchema && itemSchema.type === 'object') {
    return parseImplicitList(lines, itemSchema, options);
  }

  // Fallback: Comma-separated strings/numbers — full profile only; core-0.1 never
  // guesses element boundaries (see criteria/OPEN-QUESTIONS.md in @isdk/nobj-paper, D1)
  if (!options.isCore && itemSchema && (itemSchema.type === 'string' || itemSchema.type === 'number' || itemSchema.type === 'integer')) {
    let text = joinLines(lines);
    if (text[0] === '[' && text[text.length - 1] === ']') {
      text = text.slice(1, -1);
    }
    const parts = splitBySeparator(text, /[,，、]/);
    for (const part of parts) {
      const unescaped = unescapeSeparators(part, /[,，、]/);
      const partLines = [{ content: unescaped, rawContent: part, indent: 0, index: 0, isListItem: false, kind: classifyLine(unescaped, null, options.keyNameForms.separators) }];;
      const val = parseNode(partLines, itemSchema, options);
      if (val !== undefined) result.push(val);
    }
    return result;
  }

  // core-0.1: with no explicit list marker there is no element boundary to read,
  // and guessing one is not core semantics — return the block as a single value and
  // let the contract layer report the type mismatch (criteria/OPEN-QUESTIONS.md in @isdk/nobj-paper, D1)
  if (options.isCore)
    return parsePrimitive(lines, itemSchema ?? {}, options);

  // Default: Parse the whole block as one item
  return [parseNode(lines, itemSchema, options)];
}

/** Checks if a schema defines a simple primitive string/number type. */
function isStringSchema(schema: any): boolean {
  return schema && (schema.type === 'string' || schema.type === 'number' || schema.type === 'integer');
}

/** Checks if a schema defines an object type. */
function isObjectSchema(schema: any): boolean {
  if (!schema) return false;
  if (schema.oneOf || schema.anyOf) {
    return (schema.oneOf || schema.anyOf).some((s: any) => isObjectSchema(s));
  }
  return schema.type === 'object' || schema.properties || schema.additionalProperties || schema.patternProperties;
}

/** Checks if a string starts with a list marker. */
function isListItem(text: string): boolean {
  return LIST_ITEM_REGEX.test(text);
}

/**
 * Handles lists where objects are repeated without explicit markdown list markers.
 * It identifies boundaries by looking for repeated property keys.
 */
function parseImplicitList(lines: TextLine[], itemSchema: any, options: ResolvedNObjOptions): any[] {
  const result: any[] = [];
  let currentItemLines: TextLine[] = [];
  const itemKeyInfos = propertyKeyInfos(itemSchema, options, { skipSkipped: true });
  const seenKeys = new Set<string>();

  for (const line of lines) {
    let matchedKey: string | null = null;
    for (const info of itemKeyInfos) {
      if (isKeyMatch(line.content, info.patterns, options.keyNameForms)) {
        matchedKey = info.key;
        break;
      }
    }

    if (matchedKey) {
      if (seenKeys.has(matchedKey)) {
        // Boundary detected: we've seen this key before, start a new item
        if (currentItemLines.length > 0) {
          result.push(parseNode(currentItemLines, itemSchema, options));
        }
        currentItemLines = [];
        seenKeys.clear();
      }
      seenKeys.add(matchedKey);
    }
    currentItemLines.push(line);
  }

  if (currentItemLines.length > 0) {
    result.push(parseNode(currentItemLines, itemSchema, options));
  }
  return result;
}

/** A value that leads with a number: the number itself, and nothing before it (ruling D21). */
const NUMERIC_PREFIX = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/;

/**
 * Say what a number conversion threw away (ruling D21, I-43).
 *
 * `Count: 42 apples` under `type: integer` is `42`: the conversion succeeds on the number the value
 * leads with, and D6's promise — never throw, hand back the text when the conversion fails — is about
 * a value that is not a number at all. Converting is not free though: it deletes `apples`, and the
 * commonest way into this is a field the indent rule pushed into a value (ruling D20), where the
 * deleted text is a whole key and its value. So the value stands and the cost is reported.
 */
function reportNumberTruncated(
  text: string,
  type: 'integer' | 'number',
  value: number,
  lines: TextLine[],
  options: ResolvedNObjOptions
): void {
  const used = NUMERIC_PREFIX.exec(text);
  if (!used || used[0].length === text.length) return; // the number was the whole value
  options.onDiagnostic?.({
    code: 'number_truncated',
    type,
    line: (lines[0]?.index ?? 0) + 1,
    text,
    value,
    dropped: text.slice(used[0].length).trim(),
  });
}

/**
 * Parses primitive values (string, number, boolean) from lines.
 * Cleans markdown noise, handles basic type conversion, and unescapes characters.
 */
function parsePrimitive(lines: TextLine[], schema: any, options: ResolvedNObjOptions): any {
  if (Array.isArray(schema.type) && schema.type.length) {
    // 构造anyOf类型数组 to parseOneOf
    return parseOneOf(lines, schema.type.map((type: any) => ({ ...schema, type })), options);
  }

  let text = joinLines(lines);

  // Clean markdown noise (bold, italics, etc.)
  text = removeMarkdown(text, markdownOptionsOf(options));

  text = text.trim();

  // Strip leading/trailing JSON structure markers if they appear to be noise
  const leadNoise = /^[\s,\[{]+/;
  const trailNoise = /[\s,\]}]+$/;
  text = text.replace(leadNoise, '').replace(trailNoise, '').trim();

  // Basic cleaning: remove surrounding quotes. Whether the value was quoted is remembered: it is
  // what decides whether a backslash is an escape at all (I-41).
  const quoted = (text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))
  if (quoted) {
    text = text.slice(1, -1);
  }

  // Type interpretation may unwrap emphasis: `Count: **42**` under `type: integer` is the number 42.
  // A declared `string` (or no declared type at all) never gets this - inside a string, emphasis is
  // content (see `markdown.ts`; ruling D12 in `criteria/OPEN-QUESTIONS.md` of `@isdk/nobj-paper`).
  const declared = declaredTypes(schema);
  if (declared.length && !declared.includes('string'))
    text = text.replace(/^(?:\*|_){1,3}([\s\S]+?)(?:\*|_){1,3}$/, '$1').trim();

  // Re-strip in case markers were inside quotes or vice-versa
  text = text.replace(leadNoise, '').replace(trailNoise, '').trim();

  if (schema.type === 'null') {
    // A declared null type returns nothing whatever the field carried, so the text the model wrote
    // disappears from the result. That is a cost, and a cost that deletes content is stated the way a
    // truncated number is (ruling D23). An empty value is not this event: it belongs to `emptyValue`.
    // Reached for a list item declared `items: { type: 'null' }`; a property takes the same report in
    // `parseNode`.
    reportNullFromText(lines, options);
    return null;
  }

  const lower = text.toLowerCase();
  if (schema.type === 'integer') {
    const num = parseInt(text, 10);
    if (isNaN(num)) return text;
    reportNumberTruncated(text, 'integer', num, lines, options);
    return num;
  }

  if (schema.type === 'number') {
    const num = parseFloat(text);
    if (isNaN(num)) return text;
    reportNumberTruncated(text, 'number', num, lines, options);
    return num;
  }

  if (schema.type === 'boolean') {
    if (isTrueWord(lower, options.isCore)) return true;
    if (isFalseWord(lower, options.isCore)) return false;
    return text;
  }

  // A property the contract left untyped is text unless its own bytes state a type — `full` only
  // (D5, bounded by D22). The set is closed and shared with the pseudo-JSON channel: JSON's own
  // `null` / `true` / `false` and a decimal number. The truth-word table, another language's null
  // words and JavaScript's `Number()` reached past it, which made `V: None` null while
  // `{ "V": None }` was "None" — one declared field, typed by whichever channel happened to read it.
  if (!schema.type && !options.isCore) {
    const base = untypedValueOf(text)
    if (base !== undefined) return base
  }

  // One backslash rule for every channel (ISSUES I-41): a backslash is content. Inside a quoted
  // value the escapes strict JSON defines decode, because those are the bytes a writer uses to put
  // a newline or a quote inside a string. `\\(.)` over the whole value deleted a byte from
  // `note: C:\Users` and decoded nothing, so `line1\nline2` lost the backslash without gaining a
  // newline - and the core-0.1 reference implementation kept both bytes. The backslash that hid a
  // separator from a splitter is removed where the split happens, not here.
  if (quoted) {
    // Recorded before the decode: the sequences are what the text wrote, and after decoding they are
    // either gone (a JSON escape) or still sitting in the value with no mark on them.
    const bad = invalidEscapesOf(text)
    if (bad.length) options.onDiagnostic?.({ code: 'invalid_escape', line: lineOf(lines), escapes: bad })
    text = decodeJsonEscapes(text)
  }

  return text;
}

/** Joins content of lines with newlines and trims. */
function joinLines(lines: TextLine[]): string {
  return lines.map(l => l.content).join('\n').trim();
}

/** The 1-based line a block starts on, for the records the reader leaves behind. */
function lineOf(lines: TextLine[]): number {
  return (lines[0]?.index ?? 0) + 1;
}

/**
 * A declared `type: 'null'` took the field's text and returned nothing. The text vanished from the
 * result, so it is reported (ruling D23); an empty value carries no text and belongs to `emptyValue`.
 */
function reportNullFromText(lines: TextLine[], options: ResolvedNObjOptions): void {
  const written = joinLines(lines);
  if (written !== '')
    options.onDiagnostic?.({ code: 'null_from_text', line: lineOf(lines), text: written, value: null });
}

/**
 * Checks if a block of text starts with a skip directive.
 */
function isDirectiveLine(text: string, options: ResolvedNObjOptions): boolean {
  const match = getGenericKeyRegex(false, options.keyNameForms.separators).exec(text);
  if (!match) return false;
  const dynamicKey = match[3];
  const skipDirectives = getSkipDirectives(options);
  return skipDirectives.includes(dynamicKey);
}

// --- Helpers ---

/**
 * Speculative parsing for oneOf/anyOf schemas.
 * Chooses the first schema that seems to match the structure of the lines.
 * It checks for:
 * - Null/None/Nil values.
 * - Object properties.
 * - Array list markers.
 * - Primitive type compatibility (integer, number, boolean).
 *
 * Every choice is reported with the ground it was made on (ruling D23): a candidate
 * whose structure matched the bytes is a different event from one the reader settled on because
 * nothing matched, and the value alone cannot tell a caller which happened — the same contract
 * written `[object, null]` instead of `[null, object]` turns `V: banana` into an invented `{}`.
 * The null-word shortcut stays because it is load-bearing for tolerance: without it that `None` falls
 * through to the same invented shape. What was asked for is the record, not the removal.
 */
function parseOneOf(lines: TextLine[], candidates: any[], options: ResolvedNObjOptions): any {
  const line = lineOf(lines);
  const report = (
    schema: any,
    why: 'key_lines' | 'markers' | 'scalar' | 'null_word' | 'string_fallback' | 'no_candidate',
  ) =>
    options.onDiagnostic?.({
      code: 'candidate_choice',
      line,
      alternatives: candidates.length,
      chosen: String(schema?.type ?? 'any'),
      why,
    });

  const text = removeMarkdown(joinLines(lines), markdownOptionsOf(options)).toLowerCase();
  if (text === 'null' || text === 'none' || text === 'nil') {
    const nullSchema = candidates.find(s => s.type === 'null' && !isSkippedProperty(s, options));
    if (nullSchema) {
      report(nullSchema, 'null_word');
      return null;
    }
  }

  for (const schema of candidates) {
    if (isSkippedProperty(schema, options)) continue;

    if (schema.type === 'object' && schema.properties) {
      const infos = propertyKeyInfos(schema, options, { skipSkipped: true });
      const hasKey = lines.some(l => infos.some(i => isKeyMatch(l.content, i.patterns, options.keyNameForms)));
      if (hasKey) {
        report(schema, 'key_lines');
        return parseNode(lines, schema, options);
      }
    }
    if (schema.type === 'array') {
      const hasMarker = lines.some(l => l.isListItem);
      if (hasMarker) {
        report(schema, 'markers');
        return parseNode(lines, schema, options);
      }
    }
    if (schema.type === 'integer' || schema.type === 'number' || schema.type === 'boolean') {
      const val = parsePrimitive(lines, schema, options);
      if (typeof val === 'boolean' && schema.type === 'boolean') {
        report(schema, 'scalar');
        return val;
      }
      if (typeof val === 'number') {
        if (schema.type === 'number') {
          report(schema, 'scalar');
          return val;
        }
        if (schema.type === 'integer' && Number.isInteger(val)) {
          report(schema, 'scalar');
          return val;
        }
      }
    }
  }

  const textContent = joinLines(lines);
  if (isDirectiveLine(textContent, options)) return undefined;

  // Fallback to string or the first candidate
  const stringSchema = candidates.find(s => s.type === 'string' && !isSkippedProperty(s, options));
  if (stringSchema) {
    report(stringSchema, 'string_fallback');
    return parseNode(lines, stringSchema, options);
  }

  const firstValid = candidates.find(s => !isSkippedProperty(s, options));
  if (firstValid) {
    report(firstValid, 'no_candidate');
    return parseNode(lines, firstValid, options);
  }

  return undefined;
}

function isJsonObjectStr(str: string) {
  const firstChar = str[0]
  const lastChar = str[str.length - 1]
  return (firstChar === '{' && lastChar === '}') || (firstChar === '[' && lastChar === ']')
}

/**
 * Whether the pseudo-JSON rung reads this text at all (ISSUES I-8).
 *
 * `locate: false` keeps the gate exactly as it was: the text itself has to be bracket-delimited.
 * `locate: true` asks whether the **document body** is bracket-delimited once the lines around it
 * are ignored — that is what locating is, and it is what a model does when it writes
 * `---\n{...}\n...` or answers in a sentence after the JSON. The body test, not a "contains a
 * bracket" test, is what keeps a line-channel text that merely mentions brackets (`note: {x}`)
 * in the line channel, where it belongs.
 *
 * A body that **opens** a bracket and never closes it is a document too — the shape a write cut off
 * at max tokens leaves behind (ruling D28). Refusing it is refusing the one input `dangling` is for:
 * NObj states `dangling: true` and then never shows the library the bytes it names.
 *
 * Fence markers are chatter only while the `fences` switch says so: with `fences: 'off'` they are
 * text, and the repair rung must not undo a switch the caller turned off (ruling D13).
 */
function isJsonObjectText(text: string, options: ResolvedNObjOptions): boolean {
  if (isJsonObjectStr(text)) return true;
  if (!options.locate) return false;
  if (options.fences === 'off' && text.includes('```')) return false;
  return isJsonObjectStr(stripChatterEdges(text)) || isCutDocument(text);
}

/**
 * A document the output never finished: the bracket the body opens is still open at the end of the
 * text (ruling D28).
 *
 * The scan is the repair library's own (`locateJsonCandidates`, quote-aware and bracket-balanced),
 * because this question was implemented twice before and the two answers differed — that is exactly
 * how a cut write fell through. What is NObj's own is the **anchor**: the region has to be the whole
 * tail of the text and open at a line boundary, because a bracket opened **inside** a line belongs to
 * that line's value — `Tags: [a, b` and `Country: France\nNote: see [1` stay line text. A line-shape
 * test ("the line starts with a bracket") instead destroyed `[1] First item` and `[Note]: see below`,
 * measured: their brackets balance.
 */
function isCutDocument(text: string): boolean {
  const cut = text.trimEnd().length
  return locateJsonCandidates(text).some(region =>
    region.flags.includes('truncated-candidate')
    && region.end >= cut
    && (region.start === 0 || text.slice(0, region.start).endsWith('\n')), // opened at a line boundary
  )
}

/**
 * The text between the first line that opens a bracket and the last one that closes a bracket.
 * Everything outside is the wrapper a model puts around a document (`---`, `Sure:`, "Hope this
 * helps") — json-repair locates the document and reports the wrapper; this only decides whether to
 * ask it to.
 */
function stripChatterEdges(text: string): string {
  const lines = text.split(/\r?\n/);
  let start = 0;
  while (start < lines.length && !/^[{[]/.test(lines[start].trim())) start++;
  let end = lines.length - 1;
  while (end >= start && !/[}\]]$/.test(lines[end].trim())) end--;
  return lines.slice(start, end + 1).join('\n').trim();
}

/**
 * The pseudo-JSON channel: one text, one attempt. `undefined` means "this is not JSON, hand it to
 * the line parser"; a `value` of any other kind is the answer, including one the library got by
 * discarding wrapper text — which is reported through `onDiagnostic`, because a tolerance that
 * throws content away without saying so is not an implementation (the demand ruling D13 makes of
 * every tolerance switch).
 */
async function repairJson(
  text: string,
  schema: any,
  options: ResolvedNObjOptions
): Promise<{ value: any } | undefined> {
  try {
    const result = await jsonRepairResult(text, schema, jsonRepairOptionsOf(options, displayNameAliases(schema, options.keyNameForms)))
    const onDiagnostic = options.onDiagnostic
    // A member the text ran out behind is not a member the model named and left empty. `emptyValue`
    // answers the second question and must not answer the first: writing `null` / `""` / `[]` for a
    // member the cut created is finishing the model's sentence for it (ruling D28). The library
    // already settled it one way or the other, so the answer is undone here, before `byType` runs.
    const cut = cutCreatedMembers(result)
    if (cut.length) dropCutMembers(result.value, cut)
    if (onDiagnostic) reportRepairedText(text, result, cut, onDiagnostic)
    // `byType` is settled here and not by the library: it asks member by member what the declared type
    // implies, and the library names the members it was given nothing for instead of deciding their
    // shape (ruling D27). The other three modes travel to the library as its own switch.
    settleEmptyMembersByType(result.value, schema, membersToSettle(result, cut), options)
    return { value: result.value }
  } catch (err) {
    // A text that cannot be made into JSON is not a failure: the line parser reads it (ruling D6).
    return undefined
  }
}

/**
 * The members a cut created: the library marks `emptyMembers[].created === false` for a key the text
 * ran out behind (ruling D27 named that distinction for `byType`).
 *
 * Only read when the library also says the text was cut (`truncated-candidate`): a document that
 * closed after naming a member left it empty by the model's own hand, and D26/D27 settle that.
 */
function cutCreatedMembers(result: any): EmptyMember[] {
  if (!(result.flags ?? []).includes('truncated-candidate')) return []
  return (result.emptyMembers ?? []).filter((member: EmptyMember) => member.created === false)
}

/** The empty members `emptyValue` and `byType` may still settle: the cut's are not among them. */
function membersToSettle(result: any, cut: readonly EmptyMember[]): EmptyMember[] {
  if (!cut.length) return result.emptyMembers ?? []
  const removed = new Set(cut)
  return (result.emptyMembers ?? []).filter((member: EmptyMember) => !removed.has(member))
}

/**
 * What the repair gave up, told in the name the caller filters on. Wrapper prose is `json_text_dropped`
 * (ruling D13: a tolerance that discards content says so). A member dropped because the Schema's
 * `additionalProperties` forbids undeclared keys is the same contract violation the line parser reports,
 * so it is reported as `dropped_key { key, line }` too — which channel read the bytes may not decide
 * whether a consumer watching for dropped keys can see it. The library's `invalid-escape` flag is
 * forwarded under `invalid_escape` for the same reason (I-41).
 *
 * The library flags that it dropped an undeclared key and hands back the member's text, so the key and
 * the line it sits on are read back out of that text.
 *
 * A write that stopped mid-bracket is told under its own name, `output_truncated` (ruling D28): what
 * went missing there is the rest of the model's answer, not the wrapper around it.
 */
function reportRepairedText(
  text: string,
  result: any,
  cut: readonly EmptyMember[],
  onDiagnostic: NonNullable<ResolvedNObjOptions['onDiagnostic']>
): void {
  const flags: string[] = result.flags ?? []
  const truncated = flags.includes('truncated-candidate')
  const discarded: string[] = result.discarded ?? []
  // A fragment the cut took is not wrapper prose: it is content the output never finished, and the
  // caller's answer to it (ask again) is not the answer to a stray "Thanks!" (ruling D28). The library
  // names the event — `dangling-dropped` is a key or separator the output never finished — and lists
  // what it gave up in document order, so the fragment the cut took is the last one.
  const tail = truncated && flags.includes('dangling-dropped') && discarded.length ? discarded.length - 1 : -1
  const droppedKeys = flags.includes('undeclared-keys-dropped')
  const survived = new Set<string>()
  collectValueKeys(result.value, survived)
  for (let i = 0; i < discarded.length; i++) {
    if (i === tail) continue
    const dropped = discarded[i]
    const key = droppedKeys ? droppedMemberKey(dropped) : null
    if (key === null || survived.has(key)) {
      onDiagnostic({ code: 'json_text_dropped', text: dropped })
      continue
    }
    const at = text.indexOf(dropped)
    onDiagnostic({ code: 'dropped_key', key, line: at < 0 ? 1 : text.slice(0, at).split('\n').length })
  }
  // The library notices a backslash it could not read as an escape and names no position for it, so the
  // position is read back out of the text it was handed — the same way a dropped key's line is found.
  if (flags.includes('invalid-escape')) {
    text.split('\n').forEach((line, i) => {
      const escapes = invalidEscapesInLine(line)
      if (escapes.length) onDiagnostic({ code: 'invalid_escape', line: i + 1, escapes })
    })
  }
  if (truncated || cut.length) {
    onDiagnostic({
      code: 'output_truncated',
      line: text.slice(0, text.trimEnd().length).split('\n').length,
      keys: cut.map(member => String(member.key)),
      dropped: tail < 0 ? [] : [discarded[tail]],
    })
  }
}

/**
 * The key of a dropped JSON member. A member is `key: value` with a value: prose that ends in a colon
 * (`sure:`) has none, and prose with a sentence after it (`Note: see the docs`) has one that is not a
 * value. Those are texts the locator gave up, and they stay reported as what they are.
 */
function droppedMemberKey(dropped: string): string | null {
  const quoted = /^\s*"((?:[^"\\]|\\.)+)"\s*:\s*/.exec(dropped)
  const bare = quoted ? null : /^\s*([^"{},:\[\]\n]+?)\s*:\s*/.exec(dropped)
  const head = (quoted ?? bare) as RegExpExecArray | null
  if (!head) return null
  return isMemberValue(dropped.slice(head[0].length)) ? (quoted ? quoted[1] : (bare as RegExpExecArray)[1].trim()) : null
}

/** A value as it is written in a document: JSON's own, or one bare token (`France`, `42`, `2026-12-05`). */
function isMemberValue(rest: string): boolean {
  const value = /^("(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[[{])/.test(rest)
  return value || /^[\w$\u4e00-\u9fff.\-]+$/.test(rest.trim())
}

/** The key names the repaired value still carries, at any depth. */
function collectValueKeys(value: unknown, into: Set<string>, depth = 0): void {
  if (depth > 1000 || value === null || typeof value !== 'object') return
  for (const entry of Array.isArray(value) ? value : Object.entries(value)) {
    if (Array.isArray(value)) collectValueKeys(entry, into, depth + 1)
    else {
      const [key, child] = entry as [string, unknown]
      into.add(key)
      collectValueKeys(child, into, depth + 1)
    }
  }
}

/** The escapes strict JSON defines. Nothing else in a document is an escape (ISSUES I-41). */
const JSON_ESCAPE_MAP: Record<string, string> = {
  '"': '"',
  '\\': '\\',
  '/': '/',
  b: '\b',
  f: '\f',
  n: '\n',
  r: '\r',
  t: '\t',
}

/**
 * Decodes the escapes strict JSON defines inside a quoted value, and only those: `\\d`, `\\C`,
 * `\\$` and a lone trailing backslash stay exactly as written, because there the backslash is the
 * model's content (a regular expression, a Windows path, markdown), not syntax. `\\uXXXX` decodes
 * one code unit at a time, so a surrogate pair comes out as the character and an unpaired surrogate
 * stays where `JSON.parse` leaves it - the same reading `@isdk/json-repair` gives with
 * `escapes: 'json'`, which is what keeps the pseudo-JSON channel and this one in agreement.
 */
function decodeJsonEscapes(text: string): string {
  let out = ''
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (char !== '\\') {
      out += char
      continue
    }
    const next = text[i + 1]
    if (next === undefined) {
      out += char
      continue
    }
    const mapped = JSON_ESCAPE_MAP[next]
    if (mapped !== undefined) {
      out += mapped
      i++
      continue
    }
    if (next === 'u') {
      const hex = text.slice(i + 2, i + 6)
      if (/^[0-9a-fA-F]{4}$/.test(hex)) {
        out += String.fromCharCode(parseInt(hex, 16))
        i += 5
        continue
      }
    }
    out += char // not an escape JSON defines: the backslash is content
  }
  return out
}

/**
 * The backslash sequences in a value that strict JSON defines no escape for, in the order they appear
 * and folded to distinct ones: the same `\\d` twice is one thing the reader declined to decode, not two
 * events. The rule is read off the same table {@link decodeJsonEscapes} decodes from, so the record and
 * the behaviour cannot drift apart.
 */
function invalidEscapesOf(text: string): string[] {
  const found: string[] = []
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== '\\') continue
    const next = text[i + 1]
    if (next === undefined) {
      found.push('\\') // a trailing backslash hides nothing
      continue
    }
    if (JSON_ESCAPE_MAP[next] !== undefined) {
      i++
      continue
    }
    if (next === 'u' && /^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) {
      i += 5
      continue
    }
    found.push(`\\${next}`)
  }
  return [...new Set(found)]
}

/**
 * The same question asked of a whole written line, looking only inside its quoted spans: outside
 * quotes a backslash is never syntax (ruling D15), so a bare `C:\Users` is content and says nothing.
 */
function invalidEscapesInLine(line: string): string[] {
  const found: string[] = []
  for (const span of line.match(/"((?:[^"\\]|\\.)*)"/g) ?? []) found.push(...invalidEscapesOf(span.slice(1, -1)))
  return [...new Set(found)]
}

/** Quoted literal → regex source, so a separator string cannot be read as a pattern. */
function literalAsPattern(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Removes the backslash that hid a separator from {@link splitBySeparator} (ISSUES I-41).
 *
 * That backslash was syntax for the splitter, not content: `a\\;b` under `x-sep: ';'` is one value
 * `a;b`. Everything else the part wrote stays as it was, including `\\d`, `\\$` and `\\n` - the old
 * value-wide `replace(/\\(.)/g, '$1')` threw those away.
 */
function unescapeSeparators(text: string, separator: string | RegExp): string {
  const pattern = typeof separator === 'string' ? literalAsPattern(separator) : separator.source
  try {
    return text.replace(new RegExp(`\\\\(${pattern})`, 'g'), '$1')
  } catch {
    return text // a separator pattern this engine cannot compile hides nothing to unescape
  }
}

/**
 * Splits a string by a separator, while respecting quotes and nested brackets.
 * It also respects backslash escaping of the separator.
 *
 * @param text - The string to split.
 * @param separator - The separator (string or RegExp).
 * @returns An array of split parts.
 */
export function splitBySeparator(text: string, separator: string | RegExp): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes: string | null = null;
  let parenDepth = 0;
  let bracketDepth = 0;
  let braceDepth = 0;

  const isRegExp = separator instanceof RegExp;
  // Ensure the regex has the global flag to allow us to control lastIndex
  const sepRegex = isRegExp ? new RegExp(separator.source, separator.flags.includes('g') ? separator.flags : separator.flags + 'g') : null;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    // Handle quotes (ignoring escaped ones)
    if ((char === '"' || char === "'") && (i === 0 || text[i - 1] !== '\\')) {
      if (inQuotes === char) inQuotes = null;
      else if (!inQuotes) inQuotes = char;
    }

    if (!inQuotes) {
      if (char === '(') parenDepth++;
      else if (char === ')') parenDepth--;
      else if (char === '[') bracketDepth++;
      else if (char === ']') bracketDepth--;
      else if (char === '{') braceDepth++;
      else if (char === '}') braceDepth--;

      // Only split when outside all wrappers and not escaped
      if (parenDepth === 0 && bracketDepth === 0 && braceDepth === 0) {
        // Check if escaped (preceded by odd number of backslashes)
        let backslashCount = 0;
        let k = i - 1;
        while (k >= 0 && text[k] === '\\') {
          backslashCount++;
          k--;
        }
        const isEscaped = backslashCount % 2 !== 0;

        if (!isEscaped) {
          let matchLength = 0;
          if (typeof separator === 'string') {
            if (text.startsWith(separator, i)) {
              matchLength = separator.length;
            }
          } else if (sepRegex) {
            sepRegex.lastIndex = i;
            const match = sepRegex.exec(text);
            if (match && match.index === i) {
              matchLength = match[0].length;
            }
          }

          if (matchLength > 0) {
            result.push(current.trim());
            current = '';
            i += matchLength - 1; // Skip the separator
            continue;
          }
        }
      }
    }
    current += char;
  }

  result.push(current.trim());
  return result.filter(s => s.length > 0);
}
