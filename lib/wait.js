/**
 * Model readiness polling shared by deploy/update/wait tools.
 *
 * Polls `GET /v2/models/{id}` at a fixed interval and stops on the terminal
 * `running` / `error` states or on timeout/cancellation. No timer outlives the
 * call: the sleep helper rejects as soon as the tool signal aborts.
 */

import { GpuStackError } from './errors.js'
import { sleep } from './tools/common.js'

export const TERMINAL_MODEL_STATES = new Set(['running', 'error'])

/** Stable identity of one instance generation for restart verification. */
export function instanceGeneration(instances, targetRoles = null) {
  const roles = Array.isArray(targetRoles) && targetRoles.length > 0 ? new Set(targetRoles) : null
  return (Array.isArray(instances) ? instances : [])
    .filter((entry) => roles === null || entry?.role === undefined || roles.has(entry.role))
    .map((entry) => ({
      id: typeof entry?.id === 'number' ? entry.id : null,
      role: typeof entry?.role === 'string' ? entry.role : null,
      port: typeof entry?.port === 'number' ? entry.port : null,
      pid: typeof entry?.pid === 'number' ? entry.pid : null,
      createdAt: typeof entry?.created_at === 'string' ? entry.created_at : null,
    }))
    .sort((a, b) => `${a.role ?? ''}:${a.id ?? ''}:${a.port ?? ''}`.localeCompare(`${b.role ?? ''}:${b.id ?? ''}:${b.port ?? ''}`))
}

export function sameInstanceGeneration(left, right) {
  return JSON.stringify(left ?? []) === JSON.stringify(right ?? [])
}

/**
 * @param {import('./api.js').GpuStackClient} client
 * @param {number} modelId
 * @param {{signal?: AbortSignal, timeoutMs?: number, intervalMs?: number}} [options]
 */
export async function waitForModel(client, modelId, options = {}) {
  const timeoutMs = Math.max(1_000, Math.min(3_600_000, options.timeoutMs ?? 300_000))
  const intervalMs = Math.max(500, Math.min(60_000, options.intervalMs ?? 5_000))
  const startedAt = Date.now()
  let last = null
  let attempts = 0
  let timedOut = false

  while (true) {
    attempts += 1
    const result = await client.get(`/v2/models/${modelId}`, {}, { signal: options.signal })
    const model = result.body
    if (model === null || typeof model !== 'object' || Array.isArray(model)) {
      throw new GpuStackError('UNEXPECTED_RESPONSE', `模型 ${modelId} 的详情不是对象`, {
        hint: '请用 gpustack_models 核对 id 是否存在。',
      })
    }
    last = model
    const state = typeof model.state === 'string' ? model.state : null
    if (state !== null && TERMINAL_MODEL_STATES.has(state)) break
    if (Date.now() - startedAt >= timeoutMs) {
      timedOut = true
      break
    }
    await sleep(Math.min(intervalMs, Math.max(200, timeoutMs - (Date.now() - startedAt))), options.signal)
  }

  let instances = []
  try {
    const result = await client.list(`/v2/models/${modelId}/instances`, { perPage: 100 }, { signal: options.signal })
    instances = result.items
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    // Instance listing is diagnostic; a failure here must not hide the state.
  }

  return {
    model: last,
    state: last !== null && typeof last.state === 'string' ? last.state : null,
    readyReplicas: typeof last?.ready_replicas === 'number' ? last.ready_replicas : null,
    replicas: typeof last?.replicas === 'number' ? last.replicas : null,
    stateMessage: typeof last?.state_message === 'string' ? last.state_message : null,
    instances,
    attempts,
    elapsedMs: Date.now() - startedAt,
    timedOut,
  }
}

function roleHealth(model, targetRoles) {
  const status = model?.role_status
  if (status === null || status === undefined || typeof status !== 'object' || Array.isArray(status)) return null
  const names =
    Array.isArray(targetRoles) && targetRoles.length > 0
      ? targetRoles
      : Object.keys(status)
  const roles = {}
  let healthy = true
  for (const name of names) {
    const entry = status[name]
    if (entry === null || entry === undefined || typeof entry !== 'object') {
      roles[name] = { desired: null, ready: null, draining: null, healthy: false }
      healthy = false
      continue
    }
    const desired = typeof entry.desired === 'number' ? entry.desired : null
    const ready = typeof entry.ready === 'number' ? entry.ready : null
    const draining = typeof entry.draining === 'number' ? entry.draining : null
    const ok = desired !== null && ready !== null && desired === ready && (draining ?? 0) === 0
    roles[name] = { desired, ready, draining, healthy: ok }
    if (!ok) healthy = false
  }
  return { healthy, roles }
}

/**
 * Wait for all instances of the requested roles to be healthy after a rebuild.
 *
 * When `baseline` is supplied, state=running with the *old* instance set is
 * explicitly not accepted: at least one instance identity/port/pid/start time
 * must differ, proving a new generation was observed.
 */
export async function waitForModelHealthy(client, modelId, options = {}) {
  const timeoutMs = Math.max(1_000, Math.min(86_400_000, options.timeoutMs ?? 300_000))
  const intervalMs = Math.max(100, Math.min(60_000, options.intervalMs ?? 5_000))
  const targetRoles = Array.isArray(options.targetRoles) && options.targetRoles.length > 0 ? options.targetRoles : null
  const baseline = Array.isArray(options.baseline) ? options.baseline : null
  const startedAt = Date.now()
  let attempts = 0
  let last = null
  let lastInstances = []
  let lastHealth = null
  let timedOut = false

  while (true) {
    attempts += 1
    const modelResult = await client.get(`/v2/models/${modelId}`, {}, { signal: options.signal })
    const model = modelResult.body
    if (model === null || typeof model !== 'object' || Array.isArray(model)) {
      throw new GpuStackError('UNEXPECTED_RESPONSE', `模型 ${modelId} 的详情不是对象`, {
        hint: '请用 gpustack_models 核对 id 是否存在。',
      })
    }
    last = model
    let instances = []
    try {
      const listed = await client.list(`/v2/models/${modelId}/instances`, { perPage: 100 }, { signal: options.signal })
      instances = listed.items
    } catch (error) {
      if (options.signal?.aborted === true) throw error
      // An instance-list failure must not hide a model error state; retry via timeout.
    }
    lastInstances = instances
    lastHealth = roleHealth(model, targetRoles)
    const state = typeof model.state === 'string' ? model.state : null
    const failedInstances = instances.filter((entry) => entry.state === 'error')
    const generation = instanceGeneration(instances, targetRoles)
    const generationChanged = baseline === null ? null : !sameInstanceGeneration(baseline, generation)
    const roleInstances = instances.filter((entry) => targetRoles === null || targetRoles.includes(entry.role))
    const allRoleInstancesRunning =
      targetRoles === null
        ? instances.every((entry) => entry.state === 'running')
        : targetRoles.every((role) => {
            const relevant = roleInstances.filter((entry) => entry.role === role)
            return relevant.length > 0 && relevant.every((entry) => entry.state === 'running')
          })
    const replicasReady =
      typeof model.replicas === 'number' && typeof model.ready_replicas === 'number'
        ? model.ready_replicas >= model.replicas
        : true
    const healthOk =
      state === 'running' &&
      model.restarting_since === null &&
      (lastHealth === null || lastHealth.healthy) &&
      allRoleInstancesRunning &&
      replicasReady &&
      (baseline === null || generationChanged === true)
    if (healthOk || state === 'error' || failedInstances.length > 0) break
    if (Date.now() - startedAt >= timeoutMs) {
      timedOut = true
      break
    }
    await sleep(Math.min(intervalMs, Math.max(50, timeoutMs - (Date.now() - startedAt))), options.signal)
  }

  const state = typeof last?.state === 'string' ? last.state : null
  const failedInstances = lastInstances.filter((entry) => entry.state === 'error')
  const roleInstances = lastInstances.filter((entry) => targetRoles === null || targetRoles.includes(entry.role))
  const allRoleInstancesRunning =
    targetRoles === null
      ? lastInstances.every((entry) => entry.state === 'running')
      : targetRoles.every((role) => {
          const relevant = roleInstances.filter((entry) => entry.role === role)
          return relevant.length > 0 && relevant.every((entry) => entry.state === 'running')
        })
  const healthy =
    state === 'running' &&
    last?.restarting_since === null &&
    (lastHealth === null || lastHealth.healthy) &&
    allRoleInstancesRunning &&
    (typeof last?.ready_replicas !== 'number' || typeof last?.replicas !== 'number' || last.ready_replicas >= last.replicas) &&
    (baseline === null || !sameInstanceGeneration(baseline, instanceGeneration(lastInstances, targetRoles)))
  return {
    healthy,
    timedOut,
    state,
    model: last,
    instances: lastInstances,
    roleStatus: last?.role_status ?? null,
    rolesHealthy: lastHealth?.healthy ?? null,
    roleChecks: lastHealth?.roles ?? null,
    failedInstances,
    generation: instanceGeneration(lastInstances, targetRoles),
    generationChanged: baseline === null ? null : !sameInstanceGeneration(baseline, instanceGeneration(lastInstances, targetRoles)),
    attempts,
    elapsedMs: Date.now() - startedAt,
  }
}

/** Wait until the model instance list is empty after a controlled stop. */
export async function waitForNoInstances(client, modelId, options = {}) {
  const timeoutMs = Math.max(1_000, Math.min(1_800_000, options.timeoutMs ?? 120_000))
  const intervalMs = Math.max(100, Math.min(60_000, options.intervalMs ?? 2_000))
  const startedAt = Date.now()
  let attempts = 0
  let instances = []
  let timedOut = false
  while (true) {
    attempts += 1
    try {
      const listed = await client.list(`/v2/models/${modelId}/instances`, { perPage: 100 }, { signal: options.signal })
      instances = listed.items
    } catch (error) {
      if (options.signal?.aborted === true) throw error
      // A failed listing is not proof the instances are gone. Keep waiting
      // until either a successful empty list or the timeout.
      if (Date.now() - startedAt >= timeoutMs) {
        timedOut = true
        break
      }
      await sleep(Math.min(intervalMs, Math.max(50, timeoutMs - (Date.now() - startedAt))), options.signal)
      continue
    }
    if (instances.length === 0) break
    if (Date.now() - startedAt >= timeoutMs) {
      timedOut = true
      break
    }
    await sleep(Math.min(intervalMs, Math.max(50, timeoutMs - (Date.now() - startedAt))), options.signal)
  }
  return { empty: instances.length === 0, instances, timedOut, attempts, elapsedMs: Date.now() - startedAt }
}
