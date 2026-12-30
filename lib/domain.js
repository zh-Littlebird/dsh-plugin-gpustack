/**
 * Spec-driven "domain" tool.
 *
 * One tool per capability domain (routes, providers, cache, cluster, …) with a
 * single `action` enum. Each action maps to one GPUStack endpoint: method, path
 * template, permission scope, confirm requirement, and whether the response is
 * text or a binary attachment. This keeps the tool catalogue small (one entry
 * per domain instead of one per endpoint) while still giving the model a
 * validated verb list, required-parameter checks, permission enforcement, and a
 * readable rendering instead of raw JSON.
 *
 * Actions are declarative on purpose: the OpenAPI surface changes with every
 * release, and a data table is far cheaper to review and amend than bespoke
 * code per endpoint.
 */

import { join } from 'node:path'
import { defineTool } from './tool.js'
import { S } from './schema.js'
import { GpuStackError } from './errors.js'
import { requireScope, SCOPE_LABELS } from './permissions.js'
import { redactValue } from './redact.js'
import { truncateText } from './tools/common.js'
import { NULLABLE_INTEGER, NULLABLE_STRING } from './tools/schemas.js'

const OUTPUT_SCHEMA = S.object(
  {
    ok: S.boolean({ required: true }),
    action: S.string({ required: true }),
    method: S.string({ required: true }),
    path: S.string({ required: true }),
    status: NULLABLE_INTEGER,
    items: S.oneOf([S.array(S.any()), S.null()]),
    count: NULLABLE_INTEGER,
    data: S.any(),
    text: NULLABLE_STRING,
    filePath: NULLABLE_STRING,
    bytes: NULLABLE_INTEGER,
    contentType: NULLABLE_STRING,
    redirectUrl: NULLABLE_STRING,
    truncated: S.boolean({ required: true }),
    message: NULLABLE_STRING,
    durationMs: S.integer({ required: true }),
  },
  { additionalProperties: false },
)

/**
 * Build the parameter schema. Every domain tool shares the same parameter
 * vocabulary so the model does not have to relearn it per tool:
 * `id`/`subId`/`key`/`revision` fill `${...}` slots in the action path.
 */
function parameters(actionKeys, hints) {
  return S.object(
    {
      action: S.string({
        required: true,
        enum: actionKeys,
        description: `动作：${hints}`,
      }),
      id: S.oneOf([S.integer(), S.string()], {
        description: '路径里的主资源 id；instance-logs / delete-instance 可直接传缓存实例 id',
      }),
      key: S.string({ description: '字符串标识（类型名、OTA kind、backend 名等）' }),
      subId: S.oneOf([S.integer(), S.string()], {
        description: '子资源 id（缓存实例 id、路由目标 id 等）；动作路径含 subId 时必填',
      }),
      revision: S.integer({ description: '模型修订号' }),
      tail: S.oneOf([S.integer(), S.string()], {
        description:
          '日志末尾行数（整数，用于 service-logs / instance-logs；-1 表示不限制）或 provider-proxy 的尾路径（字符串，允许含 /）',
      }),
      query: S.any({ description: '查询参数对象，如 {"page":1,"perPage":50}' }),
      body: S.any({ description: 'JSON 请求体（对象或数组）；动作说明里标了 body 的才需要' }),
      page: S.integer({ description: '页码，合并进 query' }),
      perPage: S.integer({ description: '每页条数，合并进 query（最大 500）' }),
      confirm: S.boolean({ description: '破坏性或敏感动作必须为 true' }),
      maxBytes: S.integer({ description: '本次响应读取上限（字节），不超过插件 maxResponseBytes' }),
      timeoutMs: S.integer({ description: '请求超时（毫秒）' }),
    },
    { additionalProperties: false },
  )
}

function describe(spec) {
  const actions = Object.entries(spec.actions)
    .map(([key, action]) => {
      const flags = []
      if (action.method !== 'GET') flags.push('写')
      if (action.confirm === true) flags.push('需 confirm')
      if (action.text === true) flags.push('文本')
      if (action.binary === true) flags.push('二进制')
      if (action.body === true) flags.push('需 body')
      const marker = flags.length > 0 ? `〔${flags.join('／')}〕` : ''
      return `${key}=${action.summary}${marker}`
    })
    .join('；')
  return (
    `${spec.title}（${spec.name}）：${spec.intro}` +
    `动作：${actions}。` +
    '写动作受操作权限分类控制（默认 update，DELETE 走 delete），破坏性/敏感动作还要 confirm=true；' +
    '未收录的端点用 gpustack_request。'
  )
}

function resolvePath(template, args, actionKey) {
  const values = { id: args.id, key: args.key, subId: args.subId, revision: args.revision, tail: args.tail }
  let path = template
  for (const token of ['id', 'key', 'subId', 'revision', 'tail']) {
    const marker = `\${${token}}`
    if (!path.includes(marker)) continue
    const value = values[token]
    if (value === undefined || value === null || value === '') {
      const label =
        token === 'id'
          ? 'id'
          : token === 'subId'
            ? 'subId'
            : token === 'key'
              ? 'key'
              : token === 'revision'
                ? 'revision'
                : 'tail'
      throw new GpuStackError('INVALID_ARGS', `动作 ${actionKey} 需要参数 ${label}`, {
        hint: `请在调用里传入 ${label}；动作说明见工具描述。`,
      })
    }
    const encoded =
      token === 'tail'
        ? String(value)
            .split('/')
            .filter((segment) => segment.length > 0)
            .map((segment) => encodeURIComponent(segment))
            .join('/')
        : encodeURIComponent(String(value))
    path = path.split(marker).join(encoded)
  }
  return path
}

function buildQuery(args, action) {
  const query = args.query !== undefined && args.query !== null ? { ...args.query } : {}
  for (const [wire, argName] of Object.entries(action?.queryFrom ?? {})) {
    if (args[argName] !== undefined && args[argName] !== null && query[wire] === undefined) {
      query[wire] = args[argName]
    }
  }
  if (typeof args.page === 'number') query.page = args.page
  if (typeof args.perPage === 'number') query.perPage = Math.min(500, Math.max(1, Math.floor(args.perPage)))
  return query
}

/** `tail` is overloaded: a log line count for text log actions, a path segment for provider-proxy. */
function actionUsesPathTail(action) {
  return typeof action.path === 'string' && action.path.includes('${tail}')
}

function tailLines(value) {
  if (typeof value === 'number' && Number.isInteger(value)) return value
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number(value.trim())
  return null
}

/**
 * Route `tail` to the right place. Log actions take a line count and send it as
 * the `tail` query parameter; provider-proxy actions interpolate it into the
 * path (handled by resolvePath). Everything else rejects it instead of silently
 * dropping a parameter the caller believes took effect.
 */
function applyTail(action, args, query) {
  if (args.tail === undefined || args.tail === null) return
  if (actionUsesPathTail(action)) {
    if (typeof args.tail !== 'string' && typeof args.tail !== 'number') {
      throw new GpuStackError('INVALID_ARGS', 'provider-proxy 的 tail 必须是尾路径字符串', {
        hint: '例如 tail="models" 或 tail="v1/models"。',
      })
    }
    return
  }
  if (action.text !== true) {
    throw new GpuStackError('INVALID_ARGS', `动作 ${args.action} 不接受 tail 参数`, {
      hint: '只有日志类动作（service-logs / instance-logs）用 tail 取末尾行数；其它动作请把参数放进 query。',
    })
  }
  const lines = tailLines(args.tail)
  if (lines === null) {
    throw new GpuStackError('INVALID_ARGS', `tail 必须是整数行数（当前值：${JSON.stringify(args.tail)}）`, {
      hint: '例如 tail=100 取末尾 100 行；tail=-1 表示不限制。',
    })
  }
  query.tail = lines === -1 ? -1 : Math.min(20_000, Math.max(1, lines))
}

/**
 * Cache instance endpoints (`/v2/cache-services/{id}/instances/{subId}/…`) need
 * both the cache service id and the instance id. Callers naturally have only the
 * instance id (from the `instances` list), so resolve the owning service id with
 * one lookup and accept that form as well.
 */
async function resolveCacheInstanceArgs(transport, args, actionKey, signal) {
  if (args.subId !== undefined && args.subId !== null && args.subId !== '') return args
  if (args.id === undefined || args.id === null || args.id === '') return args
  let response
  try {
    response = await transport.request({
      api: 'management',
      method: 'GET',
      path: `/v2/cache-service-instances/${encodeURIComponent(String(args.id))}`,
      maxBytes: 256 * 1024,
      signal,
    })
  } catch (error) {
    if (error !== null && typeof error === 'object' && error.status === 404) {
      throw new GpuStackError('INVALID_ARGS', `id=${args.id} 不是缓存实例 id（/v2/cache-service-instances/${args.id} 返回 404）`, {
        hint: `${actionKey} 传 id=缓存实例 id；若已知的是缓存服务 id，请同时传 subId=缓存实例 id，或改用 service-logs。`,
        cause: error,
      })
    }
    throw error
  }
  const body = response.json
  const serviceId = body !== null && typeof body === 'object' ? body.cache_service_id : null
  if (typeof serviceId !== 'number' || !Number.isInteger(serviceId)) {
    throw new GpuStackError('INVALID_ARGS', `缓存实例 ${args.id} 的响应里没有 cache_service_id`, {
      hint: `${actionKey} 传 id=缓存实例 id；若已知的是缓存服务 id，请同时传 subId=缓存实例 id。`,
    })
  }
  return { ...args, id: serviceId, subId: args.id }
}


function compact(value, limit = 600) {
  let text
  try {
    text = JSON.stringify(redactValue(value))
  } catch {
    text = String(value)
  }
  if (text === undefined) return 'null'
  return truncateText(text, limit)
}

/** Fields worth showing for any list row; everything else stays in the raw API. */
const SUMMARY_KEYS = [
  'id',
  'name',
  'model_id',
  'model_name',
  'instance_name',
  'state',
  'state_message',
  'worker_id',
  'worker_name',
  'cluster_id',
  'replicas',
  'ready_replicas',
  'access_policy',
  'targets',
  'ready_targets',
  'provider_name',
  'version',
  'is_default',
  'enabled',
  'scope',
  'masked_value',
  'type',
  'size',
  'created_at',
]

function summarize(item) {
  if (item === null || typeof item !== 'object' || Array.isArray(item)) return compact(item, 200)
  const parts = []
  for (const key of SUMMARY_KEYS) {
    if (!Object.hasOwn(item, key)) continue
    const value = item[key]
    if (value === null || value === undefined || value === '') continue
    if (typeof value === 'object') continue
    parts.push(`${key}=${value}`)
  }
  if (parts.length === 0) return compact(item, 400)
  return truncateText(parts.join(' '), 600)
}

function renderValue(spec, value) {
  const lines = [
    `${spec.label}·${value.action} ${value.method} ${value.path} -> HTTP ${value.status ?? '无'} ${value.ok ? '成功' : '失败'}`,
  ]
  if (value.filePath !== null && value.filePath !== undefined) {
    const size = typeof value.bytes === 'number' ? `${value.bytes} 字节` : '大小未知'
    lines.push(`已保存：${value.filePath}（${size}${value.contentType ? `，${value.contentType}` : ''}）`)
  }
  if (value.message !== null && value.message !== undefined) lines.push(`消息：${value.message}`)
  if (value.redirectUrl !== null && value.redirectUrl !== undefined) {
    lines.push(`看板地址：${value.redirectUrl}`)
    lines.push('（该地址由服务端 302 指向 Grafana；插件不跟随重定向，请在浏览器打开。）')
  }
  if (value.text !== null && value.text !== undefined) {
    lines.push('响应文本：', truncateText(value.text, 8_000))
  }
  if (Array.isArray(value.items)) {
    lines.push(`共 ${value.count ?? value.items.length} 条：`)
    const shown = value.items.slice(0, 15)
    for (const item of shown) lines.push(`  ${summarize(item)}`)
    if (value.items.length > shown.length) {
      lines.push(`  …还有 ${value.items.length - shown.length} 条未显示；用 query 过滤或用 gpustack_request 取原文。`)
    }
  } else if (value.data !== null && value.data !== undefined) {
    lines.push('响应：', compact(value.data, 6_000))
  }
  if (value.truncated === true) lines.push('注意：响应超过 maxBytes，已截断，不能当作完整结果。')
  lines.push(`耗时：${value.durationMs} ms`)
  return [{ type: 'text', text: lines.join('\n') }]
}

/** Timestamped base name for downloaded attachments. */
function downloadBaseName(action) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  return `${action}-${stamp}`
}

/**
 * Register one domain tool.
 *
 * @param {any} ctx harness context with `tools.register`
 * @param {{context: () => Promise<{settings: any, transport: any}>, record: (tool: string, entry: any) => void}} deps
 * @param {{
 *   name: string, title: string, label: string, intro: string,
 *   actions: Record<string, {
 *     method: string, path: string, summary: string,
 *     scope?: string, confirm?: boolean, text?: boolean, binary?: boolean, body?: boolean
 *   }>
 * }} spec
 */
export function registerDomainTool(ctx, deps, spec) {
  const actionKeys = Object.keys(spec.actions)
  ctx.tools.register(
    defineTool({
      name: spec.name,
      description: describe(spec),
      parameters: parameters(actionKeys, actionKeys.join(' / ')),
      output: {
        schema: OUTPUT_SCHEMA,
        render: (_args, value) => renderValue(spec, value),
      },
      async execute(args, exec) {
        const action = spec.actions[args.action]
        if (action === undefined) {
          throw new GpuStackError('INVALID_ARGS', `未知动作：${args.action}`, {
            hint: `可用动作：${actionKeys.join('、')}。`,
          })
        }
        const { settings, transport } = await deps.context()
        const method = String(action.method).toUpperCase()
        const pathArgs =
          action.instanceScoped === true
            ? await resolveCacheInstanceArgs(transport, args, args.action, exec.signal)
            : args
        const path = resolvePath(action.path, pathArgs, args.action)
        const writing = method !== 'GET'

        if (writing) {
          const scope = action.scope ?? (method === 'DELETE' ? 'delete' : 'update')
          requireScope(settings, scope)
          if ((action.confirm === true || method === 'DELETE') && args.confirm !== true) {
            throw new GpuStackError('CONFIRM_REQUIRED', `${method} ${path} 需要人工确认`, {
              hint: `这是${SCOPE_LABELS[scope] ?? scope}类操作（${action.summary}）：先向用户说明目标与影响，确认后传 confirm=true 重试。`,
            })
          }
        }
        if (action.body === true && (args.body === undefined || args.body === null)) {
          throw new GpuStackError('INVALID_ARGS', `动作 ${args.action} 需要 body`, {
            hint: 'body 必须是 JSON 对象或数组，字段名来自对应 OpenAPI 模型（如 ModelRouteCreate）。',
          })
        }
        if (args.body !== undefined && args.body !== null && typeof args.body !== 'object') {
          throw new GpuStackError('INVALID_ARGS', 'body 必须是 JSON 对象或数组', {
            hint: 'GPUSTACK 的 multipart 上传不在域工具范围内，用 gpustack_chat 的文件型模式。',
          })
        }

        const maxBytes =
          typeof args.maxBytes === 'number' && args.maxBytes > 0
            ? Math.min(settings.config.maxResponseBytes, Math.max(1_024, Math.floor(args.maxBytes)))
            : undefined
        const query = buildQuery(args, action)
        applyTail(action, args, query)
        const startedAt = Date.now()

        if (action.redirect === true) {
          const result = await transport.inspectRedirect({
            api: 'management',
            method,
            path,
            query,
            maxBytes,
            signal: exec.signal,
            timeoutMs: args.timeoutMs,
          })
          deps.record(spec.name, {
            api: 'management',
            method,
            path,
            status: result.status,
            ok: true,
            redirect: result.location !== null,
          })
          return {
            ok: true,
            action: args.action,
            method,
            path,
            status: result.status,
            items: null,
            count: null,
            data: result.json ?? null,
            text: result.text ?? null,
            filePath: null,
            bytes: null,
            contentType: result.contentType || null,
            redirectUrl: result.location,
            truncated: result.truncated ?? false,
            message:
              result.location !== null
                ? '看板由 Grafana 提供：插件不跟随重定向（避免 Key 外发），地址供用户在浏览器打开。'
                : null,
            durationMs: result.durationMs,
          }
        }

        if (action.binary === true) {
          const result = await transport.download(
            {
              api: 'management',
              method,
              path,
              query,
              signal: exec.signal,
              timeoutMs: args.timeoutMs,
            },
            {
              dir: join(settings.dataDir, 'downloads'),
              fileName: downloadBaseName(args.action),
              extensionFromContentType: true,
              maxBytes: maxBytes ?? settings.config.maxResponseBytes,
            },
          )
          deps.record(spec.name, {
            api: 'management',
            method,
            path,
            status: result.status,
            ok: true,
            binary: true,
            bytes: result.bytes,
            durationMs: result.durationMs,
          })
          return {
            ok: true,
            action: args.action,
            method,
            path,
            status: result.status,
            items: null,
            count: null,
            data: null,
            text: null,
            filePath: result.filePath,
            bytes: result.bytes,
            contentType: result.contentType || null,
            truncated: result.truncated,
            message: null,
            durationMs: result.durationMs,
          }
        }

        const response = await transport.request({
          api: 'management',
          method,
          path,
          query,
          body: args.body,
          allowText: action.text === true,
          allowTruncated: true,
          includeText: action.text === true,
          maxBytes,
          signal: exec.signal,
          timeoutMs: args.timeoutMs,
        })

        const json = response.json
        const items =
          json !== null && typeof json === 'object' && Array.isArray(json.items)
            ? json.items
            : Array.isArray(json)
              ? json
              : null
        const total =
          json !== null && typeof json === 'object' && json.pagination !== null && typeof json.pagination === 'object'
            ? typeof json.pagination.total === 'number'
              ? json.pagination.total
              : null
            : null
        const message =
          json !== null && typeof json === 'object' && !Array.isArray(json) && typeof json.message === 'string'
            ? json.message
            : null
        const ok = !response.truncated && response.status >= 200 && response.status < 300

        deps.record(spec.name, {
          api: 'management',
          method,
          path,
          status: response.status,
          ok,
          durationMs: response.durationMs,
        })

        return {
          ok,
          action: args.action,
          method,
          path,
          status: response.status,
          items,
          count: items === null ? null : (total ?? items.length),
          data: json !== null && items === null ? redactValue(json) : null,
          text: json === null ? truncateText(response.text ?? '', 20_000) : null,
          filePath: null,
          bytes: null,
          contentType: response.contentType || null,
          truncated: response.truncated,
          message,
          durationMs: response.durationMs ?? Date.now() - startedAt,
        }
      },
    }),
  )
}
