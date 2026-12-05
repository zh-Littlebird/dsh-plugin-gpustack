/**
 * Backend-parameter normalization.
 *
 * GPUStack accepts three shapes for `backend_parameters`:
 *
 *   - `--key=value`
 *   - `--key value` inside one entry (shell-like, so values may carry spaces)
 *   - the key and its value as two separate entries
 *
 * All three end up as the same launch command, but the two-entry shape is
 * unreadable in the deployment form and in revision diffs: every flag sits on
 * its own line with its value on the next one. This module folds token-split
 * entries back into one entry per parameter (`--key value`) and leaves any
 * entry that already carries a complete parameter untouched — quoted values
 * included, so a caller that needs shell quoting keeps exactly what it wrote.
 *
 * Folding never changes the arguments: an entry only gains a space where the
 * caller had an array boundary, which GPUStack turns back into the same split.
 */

import { GpuStackError } from './errors.js'

/** True for `--flag` / `-f`; a negative number such as `-1` is a value. */
export function isBackendParameterFlag(value) {
  return /^--?[A-Za-z]/.test(value)
}

function clip(value, max = 60) {
  return value.length <= max ? value : `${value.slice(0, max)}…`
}

/**
 * Fold token-split entries into one entry per parameter.
 *
 * `["--quantization","ascend","--max-model-len","32768"]` becomes
 * `["--quantization ascend","--max-model-len 32768"]`; an entry that already
 * looks like a complete parameter (or starts a parameter with `-`) is kept
 * verbatim, so the function is idempotent.
 *
 * @param {unknown} list
 * @returns {string[]}
 */
export function normalizeBackendParameters(list) {
  if (!Array.isArray(list)) {
    throw new GpuStackError('INVALID_ARGS', 'backendParameters 必须是字符串数组', {
      hint: '每个元素写一条完整参数，如 ["--quantization ascend","--max-model-len 32768"]。',
    })
  }

  /** @type {string[]} */
  const parameters = []
  for (const raw of list) {
    if (typeof raw !== 'string') {
      throw new GpuStackError('INVALID_ARGS', 'backendParameters 的每一项都必须是字符串', {
        hint: '每个元素写一条完整参数，如 "--quantization ascend"；逐 token 写法会自动合并。',
      })
    }
    const value = raw.trim()
    if (value.length === 0) continue

    if (isBackendParameterFlag(value)) {
      parameters.push(value)
      continue
    }
    if (parameters.length === 0) {
      throw new GpuStackError('INVALID_ARGS', `backendParameters 第一项「${clip(value)}」不是 -- 开头的参数名`, {
        hint: '先写参数名再写值：["--quantization","ascend"] 或 ["--quantization ascend"]。',
      })
    }
    parameters[parameters.length - 1] = `${parameters[parameters.length - 1]} ${value}`
  }
  return parameters
}

/** How many usable entries the caller supplied (trimmed, empties dropped). */
export function countBackendParameterEntries(list) {
  if (!Array.isArray(list)) return 0
  return list.filter((entry) => typeof entry === 'string' && entry.trim().length > 0).length
}

/** Entries that carry a newline; no single command-line argument can hold one. */
export function backendParametersWithNewline(list) {
  if (!Array.isArray(list)) return []
  return list
    .filter((entry) => typeof entry === 'string' && /[\r\n]/.test(entry))
    .map((entry) => clip(entry.replace(/[\r\n]+/g, '⏎'), 40))
}

/**
 * One-line note for a tool result: what was folded, and what cannot work.
 * @param {unknown} input the caller's array
 * @param {string[] | null} output the array actually submitted
 * @returns {string | null}
 */
export function describeBackendParameters(input, output) {
  if (output === null || !Array.isArray(output) || output.length === 0) return null
  const notes = []

  const submitted = countBackendParameterEntries(input)
  if (submitted > 0 && submitted !== output.length) {
    notes.push(`backendParameters 已把 ${submitted} 项合并为 ${output.length} 条完整参数（flag 与值同一项）。`)
  }

  const multiline = backendParametersWithNewline(output)
  if (multiline.length > 0) {
    notes.push(`参数里有换行（${multiline[0]}）：GPUStack 会按空格拆成多个 argv，建议改用 --key=value 或指向文件的写法。`)
  }

  return notes.length > 0 ? notes.join(' ') : null
}
