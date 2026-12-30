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
  compactResultRows,
  isTerminalState,
  logText,
  resultRows,
} from '../benchmark.js'
import { buildBenchmarkReport, describeValidityWarning } from '../benchmark-report.js'
import { resolveBenchmarkProfile } from '../benchmark-profile.js'
import { describeWarmupArgs } from '../benchmark.js'
import { salvageTopLevelFields } from '../response-projection.js'
import { clampInteger, renderJson, sleep, truncateText } from './common.js'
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
    requestIncomplete: NULLABLE_INTEGER,
    recommendedRate: NULLABLE_NUMBER,
    peakRate: NULLABLE_NUMBER,
    validitySufficient: S.oneOf([S.boolean(), S.null()]),
    validityWarnings: S.array(S.string()),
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
        'wait',
        'compare',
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
    benchmarkId: NULLABLE_INTEGER,
    report: S.any({
      description:
        '归一化 BenchmarkReport：有效性/全网格完整率、recommendedRateAssessment、bestFullyCompletedPoint 与逐点语义指标。',
    }),
    requestPreview: S.any({
      description: 'create：合并 profile 默认值与 warmupPercent 后实际提交的请求体（解析后的真实数值）。',
    }),
    wait: S.any({ description: 'wait：等待结果快照（state/progress/latestPoint/completedPoints/validityAlerts）。' }),
    state: NULLABLE_STRING,
    progress: NULLABLE_NUMBER,
    elapsedSec: S.oneOf([S.number(), S.null()]),
    latestPoint: S.any(),
    completedPoints: NULLABLE_INTEGER,
    validityAlerts: S.array(S.string()),
    timedOut: S.boolean(),
    notes: S.array(S.string()),
    truncated: S.boolean(),
    comparison: S.any({
      description: 'compare：每个 benchmark 的有效性/完整率/代表点并排，以及输入长度/warmup/模型等口径是否可直接横比的警示。',
    }),
  },
  { additionalProperties: false },
)

function metricParts(row) {
  const parts = []
  if (row.ttftMeanMs !== null) parts.push(`TTFT ${Math.round(row.ttftMeanMs)}ms`)
  if (row.tpotMeanMs !== null) parts.push(`time/output-token ${row.tpotMeanMs.toFixed(1)}ms`)
  if (row.latencyMeanMs !== null) parts.push(`延迟 ${Math.round(row.latencyMeanMs)}ms`)
  if (row.rpsMean !== null) parts.push(`RPS ${row.rpsMean.toFixed(2)}`)
  if (row.tokensPerSecondMean !== null) parts.push(`吞吐 ${Math.round(row.tokensPerSecondMean)} tok/s`)
  if (row.requestTotal !== null) parts.push(`请求 ${row.requestSuccessful ?? '?'}/${row.requestTotal}`)
  if (row.requestIncomplete !== null && row.requestIncomplete > 0) parts.push(`incomplete=${row.requestIncomplete}`)
  if (row.validitySufficient === false) parts.push('validity=false')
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

function formatNumber(value, digits = 0) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '?'
  return value.toFixed(digits)
}

function violationAlerts(report) {
  const alerts = []
  const warnings = Array.isArray(report?.validity?.warnings) ? report.validity.warnings : []
  for (const code of warnings) alerts.push(`${code}: ${describeValidityWarning(code)}`)
  if (
    typeof report?.incompleteRate === 'number' &&
    report.incompleteRate > 5 &&
    !warnings.includes('incomplete_rate_over_5pct')
  ) {
    alerts.push(`incomplete_rate_over_5pct: 全网格 incomplete 比例 ${report.incompleteRate}% 超过 5%`)
  }
  return alerts
}

/** Render the normalized report as the default compact, semantic table. */
function renderBenchmarkReport(report, limit = 40) {
  if (report === null || report === undefined) return []
  const lines = []
  const validity = report.validity
  const warnings = Array.isArray(report.validityWarnings) ? report.validityWarnings : []
  if (validity === null || validity === undefined) {
    lines.push('有效性: 未上报（不能假定充分；validity=null）')
  } else {
    lines.push(
      `有效性: validity=${String(report.validitySufficient)} warnings=[${warnings.join(', ')}]` +
        (report.validitySufficient === false ? '  ⚠ 不能用于稳定点/容量结论' : ''),
    )
  }
  if (report.overall !== null && report.overall !== undefined) {
    const overall = report.overall
    lines.push(
      `全网格: success=${overall.successful ?? '?'} incomplete=${overall.incomplete ?? '?'} errored=${overall.errored ?? '?'} total=${overall.total ?? '?'}` +
        `  completion=${formatNumber(overall.successRate, 1)}% incompleteRate=${formatNumber(overall.incompleteRate, 1)}%`,
    )
  } else {
    lines.push('全网格: 未上报（尚无 /results 数据）')
  }
  if (report.recommendedRateAssessment !== null && report.recommendedRateAssessment !== undefined) {
    lines.push(report.recommendedRateAssessment.message)
  }
  lines.push(report.bestFullyCompletedNote ?? (report.bestFullyCompletedPoint === null ? '无完整完成点' : ''))

  const points = Array.isArray(report.points) ? report.points.slice() : []
  if (points.length > 0) {
    points.sort((a, b) => {
      const ar = a.offeredRate === null ? Number.POSITIVE_INFINITY : a.offeredRate
      const br = b.offeredRate === null ? Number.POSITIVE_INFINITY : b.offeredRate
      if (ar !== br) return ar - br
      return (a.sequence ?? 0) - (b.sequence ?? 0)
    })
    lines.push(
      '点阵: load | total | ok | incomplete | errored | completion% | TTFT mean/p95 ms | decode inter-token mean/p95 ms | chunk ITL mean/p95/p99/max ms | single tok/s | output tok/s',
    )
    for (const point of points.slice(0, limit)) {
      const load = point.isThroughputProbe ? 'throughput-probe' : `${point.loadType ?? '?'}@${point.offeredRate ?? '?'}`
      lines.push(
        `  ${load} | ${point.total ?? '?'} | ${point.successful ?? '?'} | ${point.incomplete ?? '?'} | ${point.errored ?? '?'} | ${formatNumber(point.successRate, 1)} | ` +
          `TTFT=${formatNumber(point.ttftMeanMs)}ms/${formatNumber(point.ttftP95Ms)}ms | ` +
          `decode-inter-token=${formatNumber(point.decodeInterTokenMeanMs, 1)}/${formatNumber(point.decodeInterTokenP95Ms, 1)}ms | ` +
          `${formatNumber(point.chunkItlMeanMs, 1)}/${formatNumber(point.chunkItlP95Ms, 1)}/${formatNumber(point.chunkItlP99Ms, 1)}/${formatNumber(point.chunkItlMaxMs, 1)} | ` +
          `${formatNumber(point.singleStreamOutputTokPerSec, 1)} | ${formatNumber(point.outputTokensPerSecond, 1)}`,
      )
    }
    if (points.length > limit) lines.push(`  ... 还有 ${points.length - limit} 个结果点未显示`)
    lines.push(
      '指标口径：decode inter-token 是 decode-only 每 token 间隔；time per output token 含 TTFT 摊薄；chunk ITL 是流式相邻 chunk 间隔。',
    )
  }
  return lines
}

function render(value, view = 'compact') {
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
      if (value.report !== null && value.report !== undefined) {
        lines.push('', ...renderBenchmarkReport(value.report))
      } else {
        lines.push('', '指标：', renderJson(value.metrics ?? detail.metrics, 4_000))
      }
      if (view === 'full') lines.push('', '完整指标 JSON：', renderJson(value.metrics ?? detail.metrics, 8_000))
    } else if (value.mode === 'metrics') {
      if (value.report !== null && value.report !== undefined) lines.push('', ...renderBenchmarkReport(value.report))
      lines.push('', '指标：', renderJson(value.metrics ?? null, view === 'full' ? 8_000 : 4_000))
    }
  } else if (value.mode === 'results') {
    lines.push(`压测结果 ${value.results.length} 行`)
    if (value.results.length === 0) lines.push('  （还没有结果：压测可能仍在运行，或尚未上传）')
    if (value.report !== null && value.report !== undefined) {
      lines.push(...renderBenchmarkReport(value.report))
    }
    if (view === 'full') for (const entry of value.results.slice(0, 60)) {
      const body = entry !== null && typeof entry === 'object' ? entry : {}
      const cells = []
      if (body.input_tokens !== undefined) cells.push(`in=${body.input_tokens}`)
      if (body.rate !== undefined) cells.push(`rate=${body.rate}`)
      if (body.strategy_type !== undefined) cells.push(body.strategy_type)
      if (body.time_to_first_token_mean !== undefined) cells.push(`TTFT=${Math.round(body.time_to_first_token_mean)}ms`)
      if (body.time_per_output_token_mean !== undefined) cells.push(`time/output-token=${Number(body.time_per_output_token_mean).toFixed(1)}ms`)
      if (body.request_latency_mean !== undefined) cells.push(`延迟=${Math.round(body.request_latency_mean)}ms`)
      if (body.requests_per_second_mean !== undefined) cells.push(`RPS=${Number(body.requests_per_second_mean).toFixed(2)}`)
      if (body.request_errored !== undefined) cells.push(`错误=${body.request_errored}`)
      lines.push(`  - ${cells.join('  ')}`)
    }
    if (value.results.length > 60) lines.push(`  ... 还有 ${value.results.length - 60} 行未显示`)
  } else if (value.mode === 'wait') {
    lines.push(
      `等待压测 #${value.benchmarkId ?? value.wait?.benchmarkId ?? '?'}：state=${value.state ?? '?'} progress=${value.progress ?? '?'}` +
        `${value.timedOut ? '（等待超时，可再次 wait）' : ''}`,
    )
    if (value.elapsedSec !== null) lines.push(`  已等待 ${value.elapsedSec} 秒`)
    if (value.latestPoint !== null && value.latestPoint !== undefined) {
      const point = value.latestPoint
      lines.push(
        `  最新点: ${point.loadType ?? '?'}@${point.offeredRate ?? '?'}  total=${point.total ?? '?'} ok=${point.successful ?? '?'}` +
          ` incomplete=${point.incomplete ?? '?'} TTFT=${formatNumber(point.ttftMeanMs)}ms decode=${formatNumber(point.decodeInterTokenMeanMs, 1)}ms` +
          ` chunkITL p99=${formatNumber(point.chunkItlP99Ms, 1)}ms`,
      )
    } else {
      lines.push('  最新点: 还没有结果点')
    }
      if (value.completedPoints !== null) lines.push(`  完整完成点数量: ${value.completedPoints}`)
      for (const alert of value.validityAlerts) lines.push(`  ⚠ ${alert}`)
      if (value.report !== null && value.report !== undefined) lines.push('', ...renderBenchmarkReport(value.report))
  } else if (value.mode === 'compare') {
    lines.push(...renderComparison(value.comparison))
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
  for (const note of value.notes ?? []) lines.push(`  ${note}`)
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

function comparisonEntries(snapshots) {
  const entries = snapshots.map(({ body, report }) => ({
    id: typeof body.id === 'number' ? body.id : null,
    name: typeof body.name === 'string' ? body.name : null,
    state: typeof body.state === 'string' ? body.state : null,
    modelId: typeof body.model_id === 'number' ? body.model_id : null,
    modelName: typeof body.model_name === 'string' ? body.model_name : null,
    profile: typeof body.profile === 'string' ? body.profile : null,
    validitySufficient: report.validitySufficient,
    validityWarnings: report.validityWarnings,
    overall: report.overall,
    recommendedRateAssessment: report.recommendedRateAssessment,
    bestFullyCompletedPoint: report.bestFullyCompletedPoint,
    representativePoint: report.bestFullyCompletedPoint ?? report.recommendedPoint,
    comparisonBasis:
      report.bestFullyCompletedPoint !== null
        ? 'bestFullyCompletedPoint'
        : report.recommendedPoint !== null
          ? 'recommendedPoint(nominal)'
          : null,
  }))
  const warnings = []
  const compareFields = [
    ['modelId', 'model id'],
    ['modelName', 'model'],
    ['loadType', 'load type', (body) => body.load_type],
    ['datasetName', 'dataset', (body) => body.dataset_name],
    ['datasetInputTokens', 'input token 长度', (body) => body.dataset_input_tokens],
    ['datasetOutputTokens', 'output token 长度', (body) => body.dataset_output_tokens],
    ['turns', 'turns', (body) => body.turns],
    ['warmup', 'warmup', (body) => body.warmup],
    ['cooldown', 'cooldown', (body) => body.cooldown],
    ['autoTune', 'autoTune', (body) => body.auto_tune],
    ['prefixBuckets', 'prefix buckets', (body) => body.prefix_buckets],
  ]
  for (let left = 0; left < snapshots.length; left += 1) {
    for (let right = left + 1; right < snapshots.length; right += 1) {
      for (const [key, label, getter] of compareFields) {
        const a = getter ? getter(snapshots[left].body) : snapshots[left].body[key]
        const b = getter ? getter(snapshots[right].body) : snapshots[right].body[key]
        if (JSON.stringify(a ?? null) !== JSON.stringify(b ?? null)) {
          warnings.push(`#${snapshots[left].body.id} vs #${snapshots[right].body.id}：${label} 不同（${JSON.stringify(a ?? null)} vs ${JSON.stringify(b ?? null)}），不能直接横比。`)
        }
      }
    }
    const entry = snapshots[left]
    if (typeof entry.body.state === 'string' && !isTerminalState(entry.body.state)) {
      warnings.push(`#${entry.body.id} 尚未结束（state=${entry.body.state}），结果还可能变化。`)
    }
    if (entry.report.validitySufficient === false) {
      warnings.push(`#${entry.body.id} validity=false，不能拿名义推荐值参与排名。`)
    }
  }
  return { entries, warnings, comparable: warnings.length === 0 }
}

function renderComparison(comparison) {
  if (!comparison) return []
  const lines = [`多轮 benchmark 对比 ${comparison.entries.length} 个：`]
  if (comparison.comparable) lines.push('口径一致：输入/输出长度、warmup、模型与负载类型相同，可直接横比。')
  for (const entry of comparison.entries) {
    lines.push(
      `  #${entry.id} ${entry.name ?? '（未命名）'} [${entry.state ?? '?'}] validity=${String(entry.validitySufficient)}` +
        ` incomplete=${entry.overall?.incomplete ?? '?'} completion=${formatNumber(entry.overall?.successRate, 1)}%` +
        ` recommended=${entry.recommendedRateAssessment?.rate ?? '?'}（名义）`,
    )
    const point = entry.representativePoint
    if (point) {
      lines.push(
        `    ${entry.comparisonBasis}: rate=${point.offeredRate ?? '?'} TTFT mean/p95=${formatNumber(point.ttftMeanMs)}/${formatNumber(point.ttftP95Ms)}ms` +
          ` decode inter-token=${formatNumber(point.decodeInterTokenMeanMs, 1)}ms time/output-token=${formatNumber(point.timePerOutputTokenMeanMs, 1)}ms` +
          ` chunk ITL mean/p95/p99/max=${formatNumber(point.chunkItlMeanMs, 1)}/${formatNumber(point.chunkItlP95Ms, 1)}/${formatNumber(point.chunkItlP99Ms, 1)}/${formatNumber(point.chunkItlMaxMs, 1)}ms` +
          ` single=${formatNumber(point.singleStreamOutputTokPerSec, 1)} tok/s output=${formatNumber(point.outputTokensPerSecond, 1)} tok/s`,
      )
    } else {
      lines.push('    没有可比较的完整点或名义推荐点')
    }
  }
  for (const warning of comparison.warnings) lines.push(`  ⚠ ${warning}`)
  return lines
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

/**
 * Read one benchmark plus its result grid when available, then normalize both.
 * A result fetch failure is recorded in the report notes; the benchmark detail
 * and its validity warning remain usable.
 */
async function readBenchmarkReport(client, benchmarkId, signal) {
  const detailResult = await client.get(`/v2/benchmarks/${benchmarkId}`, {}, { signal })
  const body = detailResult.body
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new GpuStackError('UNEXPECTED_RESPONSE', `压测详情返回了非预期结构：#${benchmarkId}`, {
      hint: '用 gpustack_request GET /v2/benchmarks/{id} 查看原始响应。',
    })
  }
  let rows = null
  let rawResults = null
  let resultsError = null
  try {
    const result = await client.request({
      method: 'GET',
      path: `/v2/benchmarks/${benchmarkId}/results`,
      signal,
    })
    rawResults = result.json
    rows = resultRows(result.json)
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    resultsError = error instanceof Error ? error.message : String(error)
  }
  const report = buildBenchmarkReport(body, rows === null ? null : rows)
  if (resultsError !== null) report.notes.push(`读取 /results 失败（${resultsError}）；本报告只使用压测主记录，不能判断完整完成点。`)
  return { body, rows, rawResults, report, resultsError }
}

/** Register the benchmark tool. */
export function registerBenchmarkTool(ctx, deps) {
  ctx.tools.register(
    defineTool({
      name: 'gpustack_benchmark',
      description:
        'GPUStack 基准测试（压测）：list 列出现有记录，get 看有效性/完整率与指标，results 看网格点结果，logs 看运行日志，create 新建压测，wait 原生等待，stop 停止运行中的压测，delete 删除，profiles 看默认配置。' +
        'create 需要明确的目标（model_instance 用 modelId，route 用 routeName）与 confirm=true：压测会持续占用被测模型的 GPU 时间并影响线上流量；时长由 stages/totalRequests/maxSeconds 控制，先用小规模验证。' +
        '写操作受权限分类控制：create/stop 需要「基准测试」分类，delete 需要「删除资源」分类；长跑请用 action=wait，不要重复 create。' +
        '默认 compact 先显示 validity.sufficient、全网格 success/incomplete/errored、平台名义 recommendedRate 的警示与 bestFullyCompletedPoint；' +
        '语义指标明确区分 TTFT、decode inter-token latency（decode-only，不含 TTFT）、time per output token（含 TTFT 摊薄）、chunk ITL mean/P95/P99/Max、single-stream 与 aggregate output tok/s，不再把前者简写成 TPOT。' +
        'create 指定 profile 时会读取 default-config 补全省略的 dataset/autoTune/bounds 字段；warmupPercent/cooldownPercent 是百分比（10→0.1），旧 warmup/cooldown 保持 <1 比例、>=1 绝对请求数语义。' +
        'snapshot 已裁剪；需要原始快照用 gpustack_request GET /v2/benchmarks/{id}（大响应会截断但不再把 HTTP 200 标为失败）。',
      parameters: S.object(
        {
          action: S.string({
            description:
              'list（默认）/ get / metrics / results / logs / create / wait / compare / stop / delete / profiles / dashboard / export / update / metrics-report / results-report。' +
              'wait 原生等待压测并返回紧凑进度；建议长测创建后直接 action=wait，而不是重复 get。',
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
              'wait',
              'compare',
            ],
          }),
          body: S.any({ description: 'export：导出过滤条件（JSON，按需透传）。' }),
          benchmarkId: S.integer({ description: '压测 id；get/metrics/results/logs/stop/delete 必填。' }),
          ids: S.array(S.integer(), { description: 'compare：要并排比较的 benchmark id 数组（至少 2 个）。' }),
          view: S.string({
            description: 'get/metrics/results 的视图：compact（默认，先看有效性/完整率与语义指标）或 full（附完整指标 JSON/原行）。',
            enum: ['compact', 'full'],
          }),
          timeoutSec: S.integer({ description: 'wait：最长等待秒数，默认 600，范围 1-3600；超时不是错误，可再次 wait。' }),
          pollIntervalSec: S.integer({ description: 'wait：轮询间隔秒数，默认 15，范围 1-60。' }),
          returnOn: S.string({
            description: 'wait：何时返回——terminal（默认）等终态；firstPoint 等首个结果点；stateChange 等 state/progress 变化。',
            enum: ['terminal', 'firstPoint', 'stateChange'],
          }),
          confirm: S.boolean({ description: 'create 与 delete 必须为 true（人工确认目标与影响）；stop 不需要。' }),
          name: S.string({ description: 'create：压测名称，建议带模型与参数，如 demo-model-c4-20260101。' }),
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
          datasetSeedRandom: S.boolean({ description: 'create：随机种子。' }),
          datasetSeedIncrement: S.boolean({ description: 'create：各速率点是否递增种子。' }),
          datasetInputStdev: S.number({ description: 'create：输入 token 长度标准差。' }),
          datasetInputMin: S.number({ description: 'create：输入 token 最小长度。' }),
          datasetInputMax: S.number({ description: 'create：输入 token 最大长度。' }),
          datasetOutputStdev: S.number({ description: 'create：输出 token 长度标准差。' }),
          datasetOutputMin: S.number({ description: 'create：输出 token 最小长度。' }),
          datasetOutputMax: S.number({ description: 'create：输出 token 最大长度。' }),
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
          sloAvgTtftMs: S.number({ description: 'create：平均 TTFT 的 SLO 目标（ms）。' }),
          sloAvgTpotMs: S.number({ description: 'create：平均 time-per-output-token 的 SLO 目标（ms，含 TTFT 摊薄）。' }),
          sloP95TtftMs: S.number({ description: 'create：TTFT P95 的 SLO 目标（ms）。' }),
          sloP95TpotMs: S.number({ description: 'create：time-per-output-token P95 的 SLO 目标（ms）。' }),
          sloP99TtftMs: S.number({ description: 'create：TTFT P99 的 SLO 目标（ms）。' }),
          sloP99TpotMs: S.number({ description: 'create：time-per-output-token P99 的 SLO 目标（ms）。' }),
          sloAvgLatencyMs: S.number({ description: 'create：平均请求延迟的 SLO 目标（ms）。' }),
          sloP95LatencyMs: S.number({ description: 'create：请求延迟 P95 的 SLO 目标（ms）。' }),
          sloP99LatencyMs: S.number({ description: 'create：请求延迟 P99 的 SLO 目标（ms）。' }),
          prefixBuckets: S.any({ description: 'create：prefix cache 命中分布桶（原样传给 prefix_buckets，格式依服务端版本）。' }),
          turns: S.integer({ description: 'create：多轮对话轮数（可选）。' }),
          warmup: S.number({
            description: 'create：旧绝对语义——小于 1 是请求比例，大于等于 1 是绝对请求数；1 表示 1 个请求，不是 100%。',
          }),
          cooldown: S.number({ description: 'create：旧语义（<1 比例，>=1 绝对请求数）。新代码建议用 cooldownPercent。' }),
          warmupPercent: S.number({
            description: 'create：预热占请求百分比（如 10 表示 10%，最终 API 值为 0.1；必须 >0 且 <100）。与 warmup 互斥。',
          }),
          cooldownPercent: S.number({
            description: 'create：冷却占请求百分比（如 10 表示 10%，最终 API 值为 0.1；必须 >0 且 <100）。与 cooldown 互斥。',
          }),
          maxErrors: S.integer({ description: 'create：允许的最大错误请求数。' }),
          maxErrorRate: S.number({ description: 'create：允许的最大错误比例（0-1，例如 0.05）。' }),
          stopOnSaturation: S.boolean({ description: 'create：饱和时停止 auto-tune。' }),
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
        render: (args, value) => render(value, args.view ?? 'compact'),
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
          benchmarkId: null,
          report: null,
          requestPreview: null,
          wait: null,
          state: null,
          progress: null,
          elapsedSec: null,
          latestPoint: null,
          completedPoints: null,
          validityAlerts: [],
          timedOut: false,
          notes: [],
          truncated: false,
          comparison: null,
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
                ? `有 ${running.length} 个压测未结束；用 action=wait benchmarkId=<id> 原生等待（或 action=get 看进度），不要重复 create。`
                : benchmarks.length === 0
                  ? '没有匹配记录；create 前先用 gpustack_models 确认目标模型与空闲显存。'
                  : null,
          }
        }

        if (mode === 'compare') {
          if (!Array.isArray(args.ids) || args.ids.length < 2) {
            throw new GpuStackError('INVALID_ARGS', 'compare 需要至少两个 benchmarkId', {
              hint: '例如 ids=[7,8]；先用 gpustack_benchmark list 确认 id。',
            })
          }
          if (args.ids.some((id) => typeof id !== 'number' || !Number.isInteger(id) || id <= 0)) {
            throw new GpuStackError('INVALID_ARGS', 'ids 必须是正整数数组', { hint: '例如 ids=[7,8]。' })
          }
          const snapshots = []
          for (const id of args.ids.slice(0, 20)) {
            snapshots.push({ ...(await readBenchmarkReport(client, id, exec.signal)), requestedId: id })
          }
          const comparison = comparisonEntries(snapshots)
          deps.record('gpustack_benchmark', {
            api: 'management',
            method: 'GET',
            path: `/v2/benchmarks/${args.ids.join(',')}`,
            ok: true,
          })
          return {
            ...empty,
            benchmarks: snapshots.map((entry) => benchmarkRow(entry.body)),
            comparison,
            message: comparison.comparable
              ? `已对齐口径比较 ${snapshots.length} 个 benchmark。`
              : `已比较 ${snapshots.length} 个 benchmark，但存在口径/有效性警示，不能直接排名。`,
            hint: comparison.warnings.length > 0
              ? '先看 comparison.warnings：输入/输出长度、warmup、模型、validity 不一致时不要用单一指标横向排名。'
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
          let createArgs = args
          const notes = []
          const requestedProfile = typeof args.profile === 'string' ? args.profile.trim() : ''
          if (requestedProfile.length > 0 && requestedProfile.toLowerCase() !== 'custom') {
            let profileConfig = { profiles: [] }
            try {
              const profileResult = await client.get('/v2/benchmark-profiles/default-config', {}, { signal: exec.signal })
              if (profileResult.body !== null && profileResult.body !== undefined) profileConfig = profileResult.body
            } catch (error) {
              if (error?.name === 'AbortError') throw error
              notes.push(
                `读取 benchmark profile 默认配置失败（${error instanceof Error ? error.message : String(error)}）；` +
                  '将使用插件内建的同名默认值（如有）。',
              )
            }
            const resolved = resolveBenchmarkProfile(args, profileConfig)
            if (resolved.notFound === true) {
              throw new GpuStackError('INVALID_ARGS', `未知 benchmark profile：${requestedProfile}`, {
                hint:
                  resolved.available.length > 0
                    ? `服务端可用 profile：${resolved.available.join('、')}。`
                    : '用 gpustack_benchmark action=profiles 查看服务端可用 profile，或改用 Custom 并手填参数。',
              })
            }
            createArgs = resolved.args
            notes.push(...resolved.notes)
          }
          const body = buildBenchmarkBody(createArgs)
          notes.push(...describeWarmupArgs(createArgs, body))
          const created = await client.request({
            method: 'POST',
            path: '/v2/benchmarks',
            body,
            allowText: true,
            allowTruncated: true,
            includeText: true,
            signal: exec.signal,
          })
          let truncated = created.truncated === true
          let payload = created.json
          if ((payload === null || typeof payload !== 'object' || Array.isArray(payload)) && truncated) {
            payload = salvageTopLevelFields(created.text, ['id', 'name', 'state', 'progress', 'updated_at', 'created_at']) ?? {}
            notes.push(
              'POST /v2/benchmarks 返回 HTTP 成功，但响应超过 maxBytes、已截断；不要重复创建。' +
                (typeof payload.id === 'number'
                  ? `已恢复 id=${payload.id}，可用它继续 action=wait/get。`
                  : '未能从已读取前缀恢复 id；用 action=list 搜索刚创建的 name 确认结果。'),
            )
          }
          if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) payload = {}
          let benchmarks = typeof payload.id === 'number' ? [benchmarkRow(payload)] : []
          let detail = null
          let report = null
          if (typeof payload.id === 'number') {
            try {
              const refreshed = await readBenchmarkReport(client, payload.id, exec.signal)
              benchmarks = [benchmarkRow(refreshed.body)]
              detail = benchmarkDetail(refreshed.body)
              report = refreshed.report
            } catch (error) {
              if (error?.name === 'AbortError') throw error
              // The create already succeeded; a failed read must not mask it.
            }
          }
          if (createArgs.totalRequests !== undefined && createArgs.totalRequests !== null) {
            const stages = Array.isArray(detail?.stages) ? detail.stages : []
            if (!stages.some((stage) => typeof stage?.max_requests === 'number')) {
              notes.push(
                `已提交 total_requests=${createArgs.totalRequests}，但服务端回读的 stages 没有对应 max_requests；` +
                  '该字段可能被服务端忽略，确定总请求上限时优先用 stages/maxRequests，并在运行后用 action=results 核对点数。',
              )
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
            report,
            requestPreview: body,
            truncated,
            notes,
            message:
              `已创建压测 #${payload.id ?? '?'} ${payload.name ?? ''}（state=${payload.state ?? '?'}）` +
              `${truncated ? '；HTTP 成功但响应已截断' : ''}`,
            hint: typeof payload.id === 'number'
              ? `用 gpustack_benchmark action=wait benchmarkId=${payload.id} 原生等待进度；或用 action=get 看紧凑摘要，结束后 action=results，action=logs。`
              : `创建已提交但响应中未恢复 id，不要重复 create；用 action=list search="${args.name ?? ''}" 确认新记录。`,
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
          const { body, rows, report } = await readBenchmarkReport(client, benchmarkId, exec.signal)
          const detail = benchmarkDetail(body)
          deps.record('gpustack_benchmark', {
            api: 'management',
            method: 'GET',
            path: `/v2/benchmarks/${benchmarkId}`,
            ok: true,
          })
          return {
            ...empty,
            benchmarkId,
            benchmarks: [benchmarkRow(body)],
            detail: mode === 'get' ? detail : null,
            metrics: detail.metrics,
            results: compactResultRows(rows ?? []),
            report,
            message: mode === 'get' ? null : `压测 #${benchmarkId} 指标`,
            hint:
              mode === 'get' && detail.state !== null && !isTerminalState(detail.state)
                ? `压测尚未结束：用 gpustack_benchmark action=wait benchmarkId=${benchmarkId} 原生等待，不要重复 create。`
                : report.validitySufficient === false
                  ? '压测有效性问题：先看 report.validity 与 recommendedRateAssessment，不能只按 recommendedRate 下容量结论。'
                : null,
          }
        }

        if (mode === 'results') {
          const { body, rows, rawResults, report } = await readBenchmarkReport(client, benchmarkId, exec.signal)
          const resultRowsValue = rows ?? []
          let pagination = null
          if (rawResults !== null && typeof rawResults === 'object' && !Array.isArray(rawResults)) {
            pagination = paginationOf(rawResults.pagination)
          }
          deps.record('gpustack_benchmark', {
            api: 'management',
            method: 'GET',
            path: `/v2/benchmarks/${benchmarkId}/results`,
            ok: true,
          })
          return {
            ...empty,
            benchmarkId,
            benchmarks: [benchmarkRow(body)],
            detail: benchmarkDetail(body),
            metrics: benchmarkDetail(body).metrics,
            results: compactResultRows(resultRowsValue),
            report,
            pagination,
            message: `压测 #${benchmarkId} 结果 ${resultRowsValue.length} 行`,
            hint:
              resultRowsValue.length === 0
                ? '还没有结果：确认 state 已结束（action=get 或 wait），或查看 logs 排查。'
                : report.validitySufficient === false
                  ? '存在有效性警示：以 report.overall 与 recommendedRateAssessment 为准，不要把名义推荐当稳定点。'
                  : null,
          }
        }

        if (mode === 'wait') {
          const timeoutSec = clampInteger(args.timeoutSec, 600, 1, 3600)
          const pollIntervalSec = clampInteger(args.pollIntervalSec, 15, 1, 60)
          const returnOn = args.returnOn ?? 'terminal'
          const startedAt = Date.now()
          let attempts = 0
          let previous = null
          let snapshot = null
          let timedOut = false
          let outcome = 'terminal'
          let state = null
          let progress = null

          while (true) {
            attempts += 1
            snapshot = await readBenchmarkReport(client, benchmarkId, exec.signal)
            state = typeof snapshot.body.state === 'string' ? snapshot.body.state : null
            progress = typeof snapshot.body.progress === 'number' ? snapshot.body.progress : null
            if (isTerminalState(state)) {
              outcome = 'terminal'
              break
            }
            if (returnOn === 'firstPoint' && snapshot.report.points.length > 0) {
              outcome = 'firstPoint'
              break
            }
            if (
              returnOn === 'stateChange' &&
              previous !== null &&
              (previous.state !== state || previous.progress !== progress)
            ) {
              outcome = 'stateChange'
              break
            }
            if (previous === null) previous = { state, progress }
            const elapsed = Date.now() - startedAt
            if (elapsed >= timeoutSec * 1000) {
              timedOut = true
              outcome = 'timeout'
              break
            }
            await sleep(Math.min(pollIntervalSec * 1000, timeoutSec * 1000 - elapsed), exec.signal)
          }

          const grid = snapshot.report.points.filter((point) => point.isThroughputProbe !== true)
          const latestPoint =
            grid.length > 0 ? grid[grid.length - 1] : snapshot.report.points[snapshot.report.points.length - 1] ?? null
          const completedPoints = grid.filter((point) => point.fullyCompleted === true).length
          const validityAlerts = violationAlerts(snapshot.report)
          const elapsedSec = Math.round((Date.now() - startedAt) / 100) / 10
          const wait = {
            benchmarkId,
            state,
            progress,
            elapsedSec,
            attempts,
            timedOut,
            returnOn,
            outcome,
            latestPoint,
            completedPoints,
            pointsSeen: snapshot.report.points.length,
            validityAlerts,
            terminalSummary: isTerminalState(state)
              ? {
                  state,
                  stateMessage: typeof snapshot.body.state_message === 'string' ? snapshot.body.state_message : null,
                  message: snapshot.report.recommendedRateAssessment.message,
                  bestFullyCompletedPoint: snapshot.report.bestFullyCompletedPoint,
                }
              : null,
          }
          deps.record('gpustack_benchmark', {
            api: 'management',
            method: 'GET',
            path: `/v2/benchmarks/${benchmarkId}`,
            ok: true,
            durationMs: Date.now() - startedAt,
          })
          let hint = null
          if (timedOut) {
            hint = `等待超时（${timeoutSec}s）不是错误：state=${state ?? '未知'}，可再次调用 action=wait 继续等，或 action=get 看当前结果。`
          } else if (outcome === 'firstPoint') {
            hint = '已看到首个结果点；继续 action=wait 可等终态，不要重复 create。'
          } else if (outcome === 'stateChange') {
            hint = '已观察到 state/progress 变化；可再次 action=wait 继续等。'
          } else if (snapshot.report.validitySufficient === false) {
            hint = '压测已结束，但 validity=false：先看 report.incomplete 与 recommendedRateAssessment，不要把名义推荐当稳定点。'
          }
          return {
            ...empty,
            benchmarkId,
            benchmarks: [benchmarkRow(snapshot.body)],
            detail: benchmarkDetail(snapshot.body),
            metrics: benchmarkDetail(snapshot.body).metrics,
            results: compactResultRows(snapshot.rows ?? []),
            report: snapshot.report,
            wait,
            state,
            progress,
            elapsedSec,
            latestPoint,
            completedPoints,
            validityAlerts,
            timedOut,
            message: `等待压测 #${benchmarkId}：state=${state ?? '未知'}（${outcome}）`,
            hint,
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
          let snapshot = null
          try {
            snapshot = await readBenchmarkReport(client, benchmarkId, exec.signal)
          } catch (error) {
            if (error?.name === 'AbortError') throw error
            // The stop request succeeded; a follow-up read can fail temporarily.
          }
          // The PATCH response is the authoritative immediate state (the
          // follow-up GET may race the transition); use the read mainly for
          // results/validity.
          const currentRow =
            row.id !== null
              ? {
                  ...(snapshot !== null ? benchmarkRow(snapshot.body) : {}),
                  ...row,
                }
              : snapshot !== null
                ? benchmarkRow(snapshot.body)
                : row
          const pointsSeen = snapshot?.report?.points?.length ?? 0
          const completedPoints =
            snapshot?.report?.points?.filter((point) => point.fullyCompleted === true).length ?? 0
          return {
            ...empty,
            benchmarkId,
            benchmarks: currentRow.id === null ? [] : [currentRow],
            detail: snapshot !== null ? benchmarkDetail(snapshot.body) : null,
            metrics: snapshot?.report ? benchmarkDetail(snapshot.body).metrics : null,
            results: compactResultRows(snapshot?.rows ?? []),
            report: snapshot?.report ?? null,
            state: currentRow.state,
            progress: currentRow.progress,
            completedPoints: snapshot !== null ? completedPoints : null,
            notes:
              snapshot !== null
                ? [`停止请求后已读取 ${pointsSeen} 个结果点，其中 ${completedPoints} 个完整完成；部分结果保留在 results/report.points。`]
                : [],
            message: `已请求停止压测 #${benchmarkId}（state=${currentRow.state ?? '?'}）`,
            hint: typeof currentRow.state === 'string' && !isTerminalState(currentRow.state)
              ? '状态尚未稳定：稍后用 action=wait 或 action=get 确认已进入 stopped/completed；已完成的 results 已一并返回。'
              : currentRow.stateMessage !== null
                ? `停止/未完成原因：${currentRow.stateMessage}`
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
