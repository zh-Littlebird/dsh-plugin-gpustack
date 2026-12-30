/**
 * Safe field projection for the generic request tool, plus a deliberately
 * small "salvage" parser for truncated JSON.
 *
 * If a 200 response is larger than maxBytes we must not report the HTTP call
 * as failed. We keep the status as success, mark truncated=true, and recover
 * only top-level scalar fields that are complete in the bytes we did read.
 * Nested objects are never guessed at.
 */

const SUMMARY_KEYS = [
  'id',
  'name',
  'state',
  'state_message',
  'message',
  'status',
  'progress',
  'replicas',
  'ready_replicas',
  'updated_at',
  'created_at',
  'model_id',
  'model_name',
  'task_id',
]

/** Default key set for a large write response. */
export const WRITE_SUMMARY_FIELDS = ['id', 'name', 'state', 'state_message', 'updated_at', 'created_at', 'error']

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function clone(value) {
  if (Array.isArray(value)) return value.map(clone)
  if (isPlainObject(value)) return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, clone(entry)]))
  return value
}

/** Accept either a comma-separated string or an array of dotted paths. */
export function normalizePathList(value) {
  if (value === undefined || value === null) return []
  if (Array.isArray(value)) return value.map((entry) => String(entry).trim()).filter(Boolean)
  if (typeof value === 'string') {
    const text = value.trim()
    // Models frequently serialize an array argument as a JSON string because
    // the field is typed as `any`. Accept that shape instead of silently
    // treating `["id","name"]` as one path.
    if (text.startsWith('[')) {
      try {
        const parsed = JSON.parse(text)
        if (Array.isArray(parsed)) return parsed.map((entry) => String(entry).trim()).filter(Boolean)
      } catch {
        // Fall through to the comma-separated form.
      }
    }
    return text.split(',').map((entry) => entry.trim()).filter(Boolean)
  }
  return []
}

function parsePath(path) {
  const tokens = []
  for (const segment of String(path).split('.')) {
    if (segment.length === 0) continue
    const each = segment.endsWith('[]')
    const key = each ? segment.slice(0, -2) : segment
    if (key.length === 0) continue
    tokens.push({ key, each })
  }
  return tokens
}

const ABSENT = Symbol('absent')

function mergePicked(left, right) {
  if (left === undefined) return right
  if (right === undefined) return left
  if (Array.isArray(left) && Array.isArray(right)) {
    const length = Math.max(left.length, right.length)
    const output = []
    for (let i = 0; i < length; i += 1) output[i] = mergePicked(left[i], right[i])
    return output
  }
  if (isPlainObject(left) && isPlainObject(right)) {
    const output = { ...left }
    for (const [key, value] of Object.entries(right)) output[key] = mergePicked(left[key], value)
    return output
  }
  return right
}

function pickPath(source, tokens) {
  if (tokens.length === 0) return clone(source)
  const [token, ...rest] = tokens
  if (Array.isArray(source)) {
    // `roles[].env` may also be written as `roles.env` by callers; applying
    // the same token to each array element supports both.
    const mapped = source.map((entry) => pickPath(entry, tokens)).filter((entry) => entry !== ABSENT)
    return mapped.length === 0 ? ABSENT : mapped
  }
  if (!isPlainObject(source) || !Object.hasOwn(source, token.key)) return ABSENT
  if (token.each) {
    if (!Array.isArray(source[token.key])) return ABSENT
    const mapped = source[token.key].map((entry) => pickPath(entry, rest)).filter((entry) => entry !== ABSENT)
    if (mapped.length === 0) return ABSENT
    return { [token.key]: mapped }
  }
  if (rest.length === 0) return { [token.key]: clone(source[token.key]) }
  const child = pickPath(source[token.key], rest)
  if (child === ABSENT) return ABSENT
  return { [token.key]: child }
}

function omitPath(value, tokens) {
  if (tokens.length === 0 || value === null || typeof value !== 'object') return
  if (Array.isArray(value)) {
    for (const entry of value) omitPath(entry, tokens)
    return
  }
  const [token, ...rest] = tokens
  if (!Object.hasOwn(value, token.key)) return
  if (token.each) {
    const list = value[token.key]
    if (Array.isArray(list)) {
      if (rest.length === 0) delete value[token.key]
      else for (const entry of list) omitPath(entry, rest)
    }
    return
  }
  if (rest.length === 0) {
    delete value[token.key]
    return
  }
  omitPath(value[token.key], rest)
}

function defaultSummary(value) {
  if (!isPlainObject(value)) return value
  const output = {}
  for (const key of SUMMARY_KEYS) {
    if (Object.hasOwn(value, key)) output[key] = clone(value[key])
  }
  // A paginated list is already represented by its items; do not echo every
  // item in summary mode unless the caller asks for explicit fields.
  if (Array.isArray(value.items)) output.itemsCount = value.items.length
  if (isPlainObject(value.pagination)) output.pagination = clone(value.pagination)
  if (Object.keys(output).length === 0) {
    for (const [key, entry] of Object.entries(value)) {
      if (entry === null || typeof entry !== 'object') output[key] = entry
    }
  }
  return output
}

/**
 * Apply fields/omit/summaryOnly projection to a parsed JSON value.
 * Returns a fresh value; the original response object is not mutated.
 */
export function projectResponse(value, options = {}) {
  const fields = normalizePathList(options.fields)
  const omit = normalizePathList(options.omit)
  let output
  let projection = null
  if (fields.length > 0) {
    let merged
    for (const path of fields) {
      const pieces = parsePath(path)
      if (pieces.length === 0) continue
      const picked = pickPath(value, pieces)
      if (picked !== ABSENT) merged = mergePicked(merged, picked)
    }
    output = merged === undefined ? null : merged
    projection = fields
  } else if (options.summaryOnly === true) {
    output = defaultSummary(value)
    projection = 'summary'
  } else {
    output = clone(value)
  }
  for (const path of omit) {
    const pieces = parsePath(path)
    if (pieces.length > 0) omitPath(output, pieces)
  }
  return { value: output, fields: projection, omitted: omit }
}

function skipWhitespace(text, index) {
  let i = index
  while (i < text.length && /\s/.test(text[i])) i += 1
  return i
}

/** Read one complete JSON string starting at `index`; null means incomplete. */
function readJsonString(text, index) {
  if (text[index] !== '"') return null
  let escaped = false
  for (let i = index + 1; i < text.length; i += 1) {
    const char = text[i]
    if (escaped) {
      escaped = false
      continue
    }
    if (char === '\\') {
      escaped = true
      continue
    }
    if (char === '"') {
      const raw = text.slice(index, i + 1)
      try {
        return { value: JSON.parse(raw), end: i + 1 }
      } catch {
        return null
      }
    }
  }
  return null
}

function skipComposite(text, index) {
  let depth = 0
  let inString = false
  let escaped = false
  for (let i = index; i < text.length; i += 1) {
    const char = text[i]
    if (inString) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') {
      inString = true
      continue
    }
    if (char === '{' || char === '[') depth += 1
    else if (char === '}' || char === ']') {
      depth -= 1
      if (depth === 0) return i + 1
      if (depth < 0) return -1
    }
  }
  return -1
}

const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/

/**
 * Recover complete top-level scalar fields from a truncated JSON object.
 * `wanted` is an optional iterable of keys. Returns null when the prefix is
 * not an object at all or no requested field is complete.
 */
export function salvageTopLevelFields(text, wanted = null) {
  if (typeof text !== 'string') return null
  const wantedSet = wanted === null || wanted === undefined ? null : new Set(wanted)
  let i = skipWhitespace(text, 0)
  if (text[i] !== '{') return null
  i += 1
  const result = {}
  let found = false
  while (i < text.length) {
    i = skipWhitespace(text, i)
    if (text[i] === '}' || i >= text.length) break
    if (text[i] === ',') {
      i += 1
      continue
    }
    if (text[i] !== '"') break
    const keyRead = readJsonString(text, i)
    if (keyRead === null) break
    i = skipWhitespace(text, keyRead.end)
    if (text[i] !== ':') break
    i = skipWhitespace(text, i + 1)
    if (i >= text.length) break
    const key = keyRead.value
    const char = text[i]
    let value
    let next
    if (char === '{' || char === '[') {
      next = skipComposite(text, i)
      if (next < 0) break
      // Nested structures are deliberately not guessed at from prefixes.
    } else if (char === '"') {
      const valueRead = readJsonString(text, i)
      if (valueRead === null) break
      value = valueRead.value
      next = valueRead.end
    } else if (text.startsWith('true', i)) {
      value = true
      next = i + 4
    } else if (text.startsWith('false', i)) {
      value = false
      next = i + 5
    } else if (text.startsWith('null', i)) {
      value = null
      next = i + 4
    } else {
      const match = NUMBER.exec(text.slice(i))
      if (match === null) break
      value = Number(match[0])
      next = i + match[0].length
    }
    if (next !== undefined) {
      if (wantedSet === null || wantedSet.has(key)) {
        if (value !== undefined) {
          result[key] = value
          found = true
        }
      }
      i = next
    } else {
      break
    }
  }
  return found ? result : null
}
