/**
 * Minimal "AI operation scope" policy.
 *
 * Three modes, no wall of settings:
 *   readonly — pure reads only (no writes, inference, provider tests or benchmarks)
 *   daily    — everything except destructive operations and secret reads
 *   open     — all registered operations (still never lets the agent rewrite
 *              the gateway address/trust anchor)
 *
 * This is a plugin-level guard (DSH `tools.guard`) layered on top of the
 * existing per-category permissions. It is deliberately coarse and predictable;
 * detailed permission switches remain available for experts.
 */

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getCatalog } from './manual/catalog.js'

export const SCOPE_MODES = ['readonly', 'daily', 'open']
export const DEFAULT_SCOPE_MODE = 'daily'

const RISK_ORDER = { read: 0, test: 1, write: 2, high: 3, inference: 4, destructive: 5, secret: 5 }
const HARD_BLOCKED = new Set(['gpustack_config.set'])

const EXTRA_RISKS = {
  'gpustack_manual|': 'read',
  'gpustack_test|': 'read',
  'gpustack_inventory|': 'read',
  'gpustack_config|': 'read',
  'gpustack_config|show': 'read',
  'gpustack_config|set': 'high',
  'gpustack_models|': 'read',
  'gpustack_instances|': 'read',
  'gpustack_benchmark|': 'read',
  'gpustack_benchmark|list': 'read',
  'gpustack_benchmark|get': 'read',
  'gpustack_benchmark|metrics': 'read',
  'gpustack_benchmark|results': 'read',
  'gpustack_benchmark|logs': 'read',
  'gpustack_benchmark|wait': 'read',
  'gpustack_benchmark|compare': 'read',
  'gpustack_benchmark|profiles': 'read',
  'gpustack_benchmark|dashboard': 'read',
  'gpustack_benchmark|export': 'read',
  'gpustack_benchmark|metrics-report': 'read',
  'gpustack_benchmark|results-report': 'read',
  'gpustack_logs|': 'read',
  'gpustack_model_plan|': 'read',
  'gpustack_model_plan|plan': 'read',
  'gpustack_model_plan|get': 'read',
  'gpustack_model_plan|list': 'read',
  'gpustack_model_apply_plan|': 'high',
  'gpustack_model_rollback|': 'high',
  'gpustack_model_recover_restart|': 'high',
  'gpustack_model_wait|': 'read',
  'gpustack_wait_model|': 'read',
  'gpustack_chat|': 'inference',
  'gpustack_usage|': 'read',
  'gpustack_usage|resource-breakdown': 'read',
  'gpustack_usage|storage-breakdown': 'read',
  'gpustack_usage|gpu-breakdown': 'read',
  'gpustack_usage|resource-events': 'read',
  'gpustack_usage|resource-meta': 'read',
  'gpustack_benchmark|update': 'high',
  'gpustack_models|adapters': 'read',
  'gpustack_models|files': 'read',
  'gpustack_models|file': 'read',
  'gpustack_models|create-file': 'high',
  'gpustack_models|update-file': 'high',
  'gpustack_models|reset-file': 'high',
  'gpustack_models|delete-file': 'destructive',
}

function keyOf(name, args) {
  const action = typeof args?.action === 'string' ? args.action : ''
  return `${name}|${action}`
}

function maxRisk(a, b) {
  return (RISK_ORDER[b] ?? 0) > (RISK_ORDER[a] ?? 0) ? b : a
}

let cachedMap
function typedRiskMap() {
  if (cachedMap) return cachedMap
  const map = new Map()
  for (const card of getCatalog().operations) {
    if (card.kind !== 'api') continue
    for (const call of card.calls ?? []) {
      if (call.tool === 'gpustack_request') continue
      const key = keyOf(call.tool, call.args)
      const existing = map.get(key)
      map.set(key, existing === undefined ? card.risk : maxRisk(existing, card.risk))
    }
  }
  for (const [key, risk] of Object.entries(EXTRA_RISKS)) map.set(key, maxRisk(map.get(key) ?? 'read', risk))
  cachedMap = map
  return map
}

let cachedPatterns
function operationPatterns() {
  if (cachedPatterns) return cachedPatterns
  const rows = []
  for (const card of getCatalog().operations) {
    if (card.kind !== 'api') continue
    const segments = card.path.split('/').map((part) => {
      if (/^\{[^}]+\}$/.test(part)) return '[^/]+'
      return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    })
    rows.push({ method: card.method, regex: new RegExp(`^${segments.join('/')}$`), card })
  }
  cachedPatterns = rows
  return rows
}

/** Synchronous read: guard() must not await. Unknown/unreadable policy = daily. */
export function readScopeModeSync(dataDir, fallback = DEFAULT_SCOPE_MODE) {
  try {
    const document = JSON.parse(readFileSync(join(dataDir, 'site.json'), 'utf8'))
    return SCOPE_MODES.includes(document?.scopeMode) ? document.scopeMode : fallback
  } catch {
    return fallback
  }
}

/** Classify one DSH tool call for scope decisions. */
export function classifyCall(name, args = {}) {
  if (name === 'gpustack_manual') return { op: 'gpustack.manual', risk: 'read', tool: name }
  if (name === 'gpustack_request') {
    const method = String(args.method ?? 'GET').toUpperCase()
    const path = String(args.path ?? '')
    const match = operationPatterns().find((row) => row.method === method && row.regex.test(path))
    if (match) return { op: match.card.id, risk: match.card.risk, tool: name }
    if (method === 'GET') return { op: `raw.GET ${path}`, risk: 'read', tool: name }
    if (method === 'DELETE') return { op: `raw.DELETE ${path}`, risk: 'destructive', tool: name }
    if (/^\/v1(?:\/|-openai\/)|^\/v2\/benchmark-proxy\//.test(path)) return { op: `raw.${method} ${path}`, risk: 'inference', tool: name }
    return { op: `raw.${method} ${path}`, risk: 'high', tool: name }
  }
  const key = keyOf(name, args)
  const risk = typedRiskMap().get(key)
  if (risk !== undefined) return { op: key.replace('|', '.'), risk, tool: name }
  // Unknown tools should not silently gain permission when a new tool is added.
  return { op: name, risk: 'high', tool: name, unknown: true }
}

/**
 * Apply a simple scope mode to a classified call.
 * @returns {string|null} denial reason, or null when allowed.
 */
export function checkScope(classification, mode = DEFAULT_SCOPE_MODE) {
  if (HARD_BLOCKED.has(classification.op)) {
    return `AI 不允许修改 GPUStack 集群地址（信任锚）。请让用户在「设置 → GPUStack」中修改，并重新确认凭据。`
  }
  if (mode === 'readonly') {
    if (classification.risk !== 'read') {
      return `当前 AI 操作范围是“只读”：${classification.op} 属于${labelOf(classification.risk)}，已拒绝。请在「设置 → GPUStack → AI 操作范围」切换为“日常”或“完全开放”后再试。`
    }
    return null
  }
  if (mode === 'daily') {
    if (classification.risk === 'destructive' || classification.risk === 'secret') {
      return `当前 AI 操作范围是“日常”：${classification.op} 是${labelOf(classification.risk)}，已拒绝。如确需执行，请让用户切到“完全开放”，并先核对目标与影响。`
    }
    return null
  }
  return null
}

export function labelOf(risk) {
  return (
    {
      read: '只读',
      test: '有副作用只读（测试/探测）',
      write: '写操作',
      high: '高影响写操作',
      inference: '推理（占用 GPU）',
      destructive: '不可逆操作',
      secret: '敏感读操作',
    }[risk] ?? risk
  )
}

export function scopeSummary(mode = DEFAULT_SCOPE_MODE) {
  if (mode === 'readonly') return '只读：仅查询/日志/指标，不写、不推理、不测试、不压测。'
  if (mode === 'daily') return '日常（推荐）：可改配置、重启、推理与压测；禁止删除类操作和读取明文密钥；修改网关地址始终禁止。'
  return '完全开放：允许所有已登记操作（仍禁止修改网关地址/信任锚）。'
}

/** Build the synchronous guard passed to ctx.tools.guard(). */
export function createScopeGuard(dataDir, fallback = DEFAULT_SCOPE_MODE) {
  return (exec) => {
    const name = exec?.name ?? exec?.definition?.name
    if (typeof name !== 'string' || !name.startsWith('gpustack_')) return undefined
    const classification = classifyCall(name, exec.arguments ?? {})
    const mode = readScopeModeSync(dataDir, fallback)
    return checkScope(classification, mode) ?? undefined
  }
}
