/**
 * Model configuration plan builder.
 *
 * Only a whitelist of ModelUpdate fields is accepted. The complete candidate
 * spec is constructed in memory and diffed before anything is written. Role
 * patches (by role name) support parameter/env set/add/delete without copying
 * the whole roles array by hand.
 *
 * GPUStack v2 has no role-only update/restart endpoint. A plan that changes an
 * engine field therefore advertises rebuildScope=full_group instead of
 * pretending an unrelated role is untouched.
 */

import { createHash, randomBytes } from 'node:crypto'
import { GpuStackError } from './errors.js'
import { isBackendParameterFlag, normalizeBackendParameters } from './backend-params.js'
import { MODEL_UPDATE_FIELDS, buildModelSpec, pickUpdateFields, requiresRestart } from './spec.js'

const SNAKE_FIELDS = new Set(MODEL_UPDATE_FIELDS)
const CAMEL_TOP_LEVEL = new Set([
  'source',
  'huggingfaceRepoId',
  'huggingfaceFilename',
  'modelScopeModelId',
  'modelScopeFilePath',
  'localPath',
  'name',
  'description',
  'replicas',
  'categories',
  'placementStrategy',
  'cpuOffloading',
  'distributedAcrossWorkers',
  'workerSelector',
  'backend',
  'backendVersion',
  'backendParameters',
  'imageName',
  'runCommand',
  'restartOnError',
  'accessPolicy',
  'clusterId',
  'gpuIds',
  'gpusPerReplica',
  'gpuType',
  'slicedMemoryPercentage',
  'env',
])

const ROLE_ALIASES = {
  imageName: 'image_name',
  backendVersion: 'backend_version',
  runCommand: 'run_command',
  backendParameters: 'backend_parameters',
  workerSelector: 'worker_selector',
  gpuSelector: 'gpu_selector',
  gpuTypeSelector: 'gpu_type_selector',
  extendedKvCache: 'extended_kv_cache',
  speculativeConfig: 'speculative_config',
  loraList: 'lora_list',
}

const ROLE_FIELDS = new Set([
  'backend',
  'backend_version',
  'image_name',
  'run_command',
  'backend_parameters',
  'env',
  'gpu_selector',
  'worker_selector',
  'gpu_type_selector',
  'extended_kv_cache',
  'speculative_config',
  'lora_list',
  'replicas',
])

const ROLE_OPERATIONS = new Set([
  'backendParametersSet',
  'backendParametersAdd',
  'backendParametersDelete',
  'envSet',
  'envDelete',
])

const MASK = '***'

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function clone(value) {
  if (value === undefined) return undefined
  return structuredClone(value)
}

/** Deep equality independent of object key insertion order. */
export function deepEqual(left, right) {
  if (Object.is(left, right)) return true
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false
    return left.every((entry, index) => deepEqual(entry, right[index]))
  }
  if (isPlainObject(left) && isPlainObject(right)) {
    const leftKeys = Object.keys(left).sort()
    const rightKeys = Object.keys(right).sort()
    if (!deepEqual(leftKeys, rightKeys)) return false
    return leftKeys.every((key) => deepEqual(left[key], right[key]))
  }
  return false
}

export function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  if (isPlainObject(value)) {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`
  }
  return JSON.stringify(value ?? null)
}

/** Fingerprint the mutable model spec (excludes runtime state/instances). */
export function modelSpecFingerprint(model) {
  const spec = pickUpdateFields(model ?? {})
  return createHash('sha256').update(stableStringify(spec)).digest('hex')
}

export function newPlanId() {
  return `mp-${Date.now().toString(36)}-${randomBytes(4).toString('hex')}`
}

function invalid(message, hint) {
  return new GpuStackError('INVALID_ARGS', message, hint === undefined ? undefined : { hint })
}

function normalizeScalar(value) {
  if (value === null || value === undefined || value === true || value === '') return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function formatParameter(flag, value) {
  return value === '' ? flag : `${flag} ${value}`
}

/** Parse normalized one-entry-per-parameter strings while preserving raw items. */
export function parseBackendParameters(list) {
  if (!Array.isArray(list)) return []
  const normalized = normalizeBackendParameters(list)
  return normalized.map((raw) => {
    let index = 1
    while (index < raw.length && !/\s|=/.test(raw[index])) index += 1
    const flag = raw.slice(0, index)
    let value = raw.slice(index).trimStart()
    if (value.startsWith('=')) value = value.slice(1)
    return { flag, value, raw }
  })
}

function parameterMap(items) {
  const map = new Map()
  for (const item of items) {
    if (!map.has(item.flag)) map.set(item.flag, [])
    map.get(item.flag).push(item)
  }
  return map
}

function setParameter(items, flag, value) {
  if (!isBackendParameterFlag(flag)) {
    throw invalid(`backendParametersSet 的键不是参数 flag：${flag}`, '键必须以 -- 或 - 开头，如 "--max-num-batched-tokens"。')
  }
  const normalized = normalizeScalar(value)
  const existing = items.filter((item) => item.flag === flag)
  if (existing.length === 1 && existing[0].value === normalized) return items
  const next = items.filter((item) => item.flag !== flag)
  const at = existing.length > 0 ? items.indexOf(existing[0]) : next.length
  next.splice(Math.min(at, next.length), 0, { flag, value: normalized, raw: formatParameter(flag, normalized) })
  return next
}

function addParameter(items, flag, value) {
  if (!isBackendParameterFlag(flag)) {
    throw invalid(`backendParametersAdd 的键不是参数 flag：${flag}`, '键必须以 -- 或 - 开头。')
  }
  if (items.some((item) => item.flag === flag)) {
    throw invalid(`backendParametersAdd 的 ${flag} 已存在`, '要修改已有参数请用 backendParametersSet；Add 只接受新参数以免覆盖原值。')
  }
  const normalized = normalizeScalar(value)
  return [...items, { flag, value: normalized, raw: formatParameter(flag, normalized) }]
}

function deleteParameter(items, flag) {
  if (typeof flag !== 'string' || !isBackendParameterFlag(flag)) {
    throw invalid(`backendParametersDelete 的项不是参数 flag：${String(flag)}`, '传 ["--flag-name"] 这样的数组。')
  }
  return items.filter((item) => item.flag !== flag)
}

function normalizeRolePatch(rolePatch, roleName) {
  if (!isPlainObject(rolePatch)) throw invalid(`roles.${roleName} 必须是对象`)
  const out = { operations: {}, fields: {} }
  for (const [rawKey, value] of Object.entries(rolePatch)) {
    if (ROLE_OPERATIONS.has(rawKey)) {
      out.operations[rawKey] = value
      continue
    }
    const key = ROLE_ALIASES[rawKey] ?? rawKey
    if (!ROLE_FIELDS.has(key)) {
      throw invalid(`roles.${roleName} 含不允许的字段：${rawKey}`, `可用字段：${[...ROLE_FIELDS, ...ROLE_OPERATIONS].join('、')}。`)
    }
    out.fields[key] = value
  }
  return out
}

function applyBackendParameterOperations(role, operations, roleName) {
  let items = parseBackendParameters(Array.isArray(role.backend_parameters) ? role.backend_parameters : [])
  for (const flag of operations.backendParametersDelete ?? []) items = deleteParameter(items, flag)
  const setOps = operations.backendParametersSet
  if (setOps !== undefined && setOps !== null) {
    if (!isPlainObject(setOps)) {
      throw invalid(`roles.${roleName}.backendParametersSet 必须是 {flag: value} 对象`, '例如 {"--max-num-batched-tokens":"4096"}。')
    }
    for (const [flag, value] of Object.entries(setOps)) items = setParameter(items, flag, value)
  }
  const addOps = operations.backendParametersAdd
  if (addOps !== undefined && addOps !== null) {
    if (!isPlainObject(addOps)) {
      throw invalid(`roles.${roleName}.backendParametersAdd 必须是 {flag: value} 对象`, '例如 {"--max-num-seqs":"32"}。')
    }
    for (const [flag, value] of Object.entries(addOps)) items = addParameter(items, flag, value)
  }
  return items.map((item) => item.raw)
}

function parameterDiff(before, after) {
  const old = parameterMap(parseBackendParameters(before))
  const next = parameterMap(parseBackendParameters(after))
  const added = [...next.keys()].filter((flag) => !old.has(flag))
  const removed = [...old.keys()].filter((flag) => !next.has(flag))
  const changed = []
  for (const flag of [...old.keys()].filter((entry) => next.has(entry))) {
    const a = old.get(flag).map((item) => item.value).join(' ')
    const b = next.get(flag).map((item) => item.value).join(' ')
    if (a !== b) changed.push({ flag, before: a, after: b })
  }
  return { added, removed, changed }
}

function envDiff(before, after, pathPrefix) {
  const changes = []
  const old = isPlainObject(before) ? before : {}
  const next = isPlainObject(after) ? after : {}
  for (const key of [...new Set([...Object.keys(old), ...Object.keys(next)])].sort()) {
    if (deepEqual(old[key], next[key])) continue
    const had = Object.hasOwn(old, key)
    const has = Object.hasOwn(next, key)
    changes.push({
      path: `${pathPrefix}.${key}`,
      kind: had && has ? 'replace' : has ? 'add' : 'delete',
      before: had ? MASK : undefined,
      after: has ? MASK : undefined,
      masked: true,
    })
  }
  return changes
}

function roleDiff(roleName, before, after) {
  const changes = []
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])
  for (const key of keys) {
    if (key === 'name') continue
    if (deepEqual(before?.[key], after?.[key])) continue
    if (key === 'env') {
      changes.push(...envDiff(before?.env, after?.env, `roles.${roleName}.env`))
    } else if (key === 'backend_parameters') {
      changes.push({
        path: `roles.${roleName}.backend_parameters`,
        kind: 'replace',
        before: clone(before?.backend_parameters ?? null),
        after: clone(after?.backend_parameters ?? null),
        parameterDiff: parameterDiff(before?.backend_parameters ?? [], after?.backend_parameters ?? []),
      })
    } else {
      changes.push({
        path: `roles.${roleName}.${key}`,
        kind: 'replace',
        before: clone(before?.[key] ?? null),
        after: clone(after?.[key] ?? null),
      })
    }
  }
  return changes
}

function validateEnvObject(value, label) {
  if (!isPlainObject(value)) throw invalid(`${label} 必须是 key:value 对象`)
  for (const [key, entry] of Object.entries(value)) {
    if (key.length === 0) throw invalid(`${label} 含空的环境变量名`)
    if (entry !== null && typeof entry === 'object') {
      throw invalid(`${label}.${key} 必须是字符串/数字/布尔值`, '环境变量值不是嵌套 JSON；需要 JSON 时先自行 JSON.stringify。')
    }
  }
}

function applyRolePatch(role, rolePatch, roleName) {
  const parsed = normalizeRolePatch(rolePatch, roleName)
  const fields = parsed.fields
  const operations = parsed.operations
  const next = clone(role)

  const hasParamOps =
    operations.backendParametersSet !== undefined ||
    operations.backendParametersAdd !== undefined ||
    operations.backendParametersDelete !== undefined
  if (fields.backend_parameters !== undefined && hasParamOps) {
    throw invalid(`roles.${roleName} 同时提供了 backendParameters 与参数集合操作`, '二选一：整体替换用 backendParameters，增量修改用 Set/Add/Delete。')
  }
  if (fields.backend_parameters !== undefined) {
    next.backend_parameters = normalizeBackendParameters(fields.backend_parameters)
  } else if (hasParamOps) {
    next.backend_parameters = applyBackendParameterOperations(next, operations, roleName)
  }

  const hasEnvOps = operations.envSet !== undefined || operations.envDelete !== undefined
  if (fields.env !== undefined && hasEnvOps) {
    throw invalid(`roles.${roleName} 同时提供了 env 与 envSet/envDelete`, '二选一：整体替换用 env，增量修改用 envSet/envDelete。')
  }
  if (fields.env !== undefined) {
    validateEnvObject(fields.env, `roles.${roleName}.env`)
    next.env = clone(fields.env)
  } else if (hasEnvOps) {
    const env = isPlainObject(next.env) ? clone(next.env) : {}
    const set = operations.envSet
    const remove = operations.envDelete
    if (set !== undefined && set !== null) validateEnvObject(set, `roles.${roleName}.envSet`)
    if (remove !== undefined && remove !== null && !Array.isArray(remove)) {
      throw invalid(`roles.${roleName}.envDelete 必须是字符串数组`)
    }
    for (const key of remove ?? []) {
      if (typeof key !== 'string') throw invalid(`roles.${roleName}.envDelete 的项必须是字符串`)
      if (set && Object.hasOwn(set, key)) {
        throw invalid(`roles.${roleName} 的 ${key} 同时出现在 envSet 与 envDelete`, '同一个 key 只能设置或删除。')
      }
      delete env[key]
    }
    for (const [key, value] of Object.entries(set ?? {})) env[key] = String(value)
    next.env = env
  }

  for (const [key, value] of Object.entries(fields)) {
    if (key === 'backend_parameters' || key === 'env') continue
    if (key === 'replicas') {
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
        throw invalid(`roles.${roleName}.replicas 必须是非负整数`)
      }
    }
    next[key] = clone(value)
  }
  return next
}

function normalizeTopLevelPatch(rawPatch, model) {
  if (!isPlainObject(rawPatch)) throw invalid('patch 必须是 JSON 对象')
  const direct = {}
  const camel = {}
  const camelInput = {}
  let rolesPatch = rawPatch.roles
  if (rolesPatch !== undefined && rolesPatch !== null && !isPlainObject(rolesPatch)) {
    throw invalid('patch.roles 必须按角色名写成对象', '例如 {"decode":{"backendParametersSet":{"--max-num-seqs":"16"}}}。')
  }
  for (const [key, value] of Object.entries(rawPatch)) {
    if (key === 'roles') continue
    if (key === 'extra') {
      if (!isPlainObject(value)) throw invalid('patch.extra 必须是对象')
      for (const [extraKey, extraValue] of Object.entries(value)) {
        if (!SNAKE_FIELDS.has(extraKey) || extraKey === 'roles') {
          throw invalid(`patch.extra.${extraKey} 不在 ModelUpdate 白名单`, '只允许模型更新字段；roles 请用顶层 roles 对象。')
        }
        if (Object.hasOwn(direct, extraKey)) throw invalid(`patch 的 ${extraKey} 重复`)
        direct[extraKey] = clone(extraValue)
      }
      continue
    }
    if (SNAKE_FIELDS.has(key)) {
      if (key === 'roles') continue
      if (Object.hasOwn(direct, key)) throw invalid(`patch 的 ${key} 重复`)
      direct[key] = clone(value)
      continue
    }
    if (CAMEL_TOP_LEVEL.has(key)) {
      camel[key] = value
      camelInput[key] = value
      continue
    }
    throw invalid(`patch 含不在 ModelUpdate 白名单的字段：${key}`, `允许的顶层字段：${MODEL_UPDATE_FIELDS.filter((entry) => entry !== 'roles').join('、')}。`)
  }
  let built = {}
  if (Object.keys(camel).length > 0) {
    built = buildModelSpec(camelInput)
    for (const key of Object.keys(built)) {
      if (!SNAKE_FIELDS.has(key) || key === 'roles') {
        throw invalid(`patch 的 camelCase 字段生成了不允许的字段：${key}`)
      }
      if (Object.hasOwn(direct, key)) throw invalid(`patch 的 ${key} 同时以 snake_case 与 camelCase 提供`)
    }
  }
  const merged = { ...direct, ...built }
  if (merged.backend_parameters !== undefined) merged.backend_parameters = normalizeBackendParameters(merged.backend_parameters)
  if (merged.env !== undefined) validateEnvObject(merged.env, 'patch.env')
  if (merged.worker_selector !== undefined && !isPlainObject(merged.worker_selector)) {
    throw invalid('patch.worker_selector 必须是对象')
  }
  return { merged, rolesPatch, model }
}

function topLevelChanges(base, candidate, changedFields) {
  const changes = []
  for (const field of changedFields) {
    if (field === 'roles') continue
    if (field === 'env') {
      changes.push(...envDiff(base.env, candidate.env, 'env'))
    } else {
      changes.push({
        path: field,
        kind: 'replace',
        before: clone(base[field] ?? null),
        after: clone(candidate[field] ?? null),
      })
    }
  }
  return changes
}

/**
 * Build a fully validated candidate spec and diff without writing to GPUStack.
 * @returns plan fields (the caller adds planId/options and persists it)
 */
export function buildModelPlan(model, rawPatch) {
  if (!isPlainObject(model)) throw invalid('模型详情不是对象，无法生成计划')
  const base = pickUpdateFields(model)
  const candidate = clone(base)
  const { merged, rolesPatch } = normalizeTopLevelPatch(rawPatch, model)

  for (const [field, value] of Object.entries(merged)) {
    if (field === 'env') {
      candidate.env = { ...(isPlainObject(base.env) ? base.env : {}), ...clone(value) }
    } else if (field === 'worker_selector') {
      candidate.worker_selector = {
        ...(isPlainObject(base.worker_selector) ? base.worker_selector : {}),
        ...clone(value),
      }
    } else {
      candidate[field] = clone(value)
    }
  }

  const roleChanges = []
  const changedRoles = []
  if (rolesPatch !== undefined && rolesPatch !== null) {
    const baseRoles = Array.isArray(base.roles) ? base.roles : []
    if (baseRoles.length === 0) throw invalid('该模型没有可修改的 roles', '只有带 roles 的 PD/分布式模型可用角色补丁。')
    const nextRoles = clone(baseRoles)
    for (const [roleName, rolePatch] of Object.entries(rolesPatch)) {
      const index = nextRoles.findIndex((role) => role?.name === roleName)
      if (index < 0) {
        throw invalid(`角色不存在：${roleName}`, `可用角色：${baseRoles.map((role) => role?.name).filter(Boolean).join('、')}。`)
      }
      const next = applyRolePatch(nextRoles[index], rolePatch, roleName)
      const changes = roleDiff(roleName, baseRoles[index], next)
      if (changes.length > 0) {
        changedRoles.push(roleName)
        roleChanges.push(...changes)
      }
      nextRoles[index] = next
    }
    candidate.roles = nextRoles
  }

  const changedFields = Object.keys(candidate).filter((field) => !deepEqual(base[field], candidate[field]))
  const roleNames = (Array.isArray(base.roles) ? base.roles : [])
    .map((role) => (typeof role?.name === 'string' ? role.name : null))
    .filter(Boolean)
  const topLevelChanged = changedFields.filter((field) => field !== 'roles')
  const topEngineChanged = requiresRestart(topLevelChanged)
  const roleEngineChanged = roleChanges.some((change) => !change.path.endsWith('.replicas'))
  const restartRequired = topEngineChanged || roleEngineChanged
  const roleOnlySupported = false
  const changes = [...topLevelChanges(base, candidate, changedFields), ...roleChanges]
  const affectedRoles = restartRequired ? roleNames : changedRoles

  return {
    modelId: typeof model.id === 'number' ? model.id : null,
    modelName: typeof model.name === 'string' ? model.name : null,
    revisionAtPlan: typeof model.revision === 'number' ? model.revision : null,
    modelUpdatedAt: typeof model.updated_at === 'string' ? model.updated_at : null,
    snapshotFingerprint: modelSpecFingerprint(model),
    baseSpec: base,
    candidateSpec: candidate,
    changedFields,
    changedRoles,
    changes,
    restartRequired,
    roleOnlySupported,
    rebuildScope: restartRequired ? 'full_group' : 'none',
    rebuildScopeReason: restartRequired
      ? '当前 GPUStack v2 API 没有 role-only 更新/重建端点；只能 PUT /v2/models/{id} 后 POST /{id}/restart，整组角色都会受影响。'
      : null,
    affectedRoles,
    restartImpactRoles: restartRequired ? roleNames : [],
    notes: [
      'env 的变更只显示 key 与掩码；完整快照与候选规格加密保存在本机计划库。',
      ...(restartRequired && !roleOnlySupported
        ? ['角色级重建在当前 GPUStack API 上不可用：已明确降级为整组重建。']
        : []),
    ],
  }
}

/**
 * Compare only fields this plan is allowed to change. Extra fields added by a
 * server default do not turn a successful apply into a false mismatch.
 * @returns {{ok: boolean, mismatches: Array<{path: string, expected: unknown, actual: unknown}>}}
 */
export function readbackMatches(plan, model, expectedSpec = null) {
  const actual = pickUpdateFields(model ?? {})
  const expected = expectedSpec ?? plan.candidateSpec
  const mismatches = []
  for (const field of plan.changedFields ?? []) {
    if (field === 'roles') {
      const actualRoles = Array.isArray(actual.roles) ? actual.roles : []
      const expectedRoles = Array.isArray(expected.roles) ? expected.roles : []
      for (const roleName of plan.changedRoles ?? []) {
        const expectedRole = expectedRoles.find((role) => role?.name === roleName)
        const actualRole = actualRoles.find((role) => role?.name === roleName)
        if (!deepEqual(expectedRole, actualRole)) {
          mismatches.push({
            path: `roles.${roleName}`,
            expected: roleSummary(expectedRole),
            actual: roleSummary(actualRole),
          })
        }
      }
      continue
    }
    if (!deepEqual(actual[field], expected[field])) {
      mismatches.push({
        path: field,
        expected: field === 'env' ? '***' : summarizeValue(expected[field]),
        actual: field === 'env' ? '***' : summarizeValue(actual[field]),
      })
    }
  }
  return { ok: mismatches.length === 0, mismatches }
}

function summarizeValue(value) {
  if (typeof value === 'string') return value.length > 500 ? `${value.slice(0, 500)}…` : value
  return clone(value ?? null)
}

function roleSummary(role) {
  if (!isPlainObject(role)) return null
  return {
    name: role.name,
    replicas: role.replicas ?? null,
    imageName: role.image_name ?? null,
    backendParameters: Array.isArray(role.backend_parameters) ? role.backend_parameters : [],
    envKeys:
      isPlainObject(role.env) && Object.keys(role.env).length > 0 ? Object.keys(role.env).sort() : [],
  }
}
