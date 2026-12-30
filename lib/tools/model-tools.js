/**
 * Model configuration safety tools:
 *   gpustack_model_plan             read-only diff + encrypted snapshot
 *   gpustack_model_apply_plan       guarded PUT/restart/wait/readback
 *   gpustack_model_wait             role-aware health wait
 *   gpustack_model_rollback         restore one plan's snapshot
 *   gpustack_model_recover_restart  controlled replicas=0 -> old value recovery
 */

import { defineTool } from '../tool.js'
import { S } from '../schema.js'
import { GpuStackError } from '../errors.js'
import { requireScope } from '../permissions.js'
import { redactValue } from '../redact.js'
import { clampInteger, renderJson, truncateText } from './common.js'
import { instanceRow } from './rows.js'
import { INSTANCE_ROW_SCHEMA, NULLABLE_INTEGER, NULLABLE_STRING, NULLABLE_NUMBER } from './schemas.js'
import { buildModelPlan, newPlanId } from '../model-plan.js'
import { PlanStore } from '../plan-store.js'
import {
  applyPlan,
  recoverStuckRestart,
  rollbackPlanRecord,
} from '../model-transaction.js'
import { waitForModelHealthy } from '../wait.js'

const SAFE_PLAN_OUTPUT = S.object(
  {
    ok: S.boolean({ required: true }),
    action: S.string({ required: true }),
    planId: NULLABLE_STRING,
    modelId: NULLABLE_INTEGER,
    modelName: NULLABLE_STRING,
    status: NULLABLE_STRING,
    outcome: NULLABLE_STRING,
    createdAt: NULLABLE_STRING,
    updatedAt: NULLABLE_STRING,
    changedFields: S.array(S.string()),
    changedRoles: S.array(S.string()),
    changes: S.array(S.any()),
    restartRequired: S.oneOf([S.boolean(), S.null()]),
    roleOnlySupported: S.oneOf([S.boolean(), S.null()]),
    rebuildScope: NULLABLE_STRING,
    rebuildScopeReason: NULLABLE_STRING,
    affectedRoles: S.array(S.string()),
    restartImpactRoles: S.array(S.string()),
    snapshotFingerprint: NULLABLE_STRING,
    revisionAtPlan: NULLABLE_INTEGER,
    modelUpdatedAt: NULLABLE_STRING,
    notes: S.array(S.string()),
    rollbackCommand: NULLABLE_STRING,
    applyCommand: NULLABLE_STRING,
    options: S.any(),
    message: NULLABLE_STRING,
    hint: NULLABLE_STRING,
    waited: S.any(),
    readback: S.any(),
    verification: S.any(),
    lastError: NULLABLE_STRING,
    rollbackReason: NULLABLE_STRING,
    rollbackAttempts: NULLABLE_INTEGER,
    plans: S.array(S.any()),
    state: NULLABLE_STRING,
    restartingSince: NULLABLE_STRING,
    stalledMs: NULLABLE_NUMBER,
    failedInstances: S.array(S.any()),
  },
  { additionalProperties: false },
)

const MODEL_WAIT_OUTPUT = S.object(
  {
    ok: S.boolean({ required: true }),
    action: S.string({ required: true }),
    modelId: S.integer({ required: true }),
    modelName: NULLABLE_STRING,
    state: NULLABLE_STRING,
    healthy: S.boolean({ required: true }),
    timedOut: S.boolean({ required: true }),
    targetRoles: S.array(S.string(), { required: true }),
    restartingSince: NULLABLE_STRING,
    readyReplicas: NULLABLE_INTEGER,
    replicas: NULLABLE_INTEGER,
    roleStatus: S.any(),
    roleChecks: S.any(),
    attempts: S.integer({ required: true }),
    elapsedMs: S.integer({ required: true }),
    instances: S.array(INSTANCE_ROW_SCHEMA, { required: true }),
    failedInstances: S.array(S.any()),
    generation: S.array(S.any()),
    generationChanged: S.oneOf([S.boolean(), S.null()]),
    hint: NULLABLE_STRING,
  },
  { additionalProperties: false },
)

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function timingOptions(raw, args = {}) {
  const options = isPlainObject(raw) ? raw : {}
  const timeoutSec = clampInteger(args.timeoutSec ?? options.timeoutSec, 900, 5, 86_400)
  const intervalSec = clampInteger(args.intervalSec ?? options.intervalSec, 5, 1, 60)
  const autoRollback =
    typeof args.autoRollback === 'boolean'
      ? args.autoRollback
      : typeof options.autoRollback === 'boolean'
        ? options.autoRollback
        : true
  return { autoRollback, timeoutSec, intervalSec }
}

function safePlanFields(plan) {
  if (plan === null || plan === undefined) return {}
  return {
    planId: plan.planId ?? null,
    modelId: typeof plan.modelId === 'number' ? plan.modelId : null,
    modelName: plan.modelName ?? null,
    status: plan.status ?? null,
    createdAt: plan.createdAt ?? null,
    updatedAt: plan.updatedAt ?? null,
    changedFields: Array.isArray(plan.changedFields) ? plan.changedFields : [],
    changedRoles: Array.isArray(plan.changedRoles) ? plan.changedRoles : [],
    changes: Array.isArray(plan.changes) ? redactValue(plan.changes) : [],
    restartRequired: typeof plan.restartRequired === 'boolean' ? plan.restartRequired : null,
    roleOnlySupported: typeof plan.roleOnlySupported === 'boolean' ? plan.roleOnlySupported : null,
    rebuildScope: plan.rebuildScope ?? null,
    rebuildScopeReason: plan.rebuildScopeReason ?? null,
    affectedRoles: Array.isArray(plan.affectedRoles) ? plan.affectedRoles : [],
    restartImpactRoles: Array.isArray(plan.restartImpactRoles) ? plan.restartImpactRoles : [],
    snapshotFingerprint: plan.snapshotFingerprint ?? null,
    revisionAtPlan: typeof plan.revisionAtPlan === 'number' ? plan.revisionAtPlan : null,
    modelUpdatedAt: plan.modelUpdatedAt ?? null,
    notes: Array.isArray(plan.notes) ? plan.notes : [],
    rollbackCommand: plan.rollbackCommand ?? null,
    applyCommand: plan.applyCommand ?? null,
    options: plan.options ?? null,
    verification: plan.verification ?? null,
    lastError: plan.lastError ?? null,
    rollbackReason: plan.rollbackReason ?? null,
    rollbackAttempts: typeof plan.rollbackAttempts === 'number' ? plan.rollbackAttempts : null,
  }
}

function compact(value, limit = 500) {
  let text
  try {
    text = JSON.stringify(redactValue(value))
  } catch {
    text = String(value)
  }
  return truncateText(text ?? 'null', limit)
}

function renderPlanValue(value) {
  const lines = [
    `模型计划 ${value.planId ?? '（无）'}：${value.modelName ?? ''}#${value.modelId ?? '?'}  status=${value.status ?? '?'}` +
      `${value.outcome ? `  outcome=${value.outcome}` : ''}`,
  ]
  if (value.changedFields.length > 0) lines.push(`  变更字段：${value.changedFields.join(', ')}`)
  if (value.changedRoles.length > 0) lines.push(`  变更角色：${value.changedRoles.join(', ')}`)
  for (const change of value.changes ?? []) {
    if (change?.parameterDiff) {
      const diff = change.parameterDiff
      lines.push(
        `  ${change.path}：新增 [${(diff.added ?? []).join(', ')}]，删除 [${(diff.removed ?? []).join(', ')}]` +
          `${(diff.changed ?? []).length > 0 ? `，改值 ${diff.changed.map((entry) => entry.flag).join(', ')}` : ''}`,
      )
    } else if (change?.masked === true) {
      lines.push(`  ${change.path}：${change.kind}（值已掩码）`)
    } else {
      lines.push(
        `  ${change?.path ?? '?'}：${change?.kind ?? 'replace'}  ${compact(change?.before, 160)} → ${compact(change?.after, 160)}`,
      )
    }
  }
  if (value.status === 'NOOP') lines.push('  没有实际差异（NOOP），无需 apply。')
  if (typeof value.restartRequired === 'boolean') {
    lines.push(`  需要整组重启：${value.restartRequired ? '是' : '否'}；rebuildScope=${value.rebuildScope ?? '?'}`)
  }
  if (value.roleOnlySupported === false) lines.push('  角色级重建：当前 GPUStack API 不支持（已明确降级为 full_group）。')
  if (value.rebuildScopeReason) lines.push(`  范围说明：${value.rebuildScopeReason}`)
  if (value.restartImpactRoles.length > 0) lines.push(`  重启影响角色：${value.restartImpactRoles.join(', ')}`)
  if (value.applyCommand) lines.push(`  应用：${value.applyCommand}`)
  if (value.rollbackCommand) lines.push(`  回滚：${value.rollbackCommand}`)
  if (value.snapshotFingerprint) lines.push(`  快照指纹：${value.snapshotFingerprint.slice(0, 16)}…`)
  if (value.lastError) lines.push(`  最后一次错误：${value.lastError}`)
  if (value.waited) lines.push(`  等待：state=${value.waited.state ?? '?'} healthy=${value.waited.healthy} timedOut=${value.waited.timedOut} generationChanged=${value.waited.generationChanged}`)
  if (value.readback && value.readback.ok === false) {
    lines.push(`  回读差异：${(value.readback.mismatches ?? []).map((entry) => entry.path).join(', ') || '未知'}`)
  }
  if (value.action === 'list') {
    lines.push(`本机保存的模型计划 ${value.plans.length} 个：`)
    for (const entry of value.plans) {
      lines.push(
        `  ${entry.planId} model#${entry.modelId} ${entry.modelName ?? ''} [${entry.status}] changed=${(entry.changedFields ?? []).join(',') || '无'}`,
      )
    }
  }
  if (value.message) lines.push('', value.message)
  for (const note of value.notes ?? []) lines.push(`  · ${note}`)
  if (value.hint) lines.push('', value.hint)
  return [{ type: 'text', text: lines.join('\n') }]
}

function renderModelWait(value) {
  const lines = [
    `等待模型 #${value.modelId}${value.modelName ? ` ${value.modelName}` : ''}：state=${value.state ?? '未知'} healthy=${value.healthy}` +
      `${value.timedOut ? '（超时）' : ''}`,
    `  目标角色: ${value.targetRoles.length > 0 ? value.targetRoles.join(', ') : '全部'}；轮询 ${value.attempts} 次，耗时 ${value.elapsedMs} ms`,
    `  readyInstances=${value.readyReplicas ?? '?'} desiredReplicas=${value.replicas ?? '?'} restartingSince=${value.restartingSince ?? 'null'}`,
  ]
  if (value.roleStatus && typeof value.roleStatus === 'object') {
    lines.push(
      `  角色状态: ${Object.entries(value.roleStatus)
        .map(([role, status]) => `${role}(desired=${status?.desired ?? '?'},ready=${status?.ready ?? '?'})`)
        .join(' ')}`,
    )
  }
  if (value.failedInstances.length > 0) lines.push(`  失败实例: ${value.failedInstances.map((entry) => `#${entry.id} ${entry.state}`).join(', ')}`)
  if (value.instances.length > 0) {
    for (const instance of value.instances) {
      lines.push(`    #${instance.id} role=${instance.role ?? '?'} state=${instance.state ?? '?'} port=${instance.port ?? '?'}`)
    }
  }
  if (value.hint) lines.push('', value.hint)
  return [{ type: 'text', text: lines.join('\n') }]
}

function makePlanStore(deps) {
  const runtime = deps.runtime
  return new PlanStore({ dataDir: runtime.dataDir, debug: deps.debug })
}

function planNotFoundHint() {
  return '用 gpustack_model_plan action=list 查看真实 planId；计划保存在本机 GPUStack 插件数据目录。'
}

/** Register all five model-safety tools. */
export function registerModelPlanTools(ctx, deps) {
  const store = makePlanStore(deps)

  // --------------------------------------------------------------------- plan
  ctx.tools.register(
    defineTool({
      name: 'gpustack_model_plan',
      description:
        '只读生成模型配置变更计划（不写 GPUStack）：接受 ModelUpdate 白名单字段与按角色名补丁（roles.decode/envSet/backendParametersSet/Add/Delete 等），' +
        '返回完整差异、白名单/冲突/no-op 检查、受影响角色、是否需要整组重启与本地加密快照 planId。' +
        '当前 GPUStack v2 没有 role-only 重建端点：需要引擎重建时会明确标为 rebuildScope=full_group（不是单角色更新）。' +
        '计划不自动应用；确认 diff 后用 gpustack_model_apply_plan。action=get/list 可查看本机计划摘要。',
      parameters: S.object(
        {
          action: S.string({ description: 'plan（默认）：生成计划；get：按 planId 读取摘要；list：列出本机计划。', enum: ['plan', 'get', 'list'] }),
          modelId: S.integer({ description: '目标模型 id；plan 模式必填。' }),
          patch: S.any({
            description:
              '变更补丁：ModelUpdate 顶层字段（camelCase 或 snake_case）及 roles 对象，如 {"replicas":2,"roles":{"decode":{"backendParametersSet":{"--max-num-seqs":"16"},"envSet":{"X":"1"},"envDelete":["OLD"]}}}。',
          }),
          options: S.any({
            description:
              '计划选项：{"autoRollback":true,"timeoutSec":900,"intervalSec":5}；默认失败自动回滚一次、健康等待上限 900s、轮询 5s。',
          }),
          planId: S.string({ description: 'get 模式：计划 id（mp-…）。' }),
          limit: S.integer({ description: 'list 模式：最多返回多少条，默认 20。' }),
        },
        { additionalProperties: false },
      ),
      output: { schema: SAFE_PLAN_OUTPUT, render: (_args, value) => renderPlanValue(value) },
      async execute(args, exec) {
        const action = args.action ?? 'plan'
        if (action === 'list') {
          const plans = await store.list(clampInteger(args.limit, 20, 1, 100))
          return {
            ok: true,
            action: 'list',
            plans,
            message: plans.length === 0 ? '本机还没有保存的模型计划。' : null,
            hint: plans.length === 0 ? '用 gpustack_model_plan modelId=<id> patch={...} 生成第一份计划。' : null,
          }
        }
        if (action === 'get') {
          if (typeof args.planId !== 'string' || args.planId.length === 0) {
            throw new GpuStackError('INVALID_ARGS', 'get 需要 planId', { hint: planNotFoundHint() })
          }
          const plan = await store.get(args.planId)
          return { ok: true, action: 'get', ...safePlanFields(plan), message: null, hint: null }
        }

        if (typeof args.modelId !== 'number' || !Number.isInteger(args.modelId) || args.modelId <= 0) {
          throw new GpuStackError('INVALID_ARGS', 'plan 模式需要正整数 modelId', { hint: '先用 gpustack_models 查到模型 id。' })
        }
        if (args.patch === undefined || args.patch === null) {
          throw new GpuStackError('INVALID_ARGS', 'plan 模式需要 patch', { hint: '例如 {"roles":{"decode":{"backendParametersSet":{"--max-num-seqs":"16"}}}}。' })
        }
        const { client } = await deps.context()
        const current = await client.get(`/v2/models/${args.modelId}`, {}, { signal: exec.signal })
        const model = current.body
        if (!isPlainObject(model)) {
          throw new GpuStackError('UNEXPECTED_RESPONSE', `模型 ${args.modelId} 的详情不是对象`, {
            hint: '先 gpustack_models 核对 id。',
          })
        }
        const built = buildModelPlan(model, args.patch)
        const timing = timingOptions(args.options)
        const planId = newPlanId()
        const now = new Date().toISOString()
        const status = built.changes.length === 0 ? 'NOOP' : 'PLANNED'
        const record = {
          version: 1,
          planId,
          createdAt: now,
          updatedAt: now,
          status,
          ...built,
          options: timing,
          applyCommand: `gpustack_model_apply_plan planId="${planId}" confirm=true`,
          rollbackCommand: `gpustack_model_rollback planId="${planId}" confirm=true`,
        }
        await store.save(record)
        return {
          ok: true,
          action: 'plan',
          ...safePlanFields(record),
          message: status === 'NOOP' ? '没有实际差异（NOOP），未生成可应用变更。' : '已生成只读计划并保存加密快照；尚未修改 GPUStack。',
          hint:
            status === 'NOOP'
              ? '修改 patch 后重新 plan。'
              : built.restartRequired === true && built.roleOnlySupported === false
                ? `计划需要整组重启（角色级重建不可用）；预计影响所有角色。确认 diff 后执行 apply。`
                : '确认 diff 后用 gpustack_model_apply_plan planId=... confirm=true 应用并等待验证。',
        }
      },
    }),
  )

  // --------------------------------------------------------------- apply plan
  ctx.tools.register(
    defineTool({
      name: 'gpustack_model_apply_plan',
      description:
        '应用 gpustack_model_plan 生成的计划：先核对计划后模型规格未变，再整份 PUT（不局部写入），读回核对；需要引擎重建时 POST restart 并等待新实例代际与全角色健康。' +
        '失败或超时会自动回滚一次到加密快照并再次等待/读回；仍失败则进入 NEEDS_RECOVERY，不会无限重试。必须 confirm=true。' +
        '状态机：PLANNED→APPLYING_SPEC→WAITING_READBACK→REBUILDING→WAITING_HEALTHY→VERIFIED|ROLLED_BACK|NEEDS_RECOVERY。',
      parameters: S.object(
        {
          planId: S.string({ required: true, description: 'gpustack_model_plan 返回的 planId。' }),
          confirm: S.boolean({ description: '必须为 true：会修改模型规格，可能整组重启并中断服务。' }),
          autoRollback: S.boolean({ description: '失败/超时是否自动回滚一次，默认 true（也可用计划 options 设置）。' }),
          timeoutSec: S.integer({ description: '等待新实例健康的秒数；默认用计划 options.timeoutSec，默认 900。' }),
          intervalSec: S.integer({ description: '健康轮询间隔秒数，默认 5。' }),
        },
        { additionalProperties: false },
      ),
      output: { schema: SAFE_PLAN_OUTPUT, render: (_args, value) => renderPlanValue(value) },
      async execute(args, exec) {
        const plan = await store.get(args.planId)
        const { settings, client } = await deps.context()
        requireScope(settings, 'update')
        if (plan.restartRequired === true) requireScope(settings, 'restart')
        if (args.confirm !== true) {
          throw new GpuStackError('CONFIRM_REQUIRED', `应用模型计划 ${plan.planId} 需要人工确认`, {
            hint:
              `确认目标模型 #${plan.modelId}、差异与重启影响后传 confirm=true。` +
              (plan.restartRequired ? '该计划需要整组重建，会中断当前服务。' : ''),
          })
        }
        const timing = timingOptions(plan.options, args)
        const result = await applyPlan({
          client,
          store,
          planId: plan.planId,
          signal: exec.signal,
          timeoutMs: timing.timeoutSec * 1000,
          intervalMs: timing.intervalSec * 1000,
          autoRollback: timing.autoRollback,
        })
        deps.record('gpustack_model_apply_plan', {
          api: 'management',
          method: 'PUT',
          path: `/v2/models/${plan.modelId}`,
          ok: result.outcome === 'verified' || result.outcome === 'already_verified',
          durationMs: result.waited?.elapsedMs ?? null,
        })
        return {
          ok: result.outcome === 'verified' || result.outcome === 'already_verified',
          action: 'apply',
          outcome: result.outcome,
          ...safePlanFields(result.plan),
          message: result.message ?? null,
          hint: result.hint ?? null,
          waited: result.waited ?? null,
          readback: result.readback ?? null,
        }
      },
    }),
  )

  // ---------------------------------------------------------------- model wait
  ctx.tools.register(
    defineTool({
      name: 'gpustack_model_wait',
      description:
        '等待模型的全部实例（或 targetRoles 指定角色）健康：state=running、restarting_since 清空、role_status desired=ready、实例 running。' +
        '返回 readyInstances/desiredReplicas、roleStatus/roleChecks、失败实例与实例代际；超时不是错误，可继续 wait。' +
        '与 gpustack_wait_model 的区别：这里验证所有角色/实例与健康，不只等模型主状态变成 running。',
      parameters: S.object(
        {
          modelId: S.integer({ required: true, description: '模型 id。' }),
          targetRoles: S.array(S.string(), { description: '要检查的角色名；省略表示所有角色/实例。' }),
          timeoutSec: S.integer({ description: '最长等待秒数，默认 300，范围 5-3600。' }),
          intervalSec: S.integer({ description: '轮询间隔秒数，默认 5，范围 1-60。' }),
        },
        { additionalProperties: false },
      ),
      output: { schema: MODEL_WAIT_OUTPUT, render: (_args, value) => renderModelWait(value) },
      async execute(args, exec) {
        const { client } = await deps.context()
        const timeoutSec = clampInteger(args.timeoutSec, 300, 5, 3600)
        const intervalSec = clampInteger(args.intervalSec, 5, 1, 60)
        const result = await waitForModelHealthy(client, args.modelId, {
          signal: exec.signal,
          timeoutMs: timeoutSec * 1000,
          intervalMs: intervalSec * 1000,
          targetRoles: args.targetRoles ?? null,
          baseline: null,
        })
        let hint = null
        if (result.timedOut) hint = `等待超时（${timeoutSec}s），不是错误：state=${result.state ?? '未知'}；可再次调用 gpustack_model_wait。`
        else if (result.failedInstances.length > 0) hint = '存在失败实例：用 gpustack_logs 看实例日志；不要盲目 restart。'
        else if (result.state === 'error') hint = '模型进入 error：看 gpustack_logs 的 errorSummary，再决定修正或受控恢复。'
        return {
          ok: result.healthy,
          action: 'wait',
          modelId: args.modelId,
          modelName: result.model?.name ?? null,
          state: result.state,
          healthy: result.healthy,
          timedOut: result.timedOut,
          targetRoles: args.targetRoles ?? [],
          restartingSince: result.model?.restarting_since ?? null,
          readyReplicas: typeof result.model?.ready_replicas === 'number' ? result.model.ready_replicas : null,
          replicas: typeof result.model?.replicas === 'number' ? result.model.replicas : null,
          roleStatus: result.roleStatus ?? null,
          roleChecks: result.roleChecks ?? null,
          attempts: result.attempts,
          elapsedMs: result.elapsedMs,
          instances: result.instances.map(instanceRow),
          failedInstances: result.failedInstances.map(instanceRow),
          generation: result.generation,
          generationChanged: result.generationChanged,
          hint,
        }
      },
    }),
  )

  // ---------------------------------------------------------------- rollback
  ctx.tools.register(
    defineTool({
      name: 'gpustack_model_rollback',
      description:
        '按 planId 恢复该计划保存的规格快照（只针对该计划改变的字段做读回核对，但 PUT 使用完整旧快照）：' +
        '恢复后按需 POST restart、等待新实例健康并读回；失败一次进入 NEEDS_RECOVERY，不循环。必须 confirm=true。' +
        '只能用于本机保存的 gpustack_model_plan 记录；若模型在验证后又被别人改动，默认拒绝覆盖，force=true 才强制。',
      parameters: S.object(
        {
          planId: S.string({ required: true, description: '已应用/已失败计划的 planId。' }),
          confirm: S.boolean({ description: '必须为 true：回滚会修改线上规格并可能整组重启。' }),
          force: S.boolean({ description: '当前规格已偏离该计划候选值时仍强制回滚（默认 false，会报 PLAN_STALE）。' }),
          timeoutSec: S.integer({ description: '等待新实例健康的秒数，默认 900。' }),
          intervalSec: S.integer({ description: '轮询间隔秒数，默认 5。' }),
        },
        { additionalProperties: false },
      ),
      output: { schema: SAFE_PLAN_OUTPUT, render: (_args, value) => renderPlanValue(value) },
      async execute(args, exec) {
        const plan = await store.get(args.planId)
        const { settings, client } = await deps.context()
        requireScope(settings, 'update')
        if (plan.restartRequired === true) requireScope(settings, 'restart')
        if (args.confirm !== true) {
          throw new GpuStackError('CONFIRM_REQUIRED', `回滚模型计划 ${plan.planId} 需要人工确认`, {
            hint: `回滚会把模型 #${plan.modelId} 恢复到计划前快照；确认影响后传 confirm=true。`,
          })
        }
        const timeoutSec = clampInteger(args.timeoutSec, 900, 5, 86_400)
        const intervalSec = clampInteger(args.intervalSec, 5, 1, 60)
        const result = await rollbackPlanRecord({
          client,
          store,
          plan,
          signal: exec.signal,
          timeoutMs: timeoutSec * 1000,
          intervalMs: intervalSec * 1000,
          force: args.force === true,
          reason: 'operator requested rollback',
        })
        deps.record('gpustack_model_rollback', {
          api: 'management',
          method: 'PUT',
          path: `/v2/models/${plan.modelId}`,
          ok: result.outcome === 'rolled_back' || result.outcome === 'already_rolled_back',
        })
        return {
          ok: result.outcome === 'rolled_back' || result.outcome === 'already_rolled_back',
          action: 'rollback',
          outcome: result.outcome,
          ...safePlanFields(result.plan),
          message: result.message ?? null,
          hint: result.hint ?? null,
          waited: result.waited ?? null,
          readback: result.readback ?? null,
        }
      },
    }),
  )

  // ----------------------------------------------------------- recover restart
  ctx.tools.register(
    defineTool({
      name: 'gpustack_model_recover_restart',
      description:
        '对重启卡住/失败实例执行受控恢复：检测 restarting_since 长期不清空或实例 error；显式确认后 PUT replicas=0，等实例清空，再 PUT 回旧 replicas 并等待新实例健康。' +
        '这是影响可用性的清退重建，不是普通 restart；只有证据充分/过了等待窗口才执行（force 可覆盖窗口，dryRun 只诊断）。' +
        '不能代替修复启动错误；恢复后仍失败请 gpustack_logs 找根因。',
      parameters: S.object(
        {
          modelId: S.integer({ required: true, description: '卡住/失败实例所属模型 id。' }),
          confirm: S.boolean({ description: '必须为 true（除 dryRun=true）：会先停到 replicas=0，影响所有角色可用性。' }),
          dryRun: S.boolean({ description: '只读取诊断并返回 would_recover，不修改模型。' }),
          force: S.boolean({ description: '即使 restarting_since 还在等待窗口内且没有 error 实例也执行恢复（默认 false）。' }),
          timeoutSec: S.integer({ description: '等待清空/新实例健康的上限秒数，默认 600。' }),
          intervalSec: S.integer({ description: '轮询间隔秒数，默认 5。' }),
          minStalledSec: S.integer({ description: 'restarting_since 至少多久才视为卡住，默认 300 秒。' }),
        },
        { additionalProperties: false },
      ),
      output: { schema: SAFE_PLAN_OUTPUT, render: (_args, value) => renderPlanValue(value) },
      async execute(args, exec) {
        if (args.dryRun !== true) {
          const { settings } = await deps.context()
          requireScope(settings, 'update')
          requireScope(settings, 'restart')
          if (args.confirm !== true) {
            throw new GpuStackError('CONFIRM_REQUIRED', `恢复模型 #${args.modelId} 的卡住重启需要人工确认`, {
              hint: '会先 PUT replicas=0 等所有实例清空再恢复；先 dryRun=true 看证据，确认后传 confirm=true。',
            })
          }
        }
        const { client } = await deps.context()
        const timeoutSec = clampInteger(args.timeoutSec, 600, 5, 86_400)
        const intervalSec = clampInteger(args.intervalSec, 5, 1, 60)
        const minStalledSec = clampInteger(args.minStalledSec, 300, 0, 86_400)
        const result = await recoverStuckRestart({
          client,
          modelId: args.modelId,
          signal: exec.signal,
          timeoutMs: timeoutSec * 1000,
          intervalMs: intervalSec * 1000,
          minStalledMs: minStalledSec * 1000,
          force: args.force === true,
          dryRun: args.dryRun === true,
        })
        deps.record('gpustack_model_recover_restart', {
          api: 'management',
          method: 'PUT',
          path: `/v2/models/${args.modelId}`,
          ok: result.outcome === 'recovered',
        })
        return {
          ok: result.outcome === 'recovered' || result.outcome === 'noop' || result.outcome === 'would_recover' || result.outcome === 'wait',
          action: 'recover',
          outcome: result.outcome,
          modelId: args.modelId,
          modelName: result.modelName ?? null,
          status: result.outcome,
          state: result.state ?? null,
          restartingSince: result.restartingSince ?? null,
          stalledMs: typeof result.stalledMs === 'number' ? result.stalledMs : null,
          failedInstances: result.failedInstances ?? [],
          message: result.message ?? null,
          hint: result.hint ?? null,
          waited: result.waited ?? null,
        }
      },
    }),
  )
}

