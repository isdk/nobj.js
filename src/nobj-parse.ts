// SPDX-License-Identifier: Apache-2.0
import { jsonRepair } from '@isdk/json-repair'
import { extractCodeBlock, parseYaml } from '@isdk/ai-tool'
import { type NObjOptions, getSkipDirectives, isSkippedProperty, resolveOptions } from './options'
import { adjustNObjValue } from './nobj-value'

export { DEFAULT_SKIP_DIRECTIVES, type NObjOptions, type NObjParseOptions } from './options'

/**
 * Represents a single line of text with its metadata.
 */
export interface Line {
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
 */
export const CORE_TRUE_WORDS: readonly string[] = ['true']
export const CORE_FALSE_WORDS: readonly string[] = ['false']
export const FULL_EXTRA_TRUE_WORDS: readonly string[] =
  ['yes', 'y', 'on', 'ok', '是', '对', '有', '真', '开', '开启', '启用']
export const FULL_EXTRA_FALSE_WORDS: readonly string[] =
  ['no', 'n', 'off', '否', '不', '错', '无', '假', '关', '关闭', '禁用']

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

  // text = text.trim() // REMOVED: trim() destroys relative indentation of the first line
  if (text.includes('```')) {
    const trimmedText = text.trim();
    let result: any = extractCodeBlock(trimmedText, ['json', 'yaml'])
    const lang = result?.lang
    if (lang === 'json') {
      try {
        result = await jsonRepair(result, schema, options as any)
        return result
      } catch (err) {
        // console.log('nobj json try parse error:', err)
      }
    } else if (lang === 'yaml') {
      try {
        result = parseYaml(result + '')
        return result
      } catch (err) {
        // console.log('nobj yaml try parse error:', err)
      }
    }
  } else if (isJsonObjectStr(text.trim())) {
    try {
      const result = await jsonRepair(text.trim(), schema, options as any)
      return result
    } catch (e) {
      // ignore
    }
  }

  // 1. Preprocessing: Split into Line objects with metadata
  const lines = preprocess(text);

  // 2. Recursive Parsing
  const result = parseNode(lines, schema, options);

  // 3. Shared value layer — the same code path the renderer uses (emptyValue, skipDirectives)
  return adjustNObjValue(result, schema, options);
}

/**
 * Preprocesses raw text into an array of Line objects.
 * Filters out empty lines and identifies list markers and indentation.
 *
 * @param text - Raw input text.
 * @returns Array of Line metadata objects.
 */
export function preprocess(text: string): Line[] {
  const rawLines = text.split(/\r?\n/);
  const result: Line[] = [];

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
      isListItem
    });
  }
  return result;
}

/**
 * Core recursive parsing function that dispatches based on schema type.
 *
 * @param lines - Block of lines to parse.
 * @param schema - Schema for this block.
 * @param options - Parser options.
 */
function parseNode(lines: Line[], schema: any, options: NObjOptions): any {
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
    return null;
  } else if (type === 'string' || type === 'number' || type === 'integer' || type === 'boolean') {
    if (isDirectiveLine(joinLines(lines), options)) return undefined;
    return parsePrimitive(lines, schema, options);
  } else {
    // No explicit type. Unconstrained inference is a `full` behaviour (D5): on `core-0.1` the
    // block keeps its source text and the contract layer reports the type violation.
    // Inference is all-or-nothing and ordered: an object if every line carries a key,
    // else an array if every line carries a list marker, else a string.
    if (!resolveOptions(options).isCore &&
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
function parseObject(lines: Line[], schema: any, options: NObjOptions): any {
  const result: any = {};
  const properties = schema.properties || {};
  const propKeys = Object.keys(properties).filter(key => !isSkippedProperty(properties[key], options));
  const patternProperties = schema.patternProperties || {};
  const additionalProperties = schema.additionalProperties;
  const isStrict = (options as any)._strictInference;

  const displayNames: string[] = [];
  const displayNameToKey: Record<string, string> = {};
  const skippedNames: string[] = [];

  for (const key of Object.keys(properties)) {
    const propSchema = properties[key];
    const displayName = propSchema.name || key;
    displayNames.push(displayName);
    displayNameToKey[displayName] = key;
    if (isSkippedProperty(propSchema, options)) {
      skippedNames.push(key);
      if (propSchema.name) skippedNames.push(propSchema.name);
    }
  }

  // 1. Locate all property keys in the text
  const keyLocations: { key: string, displayName: string, lineIndex: number, matchedStr: string, propSchema: any }[] = [];
  let baseIndent: number | null = null;
  let maxKnownLineIdx = -1;

  // Phase 1: Scan for known properties
  lines.forEach((line, idx) => {
    for (const displayName of displayNames) {
      if (isKeyMatch(line.content, displayName)) {
        if (baseIndent === null) baseIndent = line.indent;
        // For known properties, we are more lenient but still prefer baseIndent
        if (baseIndent === null || line.indent === baseIndent) {
          const key = displayNameToKey[displayName];
          const propSchema = isSkippedProperty(properties[key], options) ? null : properties[key];
          keyLocations.push({ key, displayName, lineIndex: idx, matchedStr: line.content, propSchema });
          maxKnownLineIdx = idx;
        }
        break;
      }
    }
  });

  // Phase 2: Scan for dynamic properties (patternProperties & additionalProperties)
  const genericRegex = getGenericKeyRegex();
  const matchedIndices = new Set(keyLocations.map(loc => loc.lineIndex));

  for (let i = 0; i < lines.length; i++) {
    if (matchedIndices.has(i)) continue;

    const line = lines[i];
    const match = genericRegex.exec(line.content);
    if (match) {
      const dynamicKey = match[3];
      const skipDirectives = getSkipDirectives(options);
      let isDirective = skipDirectives.includes(dynamicKey) || skippedNames.includes(dynamicKey);
      let matchedSchema: any = undefined;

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
            const onDiagnostic = resolveOptions(options).onDiagnostic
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

      // Directives can appear anywhere; normal dynamic properties must appear after known ones
      if (line.indent === baseIndent && (isDirective || i > maxKnownLineIdx) && !displayNames.includes(dynamicKey) && !propKeys.includes(dynamicKey)) {
        keyLocations.push({ key: dynamicKey, displayName: dynamicKey, lineIndex: i, matchedStr: line.content, propSchema: matchedSchema });
      }
    }
  }

  // Ensure key locations are in order after interleaved Phase 2 matches
  keyLocations.sort((a, b) => a.lineIndex - b.lineIndex);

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

    const keyLines: Line[] = [];

    // Process the line where the key was found: remove the key prefix
    const regex = getObjectKeyRegex(current.displayName, true);
    const content = removeMarkdown(lines[startLineIdx].content);
    const match = regex.exec(content);
    if (match) {
      const consumed = match[0].length;
      const firstLineContent = content.slice(consumed).trim();
      if (firstLineContent) {
        keyLines.push({
          ...lines[startLineIdx],
          content: firstLineContent,
          indent: lines[startLineIdx].indent + consumed,
          isListItem: isListItem(firstLineContent)
        });
      }
    }

    // Collect subsequent lines until the next key or horizontal rule
    for (let j = startLineIdx + 1; j < endLineIdx; j++) {
      if (isHorizontalRule(lines[j].content)) {
        break;
      }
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
function parseArray(lines: Line[], schema: any, options: NObjOptions): any {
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
    for (const part of parts) {
      // Split each item into virtual lines.
      // If the item is expected to be an object, we also split by common property separators (comma).
      const internalSep = isObjectSchema(itemSchema) ? /[,，、\n]/ : /\r?\n/;
      const segments = splitBySeparator(part, internalSep);
      const partLines = segments.map((content, idx) => ({
        content: content.trim(),
        rawContent: content,
        indent: 0,
        index: idx,
        isListItem: false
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
    if (!content || isHorizontalRule(content) || content === '[' || content === ']') continue;
    isMarked = lines[i].isListItem;
    firstLineIdx = i;
    break;
  }

  if (isMarked) {
    const items: Line[][] = [];
    let currentItemLines: Line[] = [];
    let baseIndent: number | null = null;
    // how many items came from an actual marker line (as opposed to continuation text)
    let markedItems = 0;

    for (let i = firstLineIdx; i < lines.length; i++) {
      const line = lines[i];

      if (isHorizontalRule(line.content)) {
        if (currentItemLines.length > 0) items.push(currentItemLines);
        currentItemLines = [];
        continue;
      }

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
  // guesses element boundaries (see conformance/OPEN-QUESTIONS.md, D1)
  if (!resolveOptions(options).isCore && itemSchema && (itemSchema.type === 'string' || itemSchema.type === 'number' || itemSchema.type === 'integer')) {
    let text = joinLines(lines);
    if (text[0] === '[' && text[text.length - 1] === ']') {
      text = text.slice(1, -1);
    }
    const parts = splitBySeparator(text, /[,，、]/);
    for (const part of parts) {
      const partLines = [{ content: part, rawContent: part, indent: 0, index: 0, isListItem: false }];
      const val = parseNode(partLines, itemSchema, options);
      if (val !== undefined) result.push(val);
    }
    return result;
  }

  // core-0.1: with no explicit list marker there is no element boundary to read,
  // and guessing one is not core semantics — return the block as a single value and
  // let the contract layer report the type mismatch (conformance/OPEN-QUESTIONS.md, D1)
  if (resolveOptions(options).isCore)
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
function parseImplicitList(lines: Line[], itemSchema: any, options: NObjOptions): any[] {
  const result: any[] = [];
  let currentItemLines: Line[] = [];
  const properties = itemSchema.properties || {};
  const keys = Object.keys(properties).filter(key => !isSkippedProperty(properties[key], options));
  const seenKeys = new Set<string>();

  for (const line of lines) {
    let matchedKey: string | null = null;
    for (const key of keys) {
      const displayName = properties[key].name || key;
      if (isKeyMatch(line.content, displayName)) {
        matchedKey = key;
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

/**
 * Parses primitive values (string, number, boolean) from lines.
 * Cleans markdown noise, handles basic type conversion, and unescapes characters.
 */
function parsePrimitive(lines: Line[], schema: any, options: NObjOptions): any {
  if (Array.isArray(schema.type) && schema.type.length) {
    // 构造anyOf类型数组 to parseOneOf
    return parseOneOf(lines, schema.type.map((type: any) => ({ ...schema, type })), options);
  }

  let text = joinLines(lines);

  // Clean markdown noise (bold, italics, etc.)
  text = removeMarkdown(text);

  text = text.trim();

  // Strip leading/trailing JSON structure markers if they appear to be noise
  const leadNoise = /^[\s,\[{]+/;
  const trailNoise = /[\s,\]}]+$/;
  text = text.replace(leadNoise, '').replace(trailNoise, '').trim();

  // Basic cleaning: remove surrounding quotes
  if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
    text = text.slice(1, -1);
  }

  // Re-strip in case markers were inside quotes or vice-versa
  text = text.replace(leadNoise, '').replace(trailNoise, '').trim();

  if (schema.type === 'null') {
    return null;
  }

  const lower = text.toLowerCase();
  if (schema.type === 'integer') {
    const num = parseInt(text, 10);
    return isNaN(num) ? text : num;
  }

  if (schema.type === 'number') {
    const num = parseFloat(text);
    return isNaN(num) ? text : num;
  }

  if (schema.type === 'boolean') {
    if (isTrueWord(lower, resolveOptions(options).isCore)) return true;
    if (isFalseWord(lower, resolveOptions(options).isCore)) return false;
    return text;
  }

  // Automatic type inference when type is not specified — `full` only (D5).
  if (!schema.type && !resolveOptions(options).isCore) {
    if (lower === 'null' || lower === 'none' || lower === 'nil') return null;
    if (isTrueWord(lower, false)) return true;
    if (isFalseWord(lower, false)) return false;

    // Only infer number if it's a valid number and not an empty string
    const num = Number(text);
    if (text.trim() !== '' && !isNaN(num)) return num;
  }

  // Final step: unescape backslash-escaped characters
  if (typeof text === 'string') {
    text = text.replace(/\\(.)/g, '$1');
  }

  return text;
}

/** Joins content of lines with newlines and trims. */
function joinLines(lines: Line[]): string {
  return lines.map(l => l.content).join('\n').trim();
}

/**
 * Checks if a block of text starts with a skip directive.
 */
function isDirectiveLine(text: string, options: NObjOptions): boolean {
  const match = getGenericKeyRegex().exec(text);
  if (!match) return false;
  const dynamicKey = match[3];
  const skipDirectives = getSkipDirectives(options);
  return skipDirectives.includes(dynamicKey);
}

// --- Helpers ---

const space = '[ \t]';

/**
 * Generates a regex to match a property key in the text.
 * Handles various prefixes (markdown headers, list markers) and colon variations.
 *
 * @param key - The property key to match.
 * @param forRemoval - If true, the regex will include trailing spaces for easier replacement.
 */
export function getObjectKeyRegex(key: string, forRemoval: boolean = false): RegExp {
  const escapedKey = key.replace(/[.*+?^${}()|[\\]/g, '\\$&');
  const prefix = `^${space}*(?:#+${space}+|[\-*]${space}+|\d+[.]${space}+)?`;

  // Matches the key with optional bolding asterisks or quotes
  const keyPart = `([*]*)(['"]?)${escapedKey}\\2`;

  // Matches optional parenthetical annotation after the key
  // Supports paired: () （） [] 【】
  const annotationPart = `(?:${space}*(?:\\([^)]*\\)|（[^）]*）|\\[[^\\]]*\\]|【[^】]*】))?`;

  // Matches the colon, allowing it to be inside or outside the bolding
  const endPart = `(?:\\1${space}*[:：]|${space}*[:：]${space}*\\1|[:：])`;

  const suffix = forRemoval ? `${space}*` : '';

  return new RegExp(prefix + keyPart + annotationPart + endPart + suffix, 'i');
}

/**
 * Generates a generic regex to match any potential property key.
 * Used for additionalProperties and patternProperties.
 *
 * @param forRemoval - If true, the regex will include trailing spaces.
 * @param maxKeyLength - Maximum allowed length for the key name.
 */
export function getGenericKeyRegex(forRemoval: boolean = false, maxKeyLength: number = 64): RegExp {
  const prefix = `^${space}*(?:#+${space}+|[\\-*]${space}+|\\d+[.]${space}+)?`;
  // Use non-greedy match for the key name to allow endPart to capture trailing markers (\1)
  const keyPart = `([*]*)(['"]?)([^\\s:：\\n]{1,${maxKeyLength}}?)\\2`;
  const annotationPart = `(?:${space}*(?:\\([^)]*\\)|（[^）]*）|\\[[^\\]]*\\]|【[^】]*】))?`;
  const endPart = `(?:\\1${space}*[:：]|${space}*[:：]${space}*\\1|[:：])`;
  const suffix = forRemoval ? `${space}*` : '';

  return new RegExp(prefix + keyPart + annotationPart + endPart + suffix, 'i');
}

/** Returns true if the line content matches the given key. */
export function isKeyMatch(lineContent: string, key: string): boolean {
  const regex = getObjectKeyRegex(key);
  return regex.test(lineContent);
}

/** Removes the key prefix from the line content. */
export function removeKey(lineContent: string, key: string): string {
  const regex = getObjectKeyRegex(key, true);
  return lineContent.replace(regex, '').trim();
}

/**
 * Removes markdown formatting like bold/italic markers in a conservative way.
 * It protects lines starting with @ and only removes markers that wrap the entire
 * line or serve as a labeled prefix (e.g., **Note**:).
 * It preserves leading indentation for each line.
 */
export function removeMarkdown(text: string): string {
  if (!text) return text;

  // 1. Split into lines to process each individually
  const lines = text.split(/\r?\n/);

  // 2. Process each line
  let isInCodeBlock = false;
  let lang: string | undefined;
  const processed = lines.map(line => {
    const trimmed = line.trim();

    // Skip standalone markdown code block markers
    if (trimmed.startsWith('```')) {
      isInCodeBlock = !isInCodeBlock;
      if (isInCodeBlock) {
        lang = trimmed.slice(3);

        // 当代码块是文本或json时，就可以移除代码块标识
        if (!lang || lang === 'json') { line = null as any }
      } else {
        if (!lang || lang === 'json') { line = null as any }
        lang = undefined;
      }
    }
    // 只跳过代码块，不包括json和文本块
    if ((isInCodeBlock && lang && lang !== 'json') || !line) { return line }

    // Protect @ commands: if line starts with @ (ignoring indent), keep original line
    if (trimmed.startsWith('@')) {
      return line;
    }

    // Conservative Markdown removal for this line:
    // Matches: [indent][marker][content][marker][optional spaces][optional colon][optional spaces][rest]
    // /^(\s*)([*_]{1,3})(.*?)\2?\s*([:：])(\s*)(.*?)(?:\2\s*)?$/
    return line.replace(/^(\s*)([*_]{1,3})(.*?)\2\s*([:：])?(\s*)(.*)$/, (match, indent, marker, content, colon, postColonSpace, rest) => {
      // Unwrap if there's a colon (prefix style) or if nothing substantial remains (entirely wrapped)
      if (colon || !rest.trim()) {
        match = `${indent}${content}${colon || ''}${postColonSpace}${rest}`;
      }
      return match;
    });
  }).filter(l => l !== null) as string[];

  // 3. Remove only leading and trailing empty lines to keep indentation of content lines
  let start = 0;
  while (start < processed.length && !processed[start].trim()) start++;
  let end = processed.length - 1;
  while (end >= start && !processed[end].trim()) end--;

  return processed.slice(start, end + 1).join('\n');
}

/**
 * Speculative parsing for oneOf/anyOf schemas.
 * Chooses the first schema that seems to match the structure of the lines.
 * It checks for:
 * - Null/None/Nil values.
 * - Object properties.
 * - Array list markers.
 * - Primitive type compatibility (integer, number, boolean).
 */
function parseOneOf(lines: Line[], candidates: any[], options: NObjOptions): any {
  const text = removeMarkdown(joinLines(lines)).toLowerCase();
  if (text === 'null' || text === 'none' || text === 'nil') {
    const nullSchema = candidates.find(s => s.type === 'null' && !isSkippedProperty(s, options));
    if (nullSchema) return null;
  }

  for (const schema of candidates) {
    if (isSkippedProperty(schema, options)) continue;

    if (schema.type === 'object' && schema.properties) {
      const keys = Object.keys(schema.properties).filter(k => !isSkippedProperty(schema.properties[k], options));
      const hasKey = lines.some(l => keys.some(k => {
        const displayName = schema.properties[k].name || k;
        return isKeyMatch(l.content, displayName);
      }));
      if (hasKey) return parseNode(lines, schema, options);
    }
    if (schema.type === 'array') {
      const hasMarker = lines.some(l => l.isListItem);
      if (hasMarker) return parseNode(lines, schema, options);
    }
    if (schema.type === 'integer' || schema.type === 'number' || schema.type === 'boolean') {
      const val = parsePrimitive(lines, schema, options);
      if (typeof val === 'boolean' && schema.type === 'boolean') return val;
      if (typeof val === 'number') {
        if (schema.type === 'number') return val;
        if (schema.type === 'integer' && Number.isInteger(val)) return val;
      }
    }
  }

  const textContent = joinLines(lines);
  if (isDirectiveLine(textContent, options)) return undefined;

  // Fallback to string or the first candidate
  const stringSchema = candidates.find(s => s.type === 'string' && !isSkippedProperty(s, options));
  if (stringSchema) return parseNode(lines, stringSchema, options);

  const firstValid = candidates.find(s => !isSkippedProperty(s, options));
  if (firstValid) return parseNode(lines, firstValid, options);

  return undefined;
}

/** Returns true if the line content is a markdown horizontal rule. */
function isHorizontalRule(lineContent: string): boolean {
  return /^([-*_]\s*){3,}$/.test(lineContent);
}

function isJsonObjectStr(str: string) {
  const firstChar = str[0]
  const lastChar = str[str.length - 1]
  return (firstChar === '{' && lastChar === '}') || (firstChar === '[' && lastChar === ']')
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
