/**
 * Apply / rollback / stuck-restart recovery orchestration.
 *
 * The plan is read-only. Apply takes the whole base snapshot and candidate
 * spec from the encrypted plan store, performs one guarded PUT, optionally one
 * restart, waits for a *new* healthy instance generation, and reads the spec
 * back. A failure gets one automatic rollback; it never loops.
 */

import { GpuStackError } from './errors.js'
import {
  deepEqual,
  modelSpecFingerprint,
  readbackMatches,
} from './model-plan.js'
import { pickUpdateFields } from './spec.js'
import {
  instanceGeneration,
  waitForModelHealthy,
  waitForNoInstances,
} from './wait.js'

function errorMessage(error) {
  if (error === null || error === undefined) return '未知错误'
  const code = typeof error.code === 'string' ? `[${error.code}] ` : ''
  return `${code}${error instanceof Error ? error.message : String(error)}`
}

function lastErrorMessage(error) {
  return errorMessage(error).slice(0, 800)
}

async function readModel(client, modelId, signal) {
  const result = await client.get(`/v2/models/${modelId}`, {}, { signal })
  const model = result.body
  if (model === null || typeof model !== 'object' || Array.isArray(model)) {
    throw new GpuStackError('UNEXPECTED_RESPONSE', `模型 ${modelId} 的详情不是对象`, {
      hint: '先用 gpustack_models 核对模型 id；不要对未知对象应用计划。',
    })
  }
  return model
}

async function readInstances(client, modelId, signal) {
  const listed = await client.list(`/v2/models/${modelId}/instances`, { perPage: 100 }, { signal })
  return listed.items
}

function healthSummary(waited) {
  if (waited === null || waited === undefined) return null
  return {
    healthy: waited.healthy === true,
    timedOut: waited.timedOut === true,
    state: waited.state ?? null,
    attempts: waited.attempts ?? null,
    elapsedMs: waited.elapsedMs ?? null,
    generationChanged: waited.generationChanged ?? null,
    roleStatus: waited.roleStatus ?? null,
    failedInstances: (waited.failedInstances ?? []).map((instance) => ({
      id: instance.id ?? null,
      role: instance.role ?? null,
      state: instance.state ?? null,
      stateMessage: instance.state_message ?? null,
    })),
  }
}

function outcomeOf(plan, extra = {}) {
  return { outcome: null, status: plan.status, plan, ...extra }
}

function needsRecoveryMessage(plan, reason) {
  return (
    `模型 #${plan.modelId} 需要受控恢复：${reason}。` +
    '不要盲目重试 restart；确认当前状态后用 gpustack_model_recover_restart 做一次 replicas=0→旧值 的清退重建。'
  )
}

async function markNeedsRecovery(store, plan, patch) {
  return store.update(plan.planId, {
    ...patch,
    status: 'NEEDS_RECOVERY',
    finishedAt: new Date().toISOString(),
  })
}

/**
 * Apply one PLANNED record. Returns an outcome object (never returns secrets).
 * Throws only for invalid/stale plans or permission/cancellation conditions.
 */
export async function applyPlan(options) {
  const { client, store, planId, signal, timeoutMs = 900_000, intervalMs = 5_000, autoRollback = true } = options
  let plan = await store.get(planId)
  if (plan.status === 'VERIFIED') {
    return outcomeOf(plan, { outcome: 'already_verified', message: '该计划已应用并验证，无需重复 PUT/restart。' })
  }
  if (plan.status === 'NOOP') {
    throw new GpuStackError('INVALID_STATE', '该计划没有实际变更（NOOP），无需应用', {
      hint: '调整 patch 后重新 gpustack_model_plan。',
    })
  }
  if (plan.status !== 'PLANNED') {
    throw new GpuStackError('INVALID_STATE', `计划状态 ${plan.status} 不可再次应用`, {
      hint: '已回滚或需恢复的计划不能重复应用；重新生成计划，必要时先用 gpustack_model_rollback / gpustack_model_recover_restart 处理当前状态。',
    })
  }

  const current = await readModel(client, plan.modelId, signal)
  if (modelSpecFingerprint(current) !== plan.snapshotFingerprint) {
    throw new GpuStackError('PLAN_STALE', `模型 #${plan.modelId} 的规格在生成计划后已变化`, {
      hint: '不要应用旧快照。重新调用 gpustack_model_plan 生成新计划，确认新差异后再 apply。',
    })
  }

  let baseline = null
  if (plan.restartRequired === true) {
    baseline = instanceGeneration(await readInstances(client, plan.modelId, signal), null)
  }

  plan = await store.update(planId, {
    status: 'APPLYING_SPEC',
    applyStartedAt: new Date().toISOString(),
    lastError: null,
  })

  let putResponse = null
  let putError = null
  try {
    putResponse = await client.request({
      method: 'PUT',
      path: `/v2/models/${plan.modelId}`,
      body: plan.candidateSpec,
      signal,
    })
  } catch (error) {
    putError = error
  }
  if (putError !== null) {
    // A network timeout can happen after the server committed the PUT. Read
    // back before deciding that no change occurred.
    let afterPut = null
    try {
      afterPut = await readModel(client, plan.modelId, signal)
    } catch {
      // Unknown state -> do not write again.
    }
    if (afterPut === null || !readbackMatches(plan, afterPut).ok) {
      if (autoRollback === true && afterPut !== null && !deepEqual(pickUpdateFields(afterPut), plan.baseSpec)) {
        return rollbackPlanRecord({
          client,
          store,
          plan: await store.update(planId, { status: 'FAILED_ROLLING_BACK', lastError: lastErrorMessage(putError) }),
          timeoutMs,
          intervalMs,
          signal,
          reason: `PUT 失败后回滚：${lastErrorMessage(putError)}`,
          fromStatus: 'FAILED_ROLLING_BACK',
        })
      }
      plan = await store.update(planId, {
        status: 'FAILED',
        lastError: lastErrorMessage(putError),
        finishedAt: new Date().toISOString(),
      })
      return outcomeOf(plan, {
        outcome: 'failed',
        message: `PUT 更新失败，未能确认规格已变更：${lastErrorMessage(putError)}`,
        hint: '先 gpustack_models 回读实际状态；不要直接重试同一 plan（状态非 PLANNED）。',
      })
    }
    plan = await store.update(planId, { putWarning: lastErrorMessage(putError) })
  }

  plan = await store.update(planId, { status: 'WAITING_READBACK' })
  let readback = await readModel(client, plan.modelId, signal)
  let matches = readbackMatches(plan, readback)
  if (!matches.ok) {
    const reason = `PUT 后读回不一致：${matches.mismatches.map((entry) => entry.path).join(', ')}`
    return rollbackAfterFailure({ client, store, plan, timeoutMs, intervalMs, autoRollback, signal, reason })
  }

  if (plan.restartRequired !== true) {
    plan = await store.update(planId, {
      status: 'VERIFIED',
      finishedAt: new Date().toISOString(),
      verification: { readbackOk: true, restartPerformed: false, healthChecked: false },
    })
    return outcomeOf(plan, {
      outcome: 'verified',
      message: `模型 #${plan.modelId} 的规格已更新并回读一致（该计划不含引擎重建字段，无需 restart）。`,
      hint: plan.changedFields?.includes('replicas') === true ? '副本数变化可能需要一点时间收敛，可用 gpustack_model_wait 查看角色/实例健康。' : null,
      readback: matches,
      waited: null,
    })
  }

  plan = await store.update(planId, { status: 'REBUILDING' })
  let restartResponse = null
  try {
    restartResponse = await client.request({
      method: 'POST',
      path: `/v2/models/${plan.modelId}/restart`,
      signal,
    })
  } catch (error) {
    if (error?.status === 409 || error?.code === 'HTTP_409') {
      plan = await markNeedsRecovery(store, plan, { lastError: `restart 409：${lastErrorMessage(error)}`, autoRollbackSkipped: true })
      return outcomeOf(plan, {
        outcome: 'needs_recovery',
        message: needsRecoveryMessage(plan, `restart 返回 409（${lastErrorMessage(error)}）`),
        hint: '不要立即再次 restart。先 gpustack_models / gpustack_instances 查看 restarting_since 与失败实例，再决定是否 gpustack_model_recover_restart。',
      })
    }
    return rollbackAfterFailure({
      client,
      store,
      plan,
      timeoutMs,
      intervalMs,
      autoRollback,
      signal,
      reason: `restart 失败：${lastErrorMessage(error)}`,
    })
  }

  plan = await store.update(planId, { status: 'WAITING_HEALTHY' })
  let waited
  try {
    waited = await waitForModelHealthy(client, plan.modelId, {
      signal,
      timeoutMs,
      intervalMs,
      baseline,
      targetRoles: null,
    })
  } catch (error) {
    if (signal?.aborted === true) throw error
    return rollbackAfterFailure({
      client,
      store,
      plan,
      timeoutMs,
      intervalMs,
      autoRollback,
      signal,
      reason: `等待新实例失败：${lastErrorMessage(error)}`,
    })
  }

  let afterWait = null
  try {
    afterWait = await readModel(client, plan.modelId, signal)
  } catch {
    // The wait result already tells us whether instances became healthy.
  }
  const afterMatches = afterWait === null ? { ok: false, mismatches: [] } : readbackMatches(plan, afterWait)
  if (waited.healthy && afterMatches.ok) {
    plan = await store.update(planId, {
      status: 'VERIFIED',
      finishedAt: new Date().toISOString(),
      verification: {
        readbackOk: true,
        restartPerformed: true,
        healthChecked: true,
        generationObserved: waited.generationChanged === true,
        restartResponse:
          restartResponse?.json !== null && typeof restartResponse?.json === 'object'
            ? {
                message: restartResponse.json.message ?? null,
                restarted: restartResponse.json.restarted ?? null,
                deletedInstances: restartResponse.json.deleted_instances ?? [],
              }
            : null,
      },
    })
    return outcomeOf(plan, {
      outcome: 'verified',
      message: `模型 #${plan.modelId} 已更新，观察到新实例代际、整组健康并通过读回核对。`,
      hint: plan.roleOnlySupported === false && plan.changedRoles?.length > 0
        ? '注意：此 GPUStack 版本不支持角色级重建，这次整组重建影响了所有角色（plan 已明示）。'
        : null,
      readback: afterMatches,
      waited: healthSummary(waited),
    })
  }

  let reason
  if (waited.timedOut) reason = `等待新实例健康超时（state=${waited.state ?? '未知'}）`
  else if (!waited.healthy && waited.failedInstances?.length > 0) {
    reason = `新实例启动失败：${waited.failedInstances[0].state_message ?? waited.failedInstances[0].state ?? 'error'}`
  } else if (!afterMatches.ok) reason = `健康等待后读回不一致：${afterMatches.mismatches.map((entry) => entry.path).join(', ')}`
  else reason = `未通过健康验证（state=${waited.state ?? '未知'}）`
  return rollbackAfterFailure({
    client,
    store,
    plan,
    timeoutMs,
    intervalMs,
    autoRollback,
    signal,
    reason,
    waited,
  })
}

async function rollbackAfterFailure(options) {
  const { plan, store, autoRollback, ...rest } = options
  if (autoRollback !== true) {
    const failed = await store.update(plan.planId, {
      status: 'FAILED',
      lastError: options.reason,
      finishedAt: new Date().toISOString(),
    })
    return outcomeOf(failed, {
      outcome: 'failed',
      message: `应用未通过验证：${options.reason}（autoRollback=false，未自动回滚）`,
      hint: '确认当前状态后用 gpustack_model_rollback 手动恢复，或 gpustack_model_recover_restart 处理卡住重启。',
      waited: healthSummary(options.waited),
    })
  }
  const marked = await store.update(plan.planId, {
    status: 'FAILED_ROLLING_BACK',
    lastError: options.reason,
  })
  return rollbackPlanRecord({
    ...rest,
    store,
    plan: marked,
    reason: `等待/验证失败：${options.reason}`,
    fromStatus: 'FAILED_ROLLING_BACK',
  })
}

/**
 * Restore the original snapshot (one attempt), restart if needed, wait for a
 * new healthy generation, and verify readback.
 */
export async function rollbackPlanRecord(options) {
  const { client, store, signal, timeoutMs = 900_000, intervalMs = 5_000, reason = 'manual rollback', force = false } = options
  let plan = options.plan
  if (plan.status === 'ROLLED_BACK') {
    return outcomeOf(plan, { outcome: 'already_rolled_back', message: '该计划已经回滚，无需重复 PUT。' })
  }
  if (plan.status === 'PLANNED' || plan.status === 'NOOP') {
    throw new GpuStackError('INVALID_STATE', '计划尚未应用，没有线上变更可回滚', { hint: 'PLANNED 计划直接丢弃即可；只有已应用或失败的计划才需要回滚。' })
  }

  const current = await readModel(client, plan.modelId, signal)
  const currentFingerprint = modelSpecFingerprint(current)
  if (
    !force &&
    currentFingerprint !== modelSpecFingerprint(plan.candidateSpec) &&
    currentFingerprint !== plan.snapshotFingerprint
  ) {
    throw new GpuStackError('PLAN_STALE', `模型 #${plan.modelId} 在该计划之后又被修改，回滚旧快照会覆盖新配置`, {
      hint: '重新 plan 当前状态；如确认要覆盖，传 force=true 再回滚。',
    })
  }

  let baseline = null
  if (plan.restartRequired === true) {
    baseline = instanceGeneration(await readInstances(client, plan.modelId, signal), null)
  }

  const previousStatus = plan.status
  plan = await store.update(plan.planId, {
    status: options.fromStatus === 'FAILED_ROLLING_BACK' ? 'FAILED_ROLLING_BACK' : 'ROLLING_BACK',
    rollbackStartedAt: new Date().toISOString(),
    rollbackReason: reason,
    rollbackAttempts: (plan.rollbackAttempts ?? 0) + 1,
  })

  let putError = null
  try {
    await client.request({
      method: 'PUT',
      path: `/v2/models/${plan.modelId}`,
      body: plan.baseSpec,
      signal,
    })
  } catch (error) {
    putError = error
  }
  if (putError !== null) {
    let afterError = null
    try {
      afterError = await readModel(client, plan.modelId, signal)
    } catch {
      // Leave status NEEDS_RECOVERY below.
    }
    if (afterError === null || !readbackMatches(plan, afterError, plan.baseSpec).ok) {
      plan = await markNeedsRecovery(store, plan, {
        lastError: `回滚 PUT 失败：${lastErrorMessage(putError)}`,
      })
      return outcomeOf(plan, {
        outcome: 'needs_recovery',
        message: needsRecoveryMessage(plan, `回滚 PUT 失败（${lastErrorMessage(putError)}）`),
        hint: '不要自动循环重试。先回读模型规格与实例状态，再用 gpustack_model_recover_restart 或人工恢复。',
      })
    }
  }

  let restored = null
  try {
    restored = readbackMatches(plan, await readModel(client, plan.modelId, signal), plan.baseSpec)
  } catch {
    restored = null
  }
  if (restored === null || !restored.ok) {
    plan = await markNeedsRecovery(store, plan, { lastError: '回滚 PUT 后读回快照不一致' })
    return outcomeOf(plan, {
      outcome: 'needs_recovery',
      message: needsRecoveryMessage(plan, '回滚 PUT 后读回快照不一致'),
      hint: '不要再次盲目 PUT。用 gpustack_models 回读并核对规格/修订，再决定人工恢复。',
      readback: restored,
    })
  }

  if (plan.restartRequired !== true) {
    plan = await store.update(plan.planId, {
      status: 'ROLLED_BACK',
      finishedAt: new Date().toISOString(),
      previousStatusBeforeRollback: previousStatus,
    })
    return outcomeOf(plan, {
      outcome: 'rolled_back',
      message: `模型 #${plan.modelId} 已恢复计划前的快照字段并通过读回核对（无需 restart）。`,
      hint: null,
      readback: restored,
      waited: null,
    })
  }

  let restart = null
  try {
    restart = await client.request({
      method: 'POST',
      path: `/v2/models/${plan.modelId}/restart`,
      signal,
    })
  } catch (error) {
    if (error?.status === 409 || error?.code === 'HTTP_409') {
      plan = await markNeedsRecovery(store, plan, { lastError: `回滚 restart 409：${lastErrorMessage(error)}` })
      return outcomeOf(plan, {
        outcome: 'needs_recovery',
        message: needsRecoveryMessage(plan, `回滚 restart 返回 409（${lastErrorMessage(error)}）`),
        hint: '回滚规格已 PUT，但重启被 409 拒绝；不要无限 restart，检查 restarting_since/失败实例后用 gpustack_model_recover_restart。',
        readback: restored,
      })
    }
    plan = await markNeedsRecovery(store, plan, { lastError: `回滚 restart 失败：${lastErrorMessage(error)}` })
    return outcomeOf(plan, {
      outcome: 'needs_recovery',
      message: needsRecoveryMessage(plan, `回滚 restart 失败（${lastErrorMessage(error)}）`),
      hint: null,
      readback: restored,
    })
  }

  let waited
  try {
    waited = await waitForModelHealthy(client, plan.modelId, {
      signal,
      timeoutMs,
      intervalMs,
      baseline,
      targetRoles: null,
    })
  } catch (error) {
    if (signal?.aborted === true) throw error
    plan = await markNeedsRecovery(store, plan, { lastError: `回滚等待失败：${lastErrorMessage(error)}` })
    return outcomeOf(plan, {
      outcome: 'needs_recovery',
      message: needsRecoveryMessage(plan, `回滚后等待健康失败（${lastErrorMessage(error)}）`),
      waited: null,
    })
  }

  let afterWait = null
  try {
    afterWait = readbackMatches(plan, await readModel(client, plan.modelId, signal), plan.baseSpec)
  } catch {
    afterWait = null
  }
  if (waited.healthy && afterWait?.ok === true) {
    plan = await store.update(plan.planId, {
      status: 'ROLLED_BACK',
      finishedAt: new Date().toISOString(),
      previousStatusBeforeRollback: previousStatus,
      verification: {
        readbackOk: true,
        restartPerformed: true,
        healthChecked: true,
        generationObserved: waited.generationChanged === true,
      },
    })
    return outcomeOf(plan, {
      outcome: 'rolled_back',
      message: `模型 #${plan.modelId} 已恢复计划前的快照，观察新实例健康并通过读回核对。`,
      hint: null,
      readback: afterWait,
      waited: healthSummary(waited),
      restartResponse: restart?.json ?? null,
    })
  }

  const failureReason = waited.timedOut
    ? `回滚后等待新实例健康超时（state=${waited.state ?? '未知'}）`
    : !waited.healthy
      ? `回滚后实例未恢复健康（state=${waited.state ?? '未知'}）`
      : '回滚后读回快照不一致'
  plan = await markNeedsRecovery(store, plan, { lastError: failureReason })
  return outcomeOf(plan, {
    outcome: 'needs_recovery',
    message: needsRecoveryMessage(plan, failureReason),
    hint: '自动回滚只尝试一次，不会循环。保留原快照；检查日志后用 gpustack_model_recover_restart 进行受控清退重建。',
    readback: afterWait,
    waited: healthSummary(waited),
  })
}

/**
 * Break a stuck restart / failed-instance generation with a controlled
 * replicas=0 -> previous value cycle. Caller must have checked permission and
 * explicit confirm.
 */
export async function recoverStuckRestart(options) {
  const {
    client,
    modelId,
    signal,
    timeoutMs = 600_000,
    intervalMs = 5_000,
    minStalledMs = 300_000,
    force = false,
    dryRun = false,
  } = options

  let model = await readModel(client, modelId, signal)
  let instances = await readInstances(client, modelId, signal)
  let restartingSinceMs = null
  if (typeof model.restarting_since === 'string') {
    const parsed = Date.parse(model.restarting_since)
    if (!Number.isNaN(parsed)) restartingSinceMs = parsed
  }
  const stalledMs = restartingSinceMs === null ? null : Math.max(0, Date.now() - restartingSinceMs)
  const failedInstances = instances.filter((instance) => instance.state === 'error' || instance.state === 'failed')
  const hasEvidence = restartingSinceMs !== null || failedInstances.length > 0 || model.state === 'error'
  const base = {
    modelId,
    modelName: typeof model.name === 'string' ? model.name : null,
    state: typeof model.state === 'string' ? model.state : null,
    restartingSince: typeof model.restarting_since === 'string' ? model.restarting_since : null,
    stalledMs,
    failedInstances: failedInstances.map((instance) => ({
      id: instance.id ?? null,
      role: instance.role ?? null,
      state: instance.state ?? null,
      stateMessage: instance.state_message ?? null,
    })),
  }
  if (!hasEvidence) {
    return { outcome: 'noop', ...base, message: `模型 #${modelId} 没有失败实例或 restarting_since，未做任何修改。` }
  }
  if (
    restartingSinceMs !== null &&
    stalledMs !== null &&
    stalledMs < minStalledMs &&
    failedInstances.length === 0 &&
    !force
  ) {
    return {
      outcome: 'wait',
      ...base,
      message: `restarting_since 距今仅 ${Math.round(stalledMs / 1000)}s，仍在 ${Math.round(minStalledMs / 1000)}s 等待窗口内，未执行清退。`,
      hint: '先 gpustack_model_wait 或 gpustack_logs；确认确实卡住后再 force=true，或等待窗口过后重试。',
    }
  }
  if (dryRun === true) {
    return {
      outcome: 'would_recover',
      ...base,
      message: `将执行受控恢复：PUT replicas=0，等实例清空，再 PUT replicas=${model.replicas} 并等待新实例健康。`,
    }
  }
  const oldReplicas = typeof model.replicas === 'number' ? model.replicas : null
  if (oldReplicas === null || oldReplicas <= 0) {
    return {
      outcome: 'failed',
      ...base,
      message: `当前 model.replicas=${oldReplicas ?? '未知'}，部署已停止或没有可恢复的正副本值；未修改。`,
      hint: '确认模型应启动后，由用户显式把 replicas 设为正数；不要自动猜测副本数。',
    }
  }

  const stopSpec = pickUpdateFields(model)
  stopSpec.replicas = 0
  try {
    await client.request({ method: 'PUT', path: `/v2/models/${modelId}`, body: stopSpec, signal })
  } catch (error) {
    return { outcome: 'failed', ...base, message: `受控恢复第一步（replicas=0）失败：${lastErrorMessage(error)}` }
  }
  const zero = await waitForNoInstances(client, modelId, { signal, timeoutMs: Math.min(timeoutMs, 300_000), intervalMs: Math.min(intervalMs, 5_000) })
  if (!zero.empty) {
    return {
      outcome: 'failed',
      ...base,
      message: `replicas=0 已提交，但等待实例清空超时（仍有 ${zero.instances.length} 个实例）；未启动新副本。`,
      hint: '旧实例仍未退出时不要 start。稍后回读实例列表；必要时看 worker/容器停止状态。',
      instances: zero.instances.map((instance) => ({ id: instance.id, role: instance.role, state: instance.state })),
    }
  }

  const startSpec = pickUpdateFields(model)
  startSpec.replicas = oldReplicas
  try {
    await client.request({ method: 'PUT', path: `/v2/models/${modelId}`, body: startSpec, signal })
  } catch (error) {
    return {
      outcome: 'failed',
      ...base,
      message: `实例已清空，但恢复 replicas=${oldReplicas} 失败：${lastErrorMessage(error)}`,
      hint: '当前部署仍停在 replicas=0；确认规格后手动启动或重试恢复。',
    }
  }

  const waited = await waitForModelHealthy(client, modelId, {
    signal,
    timeoutMs,
    intervalMs,
    baseline: [],
    targetRoles: null,
  })
  if (waited.healthy) {
    return {
      outcome: 'recovered',
      ...base,
      state: waited.state,
      message: `模型 #${modelId} 已完成受控清退重建并通过健康/新实例代际检查。`,
      waited: healthSummary(waited),
    }
  }
  return {
    outcome: 'failed',
    ...base,
    state: waited.state,
    message: `已完成 replicas=0→${oldReplicas}，但等待新实例健康失败（${waited.timedOut ? '超时' : `state=${waited.state ?? '未知'}`}）。`,
    hint: '不要无限重启。用 gpustack_logs 看新实例启动错误，修正配置后再重新 plan/apply；如再次卡住可重试受控恢复。',
    waited: healthSummary(waited),
  }
}
