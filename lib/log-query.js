/**
 * Client-side log querying and small error summaries for the logs tools.
 *
 * GPUStack's log endpoint can only tail/offset; it cannot grep. Fetching a
 * sizable tail and filtering here avoids showing the model thousands of lines
 * before the one ValueError that explains a startup failure.
 */

import { GpuStackError } from './errors.js'

const ERROR_LEVEL = /\b(?:ERROR|ERR|FATAL|CRITICAL)\b/i
const WARN_LEVEL = /\b(?:WARN|WARNING)\b/i

const ERROR_SIGNATURES = [
  {
    code: 'kv_cache_memory',
    label: 'KV cache 显存不足',
    pattern: /(?:no|not enough|insufficient)\s+(?:available\s+)?KV cache memory|not enough (?:free )?memory.*KV cache|KV cache.*(?:insufficient|not enough)|Available KV cache memory.*(?:negative|shortfall|insufficient)/i,
    hint: '可用 KV cache 显存不足：减少 max-model-len / max-num-seqs，降低并发，或确认本卡空闲显存与 --gpu-memory-utilization。',
  },
  {
    code: 'shared_memory',
    label: '共享 KV 内存块不足',
    pattern: /No available shared memory block|shared memory block.*(?:exhausted|not available)/i,
    hint: '共享内存 / KV cache 预算耗尽：降低并发或请求长度，检查 prefix cache 与 KV 卸载容量。',
  },
  {
    code: 'oom',
    label: '显存 / 内存 OOM',
    pattern: /CUDA out of memory|NPU out of memory|OutOfMemoryError|\bOOM\b|out of memory/i,
    hint: '显存或内存不足：降低 max-model-len、并发或每副本显存利用率，并确认没有残留进程占卡。',
  },
  {
    code: 'python_exception',
    label: 'Python 异常',
    pattern: /Traceback \(most recent call last\)|^[\w.$]+(?:Error|Exception):\s/,
    benign: /^[\w.$]*ModuleNotFoundError:\s*No module named ['"]torchcodec['"]/i,
    hint: 'Python 异常：读取异常行及之后的调用栈，优先修复最早出现的根因异常。',
  },
  {
    code: 'engine_dead',
    label: '推理引擎退出',
    pattern: /EngineDeadError|EngineCore.*(?:died|dead|exited)|engine process.*(?:died|exited)|engine.*(?:crashed|is dead)/i,
    hint: '引擎进程已退出：先看异常/OOM 根因，再看 worker 与容器状态；不要反复 restart。',
  },
  {
    code: 'connection_refused',
    label: '连接被拒绝',
    pattern: /Connection refused|ECONNREFUSED/i,
    hint: '连接被拒绝：引擎/代理可能尚未监听或已退出，核对端口、进程和就绪状态。',
  },
  {
    code: 'config_changed',
    label: '配置代际不一致',
    pattern: /Configuration changed|configuration.*changed.*(?:restart|rebuild)|stale.*(?:spec|generation)/i,
    hint: '规格已变化但旧实例仍在运行：用 gpustack_model_plan 的 apply/rollback 做整组重建并等待新实例。',
  },
]

const TIME_PATTERN = /(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(?:[.,](\d{1,6}))?(Z|[+-]\d{2}:?\d{2})?/
const EXCEPTION_LINE = /(?:^|\s)(?:[\w.$]+(?:Error|Exception)|ERROR|FATAL|CRITICAL)\s*[:\-]/

function parseDate(value, field) {
  if (value === undefined || value === null) return null
  const ms = Date.parse(String(value))
  if (Number.isNaN(ms)) {
    throw new GpuStackError('INVALID_ARGS', `${field} 不是可解析的时间`, {
      hint: '用 ISO 时间，如 2026-12-15T09:00:00Z，或 2026-12-15 09:00:00（本地时区）。',
    })
  }
  return ms
}

function lineTimestamp(line) {
  const match = TIME_PATTERN.exec(line)
  if (match === null) return null
  const fraction = match[3] === undefined ? '' : `.${(match[3] + '000000').slice(0, 3)}`
  const zone = match[4] ?? ''
  const ms = Date.parse(`${match[1]}T${match[2]}${fraction}${zone}`)
  return Number.isNaN(ms) ? null : ms
}

function compilePattern(options) {
  let pattern = options.pattern
  if (pattern === undefined || pattern === null) pattern = options.grep
  if (pattern === undefined || pattern === null || pattern === '') return null
  if (typeof pattern !== 'string') {
    throw new GpuStackError('INVALID_ARGS', 'pattern/grep 必须是字符串', { hint: '例如 pattern="ValueError|OOM"。' })
  }
  if (options.literal === true) {
    const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(escaped, options.caseSensitive === true ? '' : 'i')
  }
  try {
    return new RegExp(pattern, options.caseSensitive === true ? '' : 'i')
  } catch (error) {
    throw new GpuStackError('INVALID_ARGS', `pattern 不是合法正则：${error instanceof Error ? error.message : String(error)}`, {
      hint: '检查括号/转义；只想匹配字面量时加 literal=true。',
    })
  }
}

function levelMatches(line, level) {
  if (level === 'ERROR') return ERROR_LEVEL.test(line) || ERROR_SIGNATURES.some((entry) => entry.pattern.test(line))
  if (level === 'WARN') return WARN_LEVEL.test(line)
  return true
}

function linesOf(value) {
  if (Array.isArray(value)) return value.map((entry) => String(entry))
  if (typeof value !== 'string' || value.length === 0) return []
  const lines = value.replace(/\r\n/g, '\n').split('\n')
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  return lines
}

function cleanErrorText(line, limit = 500) {
  return String(line)
    .replace(/^\d{4}[-/]\d{2}[-/]\d{2}[T ]?/, '')
    .replace(/\x1b\[[0-9;]*m/g, '')
    .trim()
    .slice(0, limit)
}

/** Summarize known startup/runtime error signatures without mutating anything. */
export function summarizeLogErrors(input) {
  const lines = linesOf(input)
  const categories = []
  const errorIndexes = new Set()
  for (const signature of ERROR_SIGNATURES) {
    const matches = []
    lines.forEach((line, index) => {
      if (signature.pattern.test(line) && !(signature.benign && signature.benign.test(line))) {
        matches.push(index)
        errorIndexes.add(index)
      }
    })
    if (matches.length > 0) {
      const sample = lines[matches[matches.length - 1]]
      categories.push({
        code: signature.code,
        label: signature.label,
        count: matches.length,
        firstLine: matches[0] + 1,
        lastLine: matches[matches.length - 1] + 1,
        sample: cleanErrorText(sample),
        hint: signature.hint,
      })
    }
  }
  lines.forEach((line, index) => {
    if (ERROR_LEVEL.test(line)) errorIndexes.add(index)
  })
  if (categories.length === 0 && errorIndexes.size === 0) {
    return { hasErrors: false, errorLineCount: 0, categories: [], topError: null, hint: null }
  }
  const explicitErrors = [...errorIndexes]
    .filter((index) => EXCEPTION_LINE.test(lines[index]) || categories.some((category) => {
      const signature = ERROR_SIGNATURES.find((entry) => entry.code === category.code)
      return signature?.pattern.test(lines[index]) && !(signature.benign && signature.benign.test(lines[index]))
    }))
    .sort((a, b) => a - b)
  const topIndex = explicitErrors.length > 0 ? explicitErrors[explicitErrors.length - 1] : Math.max(...errorIndexes)
  const primaryCategory = categories.find((category) => category.code !== 'python_exception') ?? categories[0] ?? null
  const topError = {
    line: topIndex + 1,
    text: cleanErrorText(lines[topIndex]),
    hint: primaryCategory?.hint ?? null,
  }
  return {
    hasErrors: true,
    errorLineCount: errorIndexes.size,
    categories: categories.sort((a, b) => b.count - a.count),
    topError,
    hint: primaryCategory?.hint ?? null,
  }
}

/**
 * Filter log text (newline separated) by regex/literal, level, timestamp and
 * context. Returns numbered lines so the caller can quote an exact location.
 */
export function filterLogText(text, options = {}) {
  const lines = linesOf(text)
  const totalLines = lines.length
  const pattern = compilePattern(options)
  const sinceMs = parseDate(options.since, 'since')
  const untilMs = parseDate(options.until, 'until')
  if (sinceMs !== null && untilMs !== null && sinceMs > untilMs) {
    throw new GpuStackError('INVALID_ARGS', 'since 不能晚于 until', { hint: '调整时间范围后重试。' })
  }
  const level = options.level
  if (level !== undefined && !['ERROR', 'WARN'].includes(level)) {
    throw new GpuStackError('INVALID_ARGS', 'level 只支持 ERROR 或 WARN', { hint: '不区分大小写请在调用前转为大写。' })
  }
  const active =
    pattern !== null ||
    sinceMs !== null ||
    untilMs !== null ||
    level !== undefined ||
    options.lastN !== undefined ||
    options.maxMatches !== undefined
  if (!active) {
    return {
      active: false,
      totalLines,
      matchedCount: 0,
      shownMatches: 0,
      omittedMatches: 0,
      text,
      summary: summarizeLogErrors(text),
    }
  }

  const matches = []
  let inheritedTime = null
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    const ownTime = lineTimestamp(line)
    if (ownTime !== null) inheritedTime = ownTime
    if (pattern !== null && !pattern.test(line)) continue
    if (level !== undefined && !levelMatches(line, level)) continue
    if (sinceMs !== null && (inheritedTime === null || inheritedTime < sinceMs)) continue
    if (untilMs !== null && (inheritedTime === null || inheritedTime > untilMs)) continue
    matches.push(index)
  }

  const maxMatches =
    typeof options.maxMatches === 'number' && Number.isFinite(options.maxMatches)
      ? Math.max(1, Math.min(1000, Math.floor(options.maxMatches)))
      : 200
  let selectedMatches = matches
  const lastN =
    typeof options.lastN === 'number' && Number.isFinite(options.lastN)
      ? Math.max(1, Math.floor(options.lastN))
      : null
  if (lastN !== null) selectedMatches = selectedMatches.slice(-lastN)
  if (selectedMatches.length > maxMatches) selectedMatches = selectedMatches.slice(-maxMatches)
  const omittedMatches = matches.length - selectedMatches.length
  const context = Math.max(0, Math.min(20, Math.floor(options.context ?? 1)))

  const selectedIndexes = new Set()
  for (const index of selectedMatches) {
    const start = Math.max(0, index - context)
    const end = Math.min(lines.length - 1, index + context)
    for (let cursor = start; cursor <= end; cursor += 1) selectedIndexes.add(cursor)
  }
  const ordered = [...selectedIndexes].sort((a, b) => a - b)
  const numbered = ordered.map((index) => `${index + 1}: ${lines[index]}`).join('\n')
  const selectedTextLines = ordered.map((index) => lines[index])
  return {
    active: true,
    totalLines,
    matchedCount: matches.length,
    shownMatches: selectedMatches.length,
    omittedMatches,
    context,
    text: numbered,
    selectedIndexes: ordered,
    summary: summarizeLogErrors(selectedTextLines),
  }
}
