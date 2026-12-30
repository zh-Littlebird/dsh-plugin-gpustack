/** `gpustack_logs`: fetch serving logs for a model instance. */

import { defineTool } from '../tool.js'
import { S } from '../schema.js'
import { GpuStackError } from '../errors.js'
import { asInteger, asString, clampInteger, truncateKeepingTail } from './common.js'
import { instanceRow } from './rows.js'
import { INSTANCE_ROW_SCHEMA, NULLABLE_INTEGER, NULLABLE_STRING } from './schemas.js'
import { filterLogText } from '../log-query.js'

const CANDIDATE_SCHEMA = S.object(
  {
    id: S.integer({ required: true }),
    name: NULLABLE_STRING,
    state: NULLABLE_STRING,
  },
  { additionalProperties: false },
)

const OUTPUT_SCHEMA = S.object(
  {
    instanceId: S.integer({ required: true }),
    modelId: NULLABLE_INTEGER,
    modelName: NULLABLE_STRING,
    instance: S.oneOf([INSTANCE_ROW_SCHEMA, S.null()]),
    previous: S.boolean({ required: true }),
    text: S.string({ required: true }),
    lines: S.integer({ required: true }),
    chars: S.integer({ required: true }),
    truncated: S.boolean({ required: true }),
    candidates: S.array(CANDIDATE_SCHEMA, { required: true }),
    errorSummary: S.any({ description: '错误摘要：错误行数、错误类别（含样例行/建议）与 topError。' }),
    filtered: S.boolean({ required: true }),
    matchedLines: NULLABLE_INTEGER,
    hint: NULLABLE_STRING,
  },
  { additionalProperties: false },
)

function render(value) {
  const header = [
    `实例 #${value.instanceId}${value.instance ? ` ${value.instance.name ?? ''}` : ''} 日志` +
      `${value.previous ? '（上一次重启前）' : ''}`,
    `  模型: ${value.modelName ?? '?'}#${value.modelId ?? '?'}  state=${value.instance?.state ?? '?'} worker=${value.instance?.workerName ?? '?'} port=${value.instance?.port ?? '?'}`,
    `  行数: ${value.lines}  字符: ${value.chars}${value.truncated ? '（已按 maxChars 截断）' : ''}`,
  ]
  if (value.filtered) {
    header.push(`  过滤后匹配 ${value.matchedLines ?? 0} 行（只显示所需匹配与上下文；行号为原始日志行号）`)
  }
  const body =
    value.text.length > 0
      ? value.text
      : value.filtered
        ? '（过滤未命中；可提高 tail 到 -1 或放宽 pattern/level/时间条件）'
        : '（日志为空：实例可能刚启动，或 previous=true 时还没有上一轮日志）'
  const lines = [...header, '', body]
  if (value.errorSummary?.hasErrors === true) {
    lines.push('', `错误摘要：检测到 ${value.errorSummary.errorLineCount} 个错误行`)
    for (const category of value.errorSummary.categories ?? []) {
      lines.push(`  - ${category.label} [${category.code}] ×${category.count}（行 ${category.firstLine}-${category.lastLine}）：${category.sample}`)
      if (category.hint) lines.push(`    建议：${category.hint}`)
    }
    if (value.errorSummary.topError) {
      lines.push(`  关键错误（行 ${value.errorSummary.topError.line}）：${value.errorSummary.topError.text}`)
    }
  }
  if (value.candidates.length > 1) {
    lines.push('', `同一模型还有其它实例：${value.candidates.map((entry) => `#${entry.id}(${entry.state ?? '?'})`).join(' ')}`)
  }
  if (value.hint !== null) lines.push('', value.hint)
  return [{ type: 'text', text: lines.join('\n') }]
}

/** Resolve one instance for a model: running first, otherwise the first one. */
async function resolveInstance(client, args, signal) {
  if (args.instanceId !== undefined) {
    const detail = await client.get(`/v2/model-instances/${args.instanceId}`, {}, { signal })
    return { instance: detail.body, candidates: [] }
  }
  const listed = await client.list(`/v2/models/${args.modelId}/instances`, { perPage: 100 }, { signal })
  const candidates = listed.items
  if (candidates.length === 0) {
    throw new GpuStackError('NO_INSTANCE', `模型 ${args.modelId} 当前没有实例`, {
      hint: '该模型可能 replicas=0 或尚未调度出实例；先 gpustack_models modelId 查看状态与 state_message。',
    })
  }
  const running = candidates.find((entry) => entry.state === 'running')
  return { instance: running ?? candidates[0], candidates }
}

/** Register the logs tool. */
export function registerLogsTool(ctx, deps) {
  ctx.tools.register(
    defineTool({
      name: 'gpustack_logs',
      description:
        '拉取模型实例的服务日志（GET /v2/model-instances/{id}/logs，返回 text/plain）。' +
        '给 instanceId 直接取该实例；只给 modelId 时自动选 running 实例并列出其它候选。' +
        'tail 取末尾 N 行（默认 200）；previous=true 看上一次重启前的日志（重启后排查启动失败常用）；' +
        'offset+limit 分段读取，与 tail 互斥。多 worker 分布式实例可用 workerId 指定。' +
        '日志可能含 token 与内网地址，转述给用户时要截断并脱敏。' +
        '可先过滤再返回：pattern/grep（正则或 literal 字面量）、level=ERROR|WARN、since/until 时间、lastN 最后 N 条、context 上下文行、maxMatches 上限；' +
        '过滤在已读取的 tail 上客户端执行（过滤时默认 tail=5000）。errorSummary 会直接给出 ValueError/KV cache/OOM/Traceback 等关键错误与建议。',
      parameters: S.object(
        {
          instanceId: S.integer({ description: '模型实例 id（优先使用）。' }),
          modelId: S.integer({ description: '模型 id：未给 instanceId 时用它自动定位实例。' }),
          tail: S.integer({ description: '末尾行数，默认 200；-1 表示全部（可能很大）。' }),
          previous: S.boolean({ description: '是否取上一次重启前的日志。' }),
          workerId: S.integer({ description: '多 worker 分布式实例时指定 worker。' }),
          containerName: S.string({ description: '指定容器名。' }),
          offset: S.integer({ description: '分段读取的起始行（与 limit 搭配，不能和 tail 同用）。' }),
          limit: S.integer({ description: '分段读取的行数（与 offset 搭配）。' }),
          maxChars: S.integer({ description: '返回给模型的最大字符数，默认 20000，最大 60000。' }),
          pattern: S.string({
            description:
              '只返回匹配该正则表达式的行（默认不区分大小写，literal=true 时按字面量）；会附带 context 行上下文。',
          }),
          grep: S.string({ description: 'pattern 的别名（grep 风格）。与 pattern 不能同时提供。' }),
          literal: S.boolean({ description: 'pattern/grep 按字面量匹配，不解释为正则。' }),
          caseSensitive: S.boolean({ description: 'pattern/grep 是否区分大小写（默认 false）。' }),
          level: S.string({ description: '只保留错误或警告级别日志（ERROR / WARN）。', enum: ['ERROR', 'WARN'] }),
          since: S.string({ description: '只保留该时间之后的日志，ISO 或本地时间（行内时间戳无法解析时沿用上一行时间）。' }),
          until: S.string({ description: '只保留该时间之前的日志。' }),
          lastN: S.integer({ description: '只保留最后 N 条匹配（在 pattern/level/time 过滤之后）。' }),
          context: S.integer({ description: '每个匹配附带的前后上下文行数，默认 1，最大 20。' }),
          maxMatches: S.integer({ description: '最多显示多少条匹配，默认 200，最大 1000；优先保留末尾的匹配。' }),
        },
        { additionalProperties: false },
      ),
      output: {
        schema: OUTPUT_SCHEMA,
        render: (_args, value) => render(value),
      },
      async execute(args, exec) {
        if (args.instanceId === undefined && args.modelId === undefined) {
          throw new GpuStackError('INVALID_ARGS', '需要 instanceId 或 modelId', {
            hint: '先用 gpustack_models 拿模型 id，再拉日志。',
          })
        }
        const { client } = await deps.context()
        const { instance, candidates } = await resolveInstance(client, args, exec.signal)
        if (instance === null || typeof instance !== 'object' || Array.isArray(instance)) {
          throw new GpuStackError('UNEXPECTED_RESPONSE', '实例详情不是对象', { hint: '确认 instanceId 是否存在。' })
        }
        const instanceId = asInteger(instance.id) ?? args.instanceId ?? args.modelId

        if (args.pattern !== undefined && args.grep !== undefined) {
          throw new GpuStackError('INVALID_ARGS', 'pattern 与 grep 不能同时提供', {
            hint: 'pattern 支持正则；grep 是它的别名。只传其中一个。',
          })
        }
        const filtering =
          args.pattern !== undefined ||
          args.grep !== undefined ||
          args.level !== undefined ||
          args.since !== undefined ||
          args.until !== undefined ||
          args.lastN !== undefined ||
          args.context !== undefined ||
          args.maxMatches !== undefined
        const query = {}
        const segment = args.offset !== undefined || args.limit !== undefined
        if (segment) {
          if (args.offset !== undefined) query.offset = Math.max(0, Math.floor(args.offset))
          if (args.limit !== undefined) query.limit = clampInteger(args.limit, 1000, 1, 10_000)
        } else {
          // A filter is client-side. Fetch a wider tail by default so a
          // "grep ERROR" does not miss the error merely because it occurred
          // before the last 200 lines.
          query.tail = args.tail === undefined ? (filtering ? 5_000 : 200) : clampInteger(args.tail, filtering ? 5_000 : 200, -1, 20_000)
        }
        if (args.previous !== undefined) query.previous = args.previous
        if (args.workerId !== undefined) query.worker_id = args.workerId
        if (args.containerName !== undefined) query.container_name = args.containerName

        const result = await client.text(`/v2/model-instances/${instanceId}/logs`, query, { signal: exec.signal })
        const raw = typeof result.text === 'string' ? result.text : ''
        const maxChars = clampInteger(args.maxChars, 20_000, 1_000, 60_000)
        const queried = filterLogText(raw, {
          pattern: args.pattern,
          grep: args.grep,
          literal: args.literal,
          caseSensitive: args.caseSensitive,
          level: args.level,
          since: args.since,
          until: args.until,
          lastN: args.lastN,
          context: args.context,
          maxMatches: args.maxMatches,
        })
        const filteredText = queried.text
        const text = truncateKeepingTail(filteredText, maxChars)
        const textTruncated = filteredText.length > maxChars

        deps.record('gpustack_logs', {
          api: 'management',
          method: 'GET',
          path: `/v2/model-instances/${instanceId}/logs`,
          status: result.status,
          ok: result.ok,
          durationMs: result.durationMs,
        })

        let hint = null
        if (raw.length === 0) {
          hint = args.previous === true ? '没有上一轮日志：该实例可能尚未重启过，或已清理。' : '日志为空：实例刚启动时可能还没有输出，可稍后重试。'
        } else if (queried.active && queried.matchedCount === 0) {
          hint = `过滤条件未命中（在已读取的 ${queried.totalLines} 行中）。可提高 tail（-1 表示全部）、放宽 pattern，或去掉 since/until/level。`
        } else if (queried.active && queried.omittedMatches > 0) {
          hint = `共匹配 ${queried.matchedCount} 行，显示最后 ${queried.shownMatches} 行（省略 ${queried.omittedMatches} 行）；可用 lastN/maxMatches 调整。`
        } else if (textTruncated) {
          hint = `过滤结果有 ${filteredText.length} 字符，已按 maxChars=${maxChars} 截断并保留末尾最新日志；可提高 maxChars 或缩小 tail/过滤范围。`
        } else if (queried.summary?.hasErrors === true && queried.summary.hint) {
          hint = queried.summary.hint
        } else if (queried.totalLines >= 1_000) {
          hint = '日志行数较多：可用 pattern/level/since/until 过滤，只需传给模型匹配行和少量上下文。'
        }

        return {
          instanceId,
          modelId: asInteger(instance.model_id) ?? args.modelId ?? null,
          modelName: asString(instance.model_name),
          instance: instanceRow(instance),
          previous: args.previous === true,
          text,
          lines: raw.length === 0 ? 0 : raw.replace(/\r?\n$/, '').split('\n').length,
          chars: raw.length,
          truncated: textTruncated,
          filtered: queried.active,
          matchedLines: queried.active ? queried.matchedCount : null,
          errorSummary: queried.summary,
          candidates: candidates.slice(0, 20).map((entry) => ({
            id: asInteger(entry.id) ?? 0,
            name: asString(entry.name),
            state: asString(entry.state),
          })),
          hint,
        }
      },
    }),
  )
}
