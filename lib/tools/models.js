/** `gpustack_models`: list models, inspect one model, or run model-side actions. */

import { defineTool } from '../tool.js'
import { S } from '../schema.js'
import { GpuStackError } from '../errors.js'
import { requireScope } from '../permissions.js'
import { redactValue } from '../redact.js'
import { truncateText } from './common.js'
import { instanceRow, modelLine, modelRow } from './rows.js'
import {
  INSTANCE_ROW_SCHEMA,
  MODEL_ROW_SCHEMA,
  NULLABLE_INTEGER,
  NULLABLE_STRING,
  PAGINATION_SCHEMA,
} from './schemas.js'

/** Model-side actions that do not fit the list/detail shape. */
const ACTIONS = {
  revisions: {
    method: 'GET',
    path: (id) => `/v2/models/${id}/revisions`,
    summary: '模型修订历史',
    usesModel: true,
  },
  revision: {
    method: 'GET',
    path: (id, revision) => `/v2/models/${id}/revisions/${revision}`,
    summary: '单个修订详情',
    needs: ['revision'],
    usesModel: true,
  },
  'delete-revision': {
    method: 'DELETE',
    path: (id, revision) => `/v2/models/${id}/revisions/${revision}`,
    summary: '删除修订（会改变可用回滚点）',
    needs: ['revision'],
    usesModel: true,
    scope: 'delete',
    confirm: true,
  },
  adapters: { method: 'GET', path: () => '/v2/models/adapters', summary: '可用模型适配器列表' },
  'cache-metrics': {
    method: 'GET',
    path: (id) => `/v2/models/${id}/cache-metrics`,
    summary: '模型侧缓存指标',
    usesModel: true,
  },
  dashboard: {
    method: 'GET',
    path: (id) => `/v2/models/${id}/dashboard`,
    summary: '模型看板（302 到 Grafana，返回地址）',
    usesModel: true,
    redirect: true,
  },
  export: { method: 'POST', path: () => '/v2/models/export', summary: '导出模型配置', scope: 'raw', body: true },
  import: { method: 'POST', path: () => '/v2/models/import', summary: '导入模型配置', scope: 'raw', body: true },
  'spanning-roles': {
    method: 'POST',
    path: () => '/v2/models/spanning-roles',
    summary: '预览跨角色（PD 分离等）部署配置',
    scope: 'raw',
    body: true,
  },
  // Model files (local/上传模型资产的注册与维护).
  files: { method: 'GET', path: () => '/v2/model-files', summary: '模型文件列表' },
  file: { method: 'GET', path: () => '/v2/model-files/${fileId}', summary: '模型文件详情', usesFile: true },
  'create-file': {
    method: 'POST',
    path: () => '/v2/model-files',
    summary: '注册模型文件（本地路径/仓库）',
    scope: 'raw',
    body: true,
  },
  'update-file': {
    method: 'PUT',
    path: () => '/v2/model-files/${fileId}',
    summary: '更新模型文件',
    scope: 'raw',
    body: true,
    usesFile: true,
  },
  'reset-file': {
    method: 'POST',
    path: () => '/v2/model-files/${fileId}/reset',
    summary: '重置模型文件（重新拉取/校验）',
    scope: 'raw',
    body: true,
    usesFile: true,
  },
  'delete-file': {
    method: 'DELETE',
    path: () => '/v2/model-files/${fileId}',
    summary: '删除模型文件',
    scope: 'delete',
    confirm: true,
    usesFile: true,
  },
}

const OUTPUT_SCHEMA = S.object(
  {
    mode: S.string({ required: true, enum: ['list', 'detail', 'action'] }),
    action: NULLABLE_STRING,
    models: S.array(MODEL_ROW_SCHEMA, { required: true }),
    instances: S.array(INSTANCE_ROW_SCHEMA, { required: true }),
    items: S.array(S.any(), { required: true }),
    data: S.any(),
    text: NULLABLE_STRING,
    redirectUrl: NULLABLE_STRING,
    total: S.oneOf([S.integer(), S.null()]),
    status: NULLABLE_INTEGER,
    message: NULLABLE_STRING,
    pagination: S.oneOf([PAGINATION_SCHEMA, S.null()]),
    hint: NULLABLE_STRING,
  },
  { additionalProperties: false },
)

function compact(value, limit) {
  let text
  try {
    text = JSON.stringify(redactValue(value))
  } catch {
    text = String(value)
  }
  return truncateText(text ?? 'null', limit)
}

/** Readable one-liner for revision / adapter / model-file rows. */
function actionRow(item) {
  if (item === null || typeof item !== 'object' || Array.isArray(item)) return compact(item, 200)
  const keys = [
    'id',
    'name',
    'revision',
    'state',
    'state_message',
    'source',
    'size',
    'worker_id',
    'worker_name',
    'model_scope_model_id',
    'huggingface_repo_id',
    'local_path',
    'created_at',
  ]
  const parts = []
  for (const key of keys) {
    const value = item[key]
    if (value === null || value === undefined || value === '') continue
    if (typeof value === 'object') continue
    parts.push(`${key}=${value}`)
  }
  return parts.length > 0 ? truncateText(parts.join(' '), 600) : compact(item, 400)
}

function renderAction(value) {
  const lines = [`模型动作 ${value.action} -> HTTP ${value.status ?? '无'} ${value.status !== null && value.status < 300 ? '成功' : '待确认'}`]
  if (value.items.length > 0) {
    lines.push(`共 ${value.total ?? value.items.length} 条：`)
    for (const item of value.items.slice(0, 15)) lines.push(`  ${actionRow(item)}`)
    if (value.items.length > 15) lines.push(`  …还有 ${value.items.length - 15} 条未显示（可用 query/perPage 缩小范围）`)
  }
  if (value.text !== null) lines.push('响应文本：', truncateText(value.text, 8_000))
  if (value.data !== null) lines.push('响应：', compact(value.data, 6_000))
  if (value.message !== null) lines.push(`消息：${value.message}`)
  if (value.redirectUrl !== null && value.redirectUrl !== undefined) {
    lines.push(`看板地址：${value.redirectUrl}`)
    lines.push('（服务端 302 指向 Grafana；插件不跟随重定向，请在浏览器打开。）')
  }
  if (value.hint !== null) lines.push('', value.hint)
  return lines
}

function render(value) {
  if (value.mode === 'action') return [{ type: 'text', text: renderAction(value).join('\n') }]
  const lines = []
  if (value.mode === 'list') {
    lines.push(`模型 ${value.models.length} 个${value.total !== null ? `（共 ${value.total}）` : ''}：`)
    for (const model of value.models) {
      lines.push(modelLine(model))
      if (model.stateMessage !== null) lines.push(`      ${model.stateMessage}`)
    }
    if (value.models.length === 0) lines.push('  （当前没有模型部署）')
  } else {
    const model = value.models[0]
    if (model === undefined) {
      lines.push('（没有返回模型详情）')
    } else {
      lines.push(
        `模型 #${model.id} ${model.name}`,
        `  state=${model.state ?? '?'} readyInstances=${model.readyReplicas ?? '?'} desiredReplicas=${model.replicas ?? '?'} cluster=${model.clusterId ?? '?'}`,
        `  来源: ${model.source ?? '?'} ${model.reference ?? ''}`.trimEnd(),
        `  后端: ${model.backend ?? '?'}${model.backendVersion ? `@${model.backendVersion}` : ''}${model.imageName ? ` image=${model.imageName}` : ''}`,
      )
      if (model.backendParameters.length > 0) lines.push(`  启动参数: ${model.backendParameters.join(' ')}`)
      if (model.stateMessage !== null) lines.push(`  state_message: ${model.stateMessage}`)
      if (model.restartingSince !== null) lines.push(`  重启中（restarting_since）: ${model.restartingSince}`)
      if (model.roleStatus !== null && typeof model.roleStatus === 'object') {
        const roles = Object.entries(model.roleStatus)
          .map(([role, status]) => `${role}${status && typeof status === 'object' ? `(desired=${status.desired ?? '?'},ready=${status.ready ?? '?'})` : ''}`)
          .join(' ')
        if (roles.length > 0) lines.push(`  角色状态: ${roles}`)
      }
      lines.push(`  实例 ${value.instances.length} 个：`)
      for (const instance of value.instances) {
        lines.push(
          `    #${instance.id} ${instance.name ?? '(未命名)'} state=${instance.state ?? '?'} worker=${instance.workerName ?? '?'} port=${instance.port ?? '?'} restart=${instance.restartCount ?? 0}${instance.role ? ` role=${instance.role}` : ''}`,
        )
        if (instance.stateMessage !== null) lines.push(`        ${instance.stateMessage}`)
      }
      if (value.instances.length === 0) lines.push('    （没有实例：可能 replicas=0，或仍在调度）')
    }
  }
  if (value.hint !== null) lines.push('', value.hint)
  return [{ type: 'text', text: lines.join('\n') }]
}

/** Register the models tool. */
export function registerModelsTool(ctx, deps) {
  ctx.tools.register(
    defineTool({
      name: 'gpustack_models',
      description:
        '列出 GPUStack 模型（state/就绪副本/后端/来源）或查看单个模型详情与实例（worker、端口、GPU、重启次数、state_message）。' +
        '响应里的 state 取值 pending|partial|running|error；判定可用看 state=running 且 ready_replicas 达标，不要只看部署请求返回 200。' +
        '注意 ?state= 查询参数是"就绪过滤"（ready|not_ready|stopped），不是模型状态字段；要按模型状态筛选用 modelState（在当前页内客户端过滤）。' +
        '传 modelId 进入详情模式并同时列实例；排障先看这里再看 gpustack_logs。' +
        'action 提供模型侧动作：revisions/revision/delete-revision（回滚前查修订号）、adapters、cache-metrics、dashboard、export、import、spanning-roles。',
      parameters: S.object(
        {
          action: S.string({
            description: '模型侧动作（与 modelId 搭配）；不传则按 modelId 走列表/详情模式。',
            enum: Object.keys(ACTIONS),
          }),
          revision: S.integer({ description: '修订号（revision / delete-revision 需要）。' }),
          fileId: S.integer({ description: '模型文件 id（file/update-file/reset-file/delete-file 需要）。' }),
          query: S.any({ description: '查询参数（files/revisions 等列表动作可用）。' }),
          body: S.any({ description: 'JSON 请求体（export / import / spanning-roles / 文件动作需要）。' }),
          confirm: S.boolean({ description: 'delete-revision 必须为 true。' }),
          modelId: S.integer({ description: '模型 id：提供后返回该模型详情与实例。' }),
          state: S.string({
            description: '服务端就绪过滤 ready|not_ready|stopped（?state= 的语义，与响应里的 state 字段不同）。',
            enum: ['ready', 'not_ready', 'stopped'],
          }),
          modelState: S.string({
            description: '按响应里的模型状态筛选（在当前返回页内客户端过滤）。',
            enum: ['pending', 'partial', 'running', 'error'],
          }),
          clusterId: S.integer({ description: '按集群过滤（仅列表模式）。' }),
          search: S.string({ description: '按模型名模糊搜索（仅列表模式）。' }),
          page: S.integer({ description: '页码，默认 1。' }),
          perPage: S.integer({ description: '每页条数，默认 100，最大 500。' }),
        },
        { additionalProperties: false },
      ),
      output: {
        schema: OUTPUT_SCHEMA,
        render: (_args, value) => render(value),
      },
      async execute(args, exec) {
        const { settings, client } = await deps.context()

        if (args.action !== undefined) {
          const action = ACTIONS[args.action]
          if (action === undefined) {
            throw new GpuStackError('INVALID_ARGS', `未知模型动作：${args.action}`, {
              hint: `可用动作：${Object.keys(ACTIONS).join('、')}。`,
            })
          }
          const needsModel = action.usesModel === true
          if (needsModel && (args.modelId === undefined || args.modelId === null)) {
            throw new GpuStackError('INVALID_ARGS', `动作 ${args.action} 需要 modelId`)
          }
          if (action.usesFile === true && (args.fileId === undefined || args.fileId === null)) {
            throw new GpuStackError('INVALID_ARGS', `动作 ${args.action} 需要 fileId`)
          }
          for (const need of action.needs ?? []) {
            const value = need === 'revision' ? args.revision : args[need]
            if (value === undefined || value === null) {
              throw new GpuStackError('INVALID_ARGS', `动作 ${args.action} 需要 ${need}`)
            }
          }
          if (action.body === true && (args.body === undefined || args.body === null)) {
            throw new GpuStackError('INVALID_ARGS', `动作 ${args.action} 需要 body`)
          }
          if (action.method !== 'GET') {
            requireScope(settings, action.scope ?? 'update')
            if (action.confirm === true && args.confirm !== true) {
              throw new GpuStackError('CONFIRM_REQUIRED', `${action.summary} 需要人工确认`, {
                hint: '先向用户说明影响，确认后传 confirm=true 重试。',
              })
            }
          }
          const path = action
            .path(args.modelId, args.revision)
            .split('${fileId}')
            .join(String(args.fileId))
          const query = args.query !== undefined && args.query !== null ? { ...args.query } : {}
          if (typeof args.page === 'number') query.page = args.page
          if (typeof args.perPage === 'number') query.perPage = Math.min(500, Math.max(1, Math.floor(args.perPage)))
          if (action.redirect === true) {
            const looked = await client.transport.inspectRedirect({
              method: action.method,
              path,
              query,
              signal: exec.signal,
            })
            deps.record('gpustack_models', {
              api: 'management',
              method: action.method,
              path,
              status: looked.status,
              ok: true,
              redirect: looked.location !== null,
            })
            return {
              mode: 'action',
              action: args.action,
              models: [],
              instances: [],
              items: [],
              data: looked.json ?? null,
              text: looked.text ?? null,
              redirectUrl: looked.location,
              total: null,
              status: looked.status,
              message:
                looked.location !== null
                  ? '看板由 Grafana 提供：插件不跟随重定向，地址请在浏览器打开。'
                  : null,
              pagination: null,
              hint: null,
            }
          }
          const response = await client.request({
            method: action.method,
            path,
            query,
            body: args.body,
            allowText: true,
            allowTruncated: true,
            includeText: true,
            signal: exec.signal,
          })
          const json = response.json
          const items =
            json !== null && typeof json === 'object' && Array.isArray(json.items)
              ? json.items
              : Array.isArray(json)
                ? json
                : []
          deps.record('gpustack_models', {
            api: 'management',
            method: action.method,
            path,
            status: response.status,
            ok: true,
          })
          return {
            mode: 'action',
            action: args.action,
            models: [],
            instances: [],
            items,
            data: json !== null && items.length === 0 ? redactValue(json) : null,
            text: json === null ? (response.text ?? '') : null,
            total:
              json !== null && typeof json === 'object' && typeof json.pagination?.total === 'number'
                ? json.pagination.total
                : items.length,
            status: response.status,
            message:
              json !== null && typeof json === 'object' && !Array.isArray(json) && typeof json.message === 'string'
                ? json.message
                : null,
            pagination: null,
            hint: args.action === 'revisions' ? '回滚用 gpustack_model_action action=rollback revision=<n>。' : null,
          }
        }

        if (args.modelId !== undefined) {
          if (!Number.isInteger(args.modelId) || args.modelId <= 0) {
            throw new GpuStackError('INVALID_ARGS', 'modelId 必须是正整数', { hint: '先用列表模式拿真实 id。' })
          }
          const detail = await client.get(`/v2/models/${args.modelId}`, {}, { signal: exec.signal })
          const model = detail.body
          if (model === null || typeof model !== 'object' || Array.isArray(model)) {
            throw new GpuStackError('UNEXPECTED_RESPONSE', `模型 ${args.modelId} 的详情不是对象`, {
              hint: '确认 id 属于当前组织；可用 gpustack_models 重新列出。',
            })
          }
          const listed = await client.list(
            `/v2/models/${args.modelId}/instances`,
            { perPage: 100 },
            { signal: exec.signal },
          )
          deps.record('gpustack_models', { api: 'management', method: 'GET', path: `/v2/models/${args.modelId}`, ok: true })
          return {
            mode: 'detail',
            action: null,
            models: [modelRow(model)],
            instances: listed.items.map(instanceRow),
            items: [],
            data: null,
            text: null,
            redirectUrl: null,
            total: null,
            status: null,
            message: null,
            pagination: null,
            hint:
              model.state === 'running'
                ? null
                : '模型未处于 running：看实例的 state 与 state_message，再用 gpustack_logs 拉日志；需要重新拉起可 gpustack_model_action restart。',
          }
        }

        const page = typeof args.page === 'number' && args.page > 0 ? Math.floor(args.page) : 1
        const perPage =
          typeof args.perPage === 'number' && args.perPage > 0 ? Math.min(500, Math.floor(args.perPage)) : 100
        const listed = await client.list(
          '/v2/models',
          {
            state: args.state,
            cluster_id: args.clusterId,
            search: args.search,
            page,
            perPage,
          },
          { signal: exec.signal },
        )
        let items = listed.items
        let hint = null
        if (args.modelState !== undefined) {
          const before = items.length
          items = items.filter((entry) => entry.state === args.modelState)
          hint = `modelState=${args.modelState} 是在当前返回页（${items.length}/${before} 条）内做的客户端过滤；跨页统计请去掉它或加大 perPage。`
        }
        const pagination = listed.pagination
        deps.record('gpustack_models', { api: 'management', method: 'GET', path: '/v2/models', ok: true })
        return {
          mode: 'list',
          action: null,
          models: items.map(modelRow),
          instances: [],
          items: [],
          data: null,
          text: null,
          redirectUrl: null,
          status: null,
          message: null,
          total:
            args.modelState !== undefined
              ? items.length
              : typeof pagination?.total === 'number'
                ? pagination.total
                : items.length,
          pagination:
            pagination === null
              ? null
              : {
                  page: typeof pagination.page === 'number' ? pagination.page : null,
                  perPage: typeof pagination.perPage === 'number' ? pagination.perPage : null,
                  total: typeof pagination.total === 'number' ? pagination.total : null,
                  totalPage: typeof pagination.totalPage === 'number' ? pagination.totalPage : null,
                },
          hint,
        }
      },
    }),
  )
}
