/** `gpustack_benchmark`: GPUStack benchmark runs (list/get/results/logs/create/stop/delete). */

import { defineTool } from '../tool.js'
import { S } from '../schema.js'
import { GpuStackError } from '../errors.js'
import { requireScope } from '../permissions.js'
import {
  BENCHMARK_LOAD_TYPES,
  BENCHMARK_STATES,
  BENCHMARK_TARGET_MODES,
  benchmarkDetail,
  benchmarkMetrics,
  benchmarkRow,
  buildBenchmarkBody,
  isTerminalState,
  logText,
  resultRows,
} from '../benchmark.js'
import { clampInteger, renderJson, truncateText } from './common.js'
import {
  NULLABLE_INTEGER,
  NULLABLE_NUMBER,
  NULLABLE_STRING,
  PAGINATION_SCHEMA,
} from './schemas.js'

const BENCHMARK_ROW_SCHEMA = S.object(
  {
    id: NULLABLE_INTEGER,
    name: NULLABLE_STRING,
    state: NULLABLE_STRING,
    stateMessage: NULLABLE_STRING,
    progress: NULLABLE_NUMBER,
    modelName: NULLABLE_STRING,
    modelInstanceName: NULLABLE_STRING,
    targetMode: NULLABLE_STRING,
    profile: NULLABLE_STRING,
    loadType: NULLABLE_STRING,
    requestRate: NULLABLE_INTEGER,
    datasetInputTokens: NULLABLE_INTEGER,
    datasetOutputTokens: NULLABLE_INTEGER,
    requestTotal: NULLABLE_INTEGER,
    requestSuccessful: NULLABLE_INTEGER,
    requestErrored: NULLABLE_INTEGER,
    ttftMeanMs: NULLABLE_NUMBER,
    ttftP95Ms: NULLABLE_NUMBER,
    tpotMeanMs: NULLABLE_NUMBER,
    tpotP95Ms: NULLABLE_NUMBER,
    latencyMeanMs: NULLABLE_NUMBER,
    latencyP95Ms: NULLABLE_NUMBER,
    rpsMean: NULLABLE_NUMBER,
    tokensPerSecondMean: NULLABLE_NUMBER,
    workerId: NULLABLE_INTEGER,
    clusterId: NULLABLE_INTEGER,
    createdAt: NULLABLE_STRING,
    updatedAt: NULLABLE_STRING,
  },
  { additionalProperties: false },
)

const OUTPUT_SCHEMA = S.object(
  {
    mode: S.string({
      required: true,
      enum: [
        'list',
        'get',
        'metrics',
        'results',
        'logs',
        'create',
        'stop',
        'delete',
        'profiles',
        'dashboard',
        'export',
        'update',
        'metrics-report',
        'results-report',
      ],
    }),
    benchmarks: S.array(BENCHMARK_ROW_SCHEMA, { required: true }),
    detail: S.any({ description: '单个压测的完整配置与指标；仅 get 模式返回（不含 snapshot）。' }),
    metrics: S.any({ description: '均值/分位指标；get 与 metrics 模式返回。' }),
    results: S.array(S.any(), { required: true, description: '每个 (输入长度, 速率) 网格点的实测结果；仅 results 模式返回。' }),
    logs: NULLABLE_STRING,
    logsTruncated: S.boolean({ required: true }),
    profiles: S.any({ description: '默认基准配置；仅 profiles 模式返回。' }),
    text: S.oneOf([S.string(), S.null()], { description: 'text/plain 响应（dashboard/export 用）。' }),
    redirectUrl: S.oneOf([S.string(), S.null()], { description: '看板类端点的 302 目标（Grafana 地址）。' }),
    status: S.oneOf([S.integer(), S.null()]),
    pagination: S.oneOf([PAGINATION_SCHEMA, S.null()]),
    deleted: S.boolean({ required: true }),
    message: NULLABLE_STRING,
    hint: NULLABLE_STRING,
  },
  { additionalProperties: false },
)

function metricParts(row) {
  const parts = []
  if (row.ttftMeanMs !== null) parts.push(`TTFT ${Math.round(row.ttftMeanMs)}ms`)
  if (row.tpotMeanMs !== null) parts.push(`TPOT ${row.tpotMeanMs.toFixed(1)}ms`)
  if (row.latencyMeanMs !== null) parts.push(`延迟 ${Math.round(row.latencyMeanMs)}ms`)
  if (row.rpsMean !== null) parts.push(`RPS ${row.rpsMean.toFixed(2)}`)
  if (row.tokensPerSecondMean !== null) parts.push(`吞吐 ${Math.round(row.tokensPerSecondMean)} tok/s`)
  if (row.requestTotal !== null) parts.push(`请求 ${row.requestSuccessful ?? '?'}/${row.requestTotal}`)
  return parts
}

function rowLine(row) {
  const head = `#${row.id ?? '?'} ${row.name ?? '（未命名）'} [${row.state ?? '?'}]`
  const progress = row.progress !== null ? ` ${Math.round(row.progress * (row.progress <= 1 ? 100 : 1))}%` : ''
  const target = row.modelInstanceName ?? row.modelName ?? row.targetMode ?? ''
  const config = [
    target === null || target === '' ? null : target,
    row.loadType === null ? null : `load=${row.loadType}`,
    row.requestRate === null ? null : `rate=${row.requestRate}`,
    row.datasetInputTokens !== null ? `in=${row.datasetInputTokens}` : null,
    row.datasetOutputTokens !== null ? `out=${row.datasetOutputTokens}` : null,
  ]
    .filter((entry) => entry !== null)
    .join(' ')
  const metrics = metricParts(row).join('  ')
  return `  - ${head}${progress}${config.length > 0 ? `  ${config}` : ''}${metrics.length > 0 ? `\n    ${metrics}` : ''}`
}

function render(value) {
  const lines = []
  if (value.mode === 'list') {
    lines.push(`基准测试 ${value.benchmarks.length} 个`)
    if (value.benchmarks.length === 0) lines.push('  （没有匹配的压测记录）')
    for (const row of value.benchmarks) lines.push(rowLine(row))
    if (value.pagination !== null && value.pagination.total !== null) {
      lines.push(`  合计 ${value.pagination.total} 条，第 ${value.pagination.page ?? '?'} 页`)
    }
  } else if (value.mode === 'get' || value.mode === 'metrics') {
    const row = value.benchmarks[0]
    if (row !== undefined) lines.push(`压测 #${row.id} ${row.name} [${row.state}]`)
    if (value.detail !== null && value.detail !== undefined) {
      const detail = value.detail
      lines.push(
        `  目标 ${detail.modelInstanceName ?? detail.modelName ?? detail.targetMode} · profile=${detail.profile ?? '自定义'} · load=${detail.loadType ?? '?'} · rate=${detail.requestRate ?? '?'}`,
      )
      if (detail.progress !== null) lines.push(`  进度：${Math.round(detail.progress * (detail.progress <= 1 ? 100 : 1))}%`)
      if (detail.stateMessage) lines.push(`  状态信息：${detail.stateMessage}`)
      lines.push(
        `  数据集：input=${detail.datasetInputTokens ?? '?'} output=${detail.datasetOutputTokens ?? '?'} seed=${detail.datasetSeed ?? '?'}`,
      )
      lines.push(`  时间：创建 ${detail.createdAt ?? '?'}；更新 ${detail.updatedAt ?? '?'}`)
      lines.push('', '指标：', renderJson(value.metrics ?? detail.metrics, 4_000))
    }
  } else if (value.mode === 'results') {
    lines.push(`压测结果 ${value.results.length} 行`)
    if (value.results.length === 0) lines.push('  （还没有结果：压测可能仍在运行，或尚未上传）')
    for (const entry of value.results.slice(0, 60)) {
      const body = entry !== null && typeof entry === 'object' ? entry : {}
      const cells = []
      if (body.input_tokens !== undefined) cells.push(`in=${body.input_tokens}`)
      if (body.rate !== undefined) cells.push(`rate=${body.rate}`)
      if (body.strategy_type !== undefined) cells.push(body.strategy_type)
      if (body.time_to_first_token_mean !== undefined) cells.push(`TTFT=${Math.round(body.time_to_first_token_mean)}ms`)
      if (body.time_per_output_token_mean !== undefined) cells.push(`TPOT=${Number(body.time_per_output_token_mean).toFixed(1)}ms`)
      if (body.request_latency_mean !== undefined) cells.push(`延迟=${Math.round(body.request_latency_mean)}ms`)
      if (body.requests_per_second_mean !== undefined) cells.push(`RPS=${Number(body.requests_per_second_mean).toFixed(2)}`)
      if (body.request_errored !== undefined) cells.push(`错误=${body.request_errored}`)
      lines.push(`  - ${cells.join('  ')}`)
    }
    if (value.results.length > 60) lines.push(`  ... 还有 ${value.results.length - 60} 行未显示`)
  } else if (value.mode === 'logs') {
    lines.push(value.message ?? '压测日志：')
    lines.push(value.logs === null || value.logs.length === 0 ? '  （日志为空）' : truncateText(value.logs, 20_000))
    if (value.logsTruncated) lines.push('  （日志超过读取上限，已截断；用 offset/limit 分段读取）')
  } else if (value.mode === 'profiles') {
    lines.push('默认基准配置：', renderJson(value.profiles, 6_000))
  } else if (value.mode === 'dashboard' || value.mode === 'export' || value.mode === 'update' || value.mode === 'metrics-report' || value.mode === 'results-report') {
    lines.push(value.message ?? '压测动作完成')
    if (value.redirectUrl !== null && value.redirectUrl !== undefined) {
      lines.push(`看板地址：${value.redirectUrl}`)
      lines.push('（服务端 302 指向 Grafana；插件不跟随重定向，请在浏览器打开。）')
    }
    if (value.detail !== null && value.detail !== undefined) lines.push('', renderJson(value.detail, 6_000))
    if (value.text !== null && value.text !== undefined && value.text.length > 0) lines.push('', truncateText(value.text, 8_000))
  } else {
    lines.push(value.message ?? '压测操作完成')
    for (const row of value.benchmarks) lines.push(rowLine(row))
  }
  if (value.hint !== null) lines.push('', value.hint)
  return [{ type: 'text', text: lines.join('\n') }]
}

function paginationOf(value) {
  if (value === null || typeof value !== 'object') return null
  return {
    page: typeof value.page === 'number' ? value.page : null,
    perPage: typeof value.perPage === 'number' ? value.perPage : null,
    total: typeof value.total === 'number' ? value.total : null,
    totalPage: typeof value.totalPage === 'number' ? value.totalPage : null,
  }
}

function benchmarkIdOf(args) {
  const id = args.benchmarkId
  if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) {
    throw new GpuStackError('INVALID_ARGS', 'benchmarkId 必须是正整数', {
      hint: '先 gpustack_benchmark action=list 拿到真实 id，不要猜测。',
    })
  }
  return id
}

/** Register the benchmark tool. */
export function registerBenchmarkTool(ctx, deps) {
  ctx.tools.register(
    defineTool({
      name: 'gpustack_benchmark',
      description:
        'GPUStack 基准测试（压测）：list 列出现有记录，get 看配置与指标，results 看网格点结果，logs 看运行日志，create 新建压测，stop 停止运行中的压测，delete 删除，profiles 看默认配置。' +
        'create 需要明确的目标（model_instance 用 modelId，route 用 routeName）与 confirm=true：压测会持续占用被测模型的 GPU 时间并影响线上流量；时长由 stages/totalRequests/maxSeconds 控制，先用小规模验证。' +
        '写操作受权限分类控制：create/stop 需要「基准测试」分类，delete 需要「删除资源」分类；模型只负责发起，长跑任务请随后用 get 轮询 state/progress，不要反复重建。' +
        '返回的指标字段沿用服务端含义：TTFT=p95/mean 首 token 延迟(ms)，TPOT=每输出 token 时间(ms)，RPS=每秒请求数；snapshot 已裁剪，需要原始快照用 gpustack_request GET /v2/benchmarks/{id}。',
      parameters: S.object(
        {
          action: S.string({
            description:
              'list（默认）/ get / metrics / results / logs / create / stop / delete / profiles / dashboard / export / update / metrics-report / results-report。',
            enum: [
              'list',
              'get',
              'metrics',
              'results',
              'logs',
              'create',
              'stop',
              'delete',
              'profiles',
              'dashboard',
              'export',
              'update',
              'metrics-report',
              'results-report',
            ],
          }),
          body: S.any({ description: 'export：导出过滤条件（JSON，按需透传）。' }),
          benchmarkId: S.integer({ description: '压测 id；get/metrics/results/logs/stop/delete 必填。' }),
          confirm: S.boolean({ description: 'create 与 delete 必须为 true（人工确认目标与影响）；stop 不需要。' }),
          name: S.string({ description: 'create：压测名称，建议带模型与参数，如 qwen38-27b-c1-20261109。' }),
          description: S.string({ description: 'create：备注。' }),
          profile: S.string({ description: 'create：profile 名，默认 Custom。' }),
          targetMode: S.string({ description: 'create：model_instance（默认）或 route。', enum: BENCHMARK_TARGET_MODES }),
          modelId: S.integer({ description: 'create（model_instance）：模型 id，来自 gpustack_models。' }),
          modelName: S.string({ description: 'create：模型名（辅助记录，服务端会自行解析）。' }),
          routeName: S.string({ description: 'create（route）：模型路由名。' }),
          clusterId: S.integer({ description: 'create：集群 id，默认服务端默认集群。' }),
          workerId: S.integer({ description: 'create：worker id（可选）。' }),
          datasetName: S.string({ description: 'create：数据集名，默认 Random。' }),
          datasetInputTokens: S.integer({ description: 'create：每条输入的 token 数，如 1024。' }),
          datasetOutputTokens: S.integer({ description: 'create：每条输出的 token 数，如 256。' }),
          datasetSeed: S.integer({ description: 'create：随机种子。' }),
          loadType: S.string({ description: 'create：concurrency（默认）或 fixed_rate。', enum: BENCHMARK_LOAD_TYPES }),
          requestRate: S.integer({ description: 'create：目标速率/并发参考值。' }),
          totalRequests: S.integer({ description: 'create：总请求数上限。' }),
          maxSeconds: S.number({ description: 'create：总时长上限（秒）。' }),
          maxRequests: S.integer({ description: 'create：单阶段最大请求数；与 stages 二选一。' }),
          stageMaxSeconds: S.number({ description: 'create：单阶段最大秒数；默认沿用 maxSeconds。' }),
          stages: S.array(S.any(), {
            description: 'create：阶段数组，每项 {rate,max_requests,max_seconds}；给了它就不再自动生成阶段。',
          }),
          autoTune: S.boolean({ description: 'create：自动搜速率（true 时生成 lower/upper/maxPoints 默认值）。' }),
          lowerBound: S.number({ description: 'create：autoTune 下界速率。' }),
          upperBound: S.number({ description: 'create：autoTune 上界速率。' }),
          maxPoints: S.integer({ description: 'create：autoTune 最大采样点数。' }),
          maxTotalSeconds: S.number({ description: 'create：autoTune 总时长上限（秒）。' }),
          turns: S.integer({ description: 'create：多轮对话轮数（可选）。' }),
          warmup: S.number({ description: 'create：预热秒数。' }),
          cooldown: S.number({ description: 'create：冷却秒数。' }),
          state: S.string({ description: 'list：按状态过滤。', enum: BENCHMARK_STATES }),
          search: S.string({ description: 'list：按名称模糊搜索。' }),
          datasetNameFilter: S.string({ description: 'list：按数据集过滤。' }),
          profileFilter: S.string({ description: 'list：按 profile 过滤。' }),
          loadTypeFilter: S.string({ description: 'list：按 load_type 过滤。', enum: BENCHMARK_LOAD_TYPES }),
          targetModeFilter: S.string({ description: 'list：按 target_mode 过滤。', enum: BENCHMARK_TARGET_MODES }),
          page: S.integer({ description: 'list：页码，默认 1。' }),
          perPage: S.integer({ description: 'list：每页条数，默认 20，最大 100。' }),
          tail: S.integer({ description: 'logs：末尾行数；默认 200，-1 表示全部。' }),
          offset: S.integer({ description: 'logs：起始行（不能与 tail 同用）。' }),
          limit: S.integer({ description: 'logs：从 offset 起读取的行数，默认 1000。' }),
          previous: S.boolean({ description: 'logs：读取上一次重启前的日志。' }),
        },
        { additionalProperties: false },
      ),
      output: {
        schema: OUTPUT_SCHEMA,
        render: (_args, value) => render(value),
      },
      async execute(args, exec) {
        const mode = args.action ?? 'list'
        const { settings, client } = await deps.context()
        const empty = {
          mode,
          benchmarks: [],
          detail: null,
          metrics: null,
          results: [],
          logs: null,
          logsTruncated: false,
          profiles: null,
          pagination: null,
          deleted: false,
          message: null,
          text: null,
          redirectUrl: null,
          status: null,
          hint: null,
        }

        if (mode === 'dashboard') {
          const benchmarkId = benchmarkIdOf(args)
          const result = await client.transport.inspectRedirect({
            method: 'GET',
            path: `/v2/benchmarks/${benchmarkId}/dashboard`,
            signal: exec.signal,
          })
          deps.record('gpustack_benchmark', {
            api: 'management',
            method: 'GET',
            path: `/v2/benchmarks/${benchmarkId}/dashboard`,
            ok: true,
            redirect: result.location !== null,
          })
          return {
            ...empty,
            detail: result.json,
            text: result.text ?? null,
            redirectUrl: result.location,
            status: result.status,
            message:
              result.location !== null
                ? '压测看板由 Grafana 提供：插件不跟随重定向（避免 Key 外发），地址请在浏览器打开。'
                : '压测看板（响应结构未在 openapi 声明，按原文返回）',
          }
        }

        if (mode === 'export') {
          const result = await client.request({
            method: 'POST',
            path: '/v2/benchmarks/export',
            body: args.body ?? {},
            allowText: true,
            allowTruncated: true,
            includeText: true,
            signal: exec.signal,
          })
          deps.record('gpustack_benchmark', { api: 'management', method: 'POST', path: '/v2/benchmarks/export', ok: true })
          return {
            ...empty,
            detail: result.json,
            text: result.json === null ? (result.text ?? '') : null,
            status: result.status,
            message: '导出完成（返回文件信息或内容）',
          }
        }

        if (mode === 'update' || mode === 'metrics-report' || mode === 'results-report') {
          const benchmarkId = benchmarkIdOf(args)
          if (args.body === undefined || args.body === null || typeof args.body !== 'object') {
            throw new GpuStackError('INVALID_ARGS', `${mode} 需要 body（JSON 对象）`)
          }
          requireScope(settings, 'raw')
          const suffix = mode === 'update' ? '' : mode === 'metrics-report' ? '/metrics' : '/results'
          const method = mode === 'update' ? 'PUT' : 'POST'
          const path = `/v2/benchmarks/${benchmarkId}${suffix}`
          const result = await client.request({ method, path, body: args.body, signal: exec.signal })
          deps.record('gpustack_benchmark', { api: 'management', method, path, ok: true })
          return {
            ...empty,
            detail: result.json,
            status: result.status,
            message: `${mode} 已提交（服务端内部接口，通常由压测 runner 调用）`,
          }
        }

        if (mode === 'list') {
          const payload = {
            page: clampInteger(args.page, 1, 1, 100_000),
            perPage: clampInteger(args.perPage, 20, 1, 100),
          }
          if (args.search !== undefined) payload.search = args.search
          if (args.state !== undefined) payload.state = args.state
          if (args.modelName !== undefined) payload.model_name = args.modelName
          if (args.datasetNameFilter !== undefined) payload.dataset_name = args.datasetNameFilter
          if (args.profileFilter !== undefined) payload.profile = args.profileFilter
          if (args.loadTypeFilter !== undefined) payload.load_type = args.loadTypeFilter
          if (args.targetModeFilter !== undefined) payload.target_mode = args.targetModeFilter
          if (args.workerId !== undefined) payload.worker_id = args.workerId

          const result = await client.list('/v2/benchmarks', payload, { signal: exec.signal })
          const benchmarks = result.items.map(benchmarkRow)
          const running = benchmarks.filter((row) => row.state !== null && !isTerminalState(row.state))
          deps.record('gpustack_benchmark', { api: 'management', method: 'GET', path: '/v2/benchmarks', ok: true })
          return {
            ...empty,
            benchmarks,
            pagination: paginationOf(result.pagination),
            hint:
              running.length > 0
                ? `有 ${running.length} 个压测未结束；用 action=get benchmarkId=<id> 轮询 state/progress，result 出来后再看 results。`
                : benchmarks.length === 0
                  ? '没有匹配记录；create 前先用 gpustack_models 确认目标模型与空闲显存。'
                  : null,
          }
        }

        if (mode === 'create') {
          requireScope(settings, 'benchmark')
          if (args.confirm !== true) {
            throw new GpuStackError('CONFIRM_REQUIRED', '创建压测需要人工确认', {
              hint: '压测会持续占用被测模型的 GPU 并影响线上流量；确认目标、时长与规模后传 confirm=true 重试。',
            })
          }
          const body = buildBenchmarkBody(args)
          const created = await client.request({ method: 'POST', path: '/v2/benchmarks', body, signal: exec.signal })
          const payload = created.json ?? {}
          let benchmarks = [benchmarkRow(payload)]
          let detail = null
          if (typeof payload.id === 'number') {
            try {
              const refreshed = await client.get(`/v2/benchmarks/${payload.id}`, {}, { signal: exec.signal })
              if (refreshed.body !== null && typeof refreshed.body === 'object') {
                benchmarks = [benchmarkRow(refreshed.body)]
                detail = benchmarkDetail(refreshed.body)
              }
            } catch (error) {
              if (error?.name === 'AbortError') throw error
              // The create already succeeded; a failed read must not mask it.
            }
          }
          deps.record('gpustack_benchmark', {
            api: 'management',
            method: 'POST',
            path: '/v2/benchmarks',
            status: created.status,
            ok: true,
          })
          return {
            ...empty,
            benchmarks,
            detail,
            metrics: detail?.metrics ?? null,
            message: `已创建压测 #${payload.id ?? '?'} ${payload.name ?? ''}（state=${payload.state ?? '?'}）`,
            hint: typeof payload.id === 'number'
              ? `用 gpustack_benchmark action=get benchmarkId=${payload.id} 轮询；结束后用 action=results 取网格结果，action=logs 看运行日志。`
              : null,
          }
        }

        if (mode === 'profiles') {
          const result = await client.get('/v2/benchmark-profiles/default-config', {}, { signal: exec.signal })
          deps.record('gpustack_benchmark', {
            api: 'management',
            method: 'GET',
            path: '/v2/benchmark-profiles/default-config',
            ok: true,
          })
          return { ...empty, profiles: result.body }
        }

        const benchmarkId = benchmarkIdOf(args)

        if (mode === 'get' || mode === 'metrics') {
          const result = await client.get(`/v2/benchmarks/${benchmarkId}`, {}, { signal: exec.signal })
          const body = result.body
          if (body === null || typeof body !== 'object' || Array.isArray(body)) {
            throw new GpuStackError('UNEXPECTED_RESPONSE', `压测详情返回了非预期结构：#${benchmarkId}`, {
              hint: '用 gpustack_request GET /v2/benchmarks/{id} 查看原始响应。',
            })
          }
          const detail = benchmarkDetail(body)
          deps.record('gpustack_benchmark', {
            api: 'management',
            method: 'GET',
            path: `/v2/benchmarks/${benchmarkId}`,
            ok: true,
          })
          return {
            ...empty,
            benchmarks: [benchmarkRow(body)],
            detail: mode === 'get' ? detail : null,
            metrics: detail.metrics,
            message: mode === 'get' ? null : `压测 #${benchmarkId} 指标`,
            hint:
              mode === 'get' && detail.state !== null && !isTerminalState(detail.state)
                ? '压测尚未结束：稍后再 get 轮询 state/progress；不要重复 create。'
                : null,
          }
        }

        if (mode === 'results') {
          const result = await client.request({ method: 'GET', path: `/v2/benchmarks/${benchmarkId}/results`, signal: exec.signal })
          const rows = resultRows(result.json)
          let pagination = null
          if (result.json !== null && typeof result.json === 'object' && !Array.isArray(result.json)) {
            pagination = paginationOf(result.json.pagination)
          }
          deps.record('gpustack_benchmark', {
            api: 'management',
            method: 'GET',
            path: `/v2/benchmarks/${benchmarkId}/results`,
            ok: true,
          })
          return {
            ...empty,
            results: rows,
            pagination,
            message: `压测 #${benchmarkId} 结果 ${rows.length} 行`,
            hint: rows.length === 0 ? '还没有结果：确认 state 已结束（action=get），或查看 logs 排查。' : null,
          }
        }

        if (mode === 'logs') {
          const query = {}
          const tail = args.tail === undefined ? 200 : Math.floor(args.tail)
          if (tail !== -1) query.tail = Math.max(1, tail)
          if (args.offset !== undefined) query.offset = Math.max(0, Math.floor(args.offset))
          if (args.limit !== undefined) query.limit = Math.max(1, Math.floor(args.limit))
          if (args.previous === true) query.previous = true
          const result = await client.text(`/v2/benchmarks/${benchmarkId}/logs`, query, { signal: exec.signal })
          const parsed = logText(result)
          deps.record('gpustack_benchmark', {
            api: 'management',
            method: 'GET',
            path: `/v2/benchmarks/${benchmarkId}/logs`,
            ok: true,
          })
          return {
            ...empty,
            logs: parsed.text,
            logsTruncated: parsed.truncated,
            message: `压测 #${benchmarkId} 日志`,
            hint: parsed.text.length === 0 ? '日志为空：压测可能尚未启动，或日志端点返回了空内容。' : null,
          }
        }

        if (mode === 'stop') {
          requireScope(settings, 'benchmark')
          const result = await client.request({
            method: 'PATCH',
            path: `/v2/benchmarks/${benchmarkId}/state`,
            body: { state: 'stopped' },
            signal: exec.signal,
          })
          const body = result.json ?? {}
          deps.record('gpustack_benchmark', {
            api: 'management',
            method: 'PATCH',
            path: `/v2/benchmarks/${benchmarkId}/state`,
            status: result.status,
            ok: true,
          })
          const row = benchmarkRow(body)
          return {
            ...empty,
            benchmarks: row.id === null ? [] : [row],
            message: `已请求停止压测 #${benchmarkId}（state=${row.state ?? '?'}）`,
            hint: typeof body.state === 'string' && !isTerminalState(body.state)
              ? '状态尚未稳定：稍后用 action=get 确认已进入 stopped/completed。'
              : null,
          }
        }

        requireScope(settings, 'delete')
        if (args.confirm !== true) {
          throw new GpuStackError('CONFIRM_REQUIRED', '删除压测需要人工确认', {
            hint: '删除不可恢复（含结果与日志）；确认后传 confirm=true 重试。',
          })
        }
        await client.request({ method: 'DELETE', path: `/v2/benchmarks/${benchmarkId}`, signal: exec.signal })
        deps.record('gpustack_benchmark', {
          api: 'management',
          method: 'DELETE',
          path: `/v2/benchmarks/${benchmarkId}`,
          ok: true,
        })
        return { ...empty, deleted: true, message: `压测 #${benchmarkId} 已删除` }
      },
    }),
  )
}
