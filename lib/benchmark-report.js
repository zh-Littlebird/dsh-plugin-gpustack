/**
 * Turn GPUStack's large benchmark payload into a compact, trustworthy report.
 *
 * Three distinctions matter more than any single number:
 * - the platform's nominal recommendation is not a guarantee of a healthy run;
 * - "time per output token" includes TTFT, while decode inter-token latency
 *   does not, and chunk ITL is yet another measurement;
 * - an incomplete request is not a completed request, even when errored=0.
 *
 * Missing fields stay null ("not reported"), never zero.
 */

import { asInteger, asNumber, asString } from './tools/common.js'

const TERMINAL_BENCHMARK_STATES = new Set(['completed', 'stopped', 'error', 'unreachable'])
const THROUGHPUT_PROBE = 'throughput'

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function percent(part, whole) {
  if (part === null || whole === null || whole <= 0) return null
  return Math.round((part / whole) * 1000) / 10
}

function filterRows(rows) {
  return Array.isArray(rows) ? rows.filter((row) => isPlainObject(row)) : []
}

function isThroughputProbe(row) {
  return asString(row.strategy_type) === THROUGHPUT_PROBE || asNumber(row.rate) === null
}

function completenessOf(row) {
  const total = asInteger(row.request_total)
  const successful = asInteger(row.request_successful)
  const incomplete = asInteger(row.request_incomplete)
  const errored = asInteger(row.request_errored)
  return {
    total,
    successful,
    incomplete,
    errored,
    successRate: percent(successful, total),
    incompleteRate: percent(incomplete, total),
    fullyCompleted:
      total !== null && successful !== null && incomplete !== null && errored !== null
        ? total > 0 && successful === total && incomplete === 0 && errored === 0
        : null,
  }
}

/** Normalize one `/results` row (no raw_metrics, no ambiguous TPOT label). */
export function normalizeBenchmarkPoint(row, entry = {}) {
  const body = isPlainObject(row) ? row : {}
  const strategy = asString(body.strategy_type)
  const offeredRate = asNumber(body.rate)
  const detailLoadType = asString(entry.load_type)
  const loadType =
    strategy === 'constant'
      ? 'fixed_rate'
      : strategy === 'concurrent' || strategy === 'concurrency'
        ? 'concurrency'
        : strategy ?? detailLoadType
  const isConcurrency = loadType === 'concurrency' || strategy === 'concurrent'
  const completeness = completenessOf(body)
  const decodeMean = asNumber(body.inter_token_latency_mean)
  return {
    pointId: asInteger(body.id),
    sequence: asInteger(body.sequence),
    inputTokens: asInteger(body.input_tokens),
    loadType,
    offeredRate,
    rate: offeredRate,
    offeredConcurrency: isConcurrency ? offeredRate : null,
    isThroughputProbe: isThroughputProbe(body),
    ...completeness,
    ttftMeanMs: asNumber(body.time_to_first_token_mean),
    ttftP95Ms: asNumber(body.time_to_first_token_p95),
    ttftP99Ms: asNumber(body.time_to_first_token_p99),
    decodeInterTokenMeanMs: decodeMean,
    decodeInterTokenP95Ms: asNumber(body.inter_token_latency_p95),
    decodeInterTokenP99Ms: asNumber(body.inter_token_latency_p99),
    // The server/guidellm name says exactly what this is: TTFT is amortized in.
    timePerOutputTokenMeanMs: asNumber(body.time_per_output_token_mean),
    timePerOutputTokenP95Ms: asNumber(body.time_per_output_token_p95),
    timePerOutputTokenP99Ms: asNumber(body.time_per_output_token_p99),
    chunkItlMeanMs: asNumber(body.itl_per_chunk_mean),
    chunkItlP95Ms: asNumber(body.itl_per_chunk_p95),
    chunkItlP99Ms: asNumber(body.itl_per_chunk_p99),
    chunkItlMaxMs: asNumber(body.itl_per_chunk_max),
    outputTokensPerSecond: asNumber(body.output_tokens_per_second_mean),
    totalTokensPerSecond: asNumber(body.tokens_per_second_mean),
    // Decode-only single-stream speed inferred from the reported interval.
    singleStreamOutputTokPerSec: decodeMean !== null && decodeMean > 0 ? 1000 / decodeMean : null,
    requestLatencyMeanMs: asNumber(body.request_latency_mean),
    requestLatencyP95Ms: asNumber(body.request_latency_p95),
    requestConcurrencyMean: asNumber(body.request_concurrency_mean),
    requestConcurrencyMax: asNumber(body.request_concurrency_max),
    sloMetRate: asNumber(body.slo_met_rate),
  }
}

function validityOf(entry) {
  const raw = entry.validity
  if (!isPlainObject(raw)) return null
  const warnings = Array.isArray(raw.warnings)
    ? raw.warnings.map((warning) => {
        if (typeof warning === 'string') return warning
        if (isPlainObject(warning) && typeof warning.code === 'string') return warning.code
        return String(warning)
      })
    : []
  const warningDetails = Array.isArray(raw.warnings)
    ? raw.warnings.map((warning) =>
        typeof warning === 'string' ? { code: warning, params: null } : isPlainObject(warning) ? warning : null,
      ).filter(Boolean)
    : []
  return {
    sufficient: typeof raw.sufficient === 'boolean' ? raw.sufficient : null,
    warnings,
    warningDetails,
    coverageApplicable: typeof raw.coverage_applicable === 'boolean' ? raw.coverage_applicable : null,
    primaryPoint: isPlainObject(raw.primary_point) ? raw.primary_point : null,
    peakPoint: isPlainObject(raw.peak_point) ? raw.peak_point : null,
    stopReason: asString(raw.stop_reason),
    bracketReason: asString(raw.bracket_reason),
    stoppedAt: asInteger(raw.stopped_at),
    probeRelaxed: asInteger(raw.probe_relaxed),
  }
}

const WARNING_MESSAGES = {
  point_high_error: '高负载点错误/未完成比例过高',
  budget_exhausted: '搜索预算耗尽，未收敛到稳定区间',
  insufficient_data: '数据不足，无法判断有效性',
  no_slo_targets: '没有设置 SLO 约束',
}

export function describeValidityWarning(code) {
  if (typeof code !== 'string') return String(code)
  return WARNING_MESSAGES[code] ?? code
}

function pickBestFullyCompletedPoint(points) {
  const complete = points.filter(
    (point) =>
      point.fullyCompleted === true &&
      point.isThroughputProbe !== true &&
      point.offeredRate !== null &&
      point.offeredRate > 0,
  )
  if (complete.length === 0) return null
  return complete.slice().sort((a, b) => {
    if (b.offeredRate !== a.offeredRate) return b.offeredRate - a.offeredRate
    if (b.outputTokensPerSecond !== a.outputTokensPerSecond) {
      return (b.outputTokensPerSecond ?? -Infinity) - (a.outputTokensPerSecond ?? -Infinity)
    }
    return (a.ttftMeanMs ?? Infinity) - (b.ttftMeanMs ?? Infinity)
  })[0]
}

function findRecommendedPoint(points, entry) {
  const rate = asNumber(entry.recommended_rate)
  if (rate === null) return null
  const primary = isPlainObject(entry.validity) && isPlainObject(entry.validity.primary_point)
    ? entry.validity.primary_point
    : null
  const grid = points.filter((point) => !point.isThroughputProbe && point.offeredRate === rate)
  if (grid.length === 0) return null
  if (primary !== null) {
    const exact = grid.find(
      (point) =>
        (primary.sequence === undefined || point.sequence === primary.sequence) &&
        (primary.input_tokens === undefined || point.inputTokens === primary.input_tokens),
    )
    if (exact !== undefined) return exact
  }
  return grid[0]
}

function overallFromPoints(points) {
  const grid = points.filter((point) => point.isThroughputProbe !== true)
  if (grid.length === 0) return null
  const sum = (key) =>
    grid.every((point) => point[key] !== null) ? grid.reduce((total, point) => total + point[key], 0) : null
  const total = sum('total')
  const successful = sum('successful')
  const incomplete = sum('incomplete')
  const errored = sum('errored')
  return {
    source: 'results',
    pointCount: grid.length,
    total,
    successful,
    incomplete,
    errored,
    successRate: percent(successful, total),
    incompleteRate: percent(incomplete, total),
  }
}

function overallFromDetail(entry) {
  if (asInteger(entry.request_total) === null) return null
  return {
    source: 'benchmark_fields',
    pointCount: null,
    ...completenessOf(entry),
  }
}

/**
 * Build the normalized BenchmarkReport.
 *
 * @param {Record<string, any>} entry raw `/v2/benchmarks/{id}` object
 * @param {unknown[] | null | undefined} rows raw `/results` rows when available
 */
export function buildBenchmarkReport(entry, rows) {
  const body = isPlainObject(entry) ? entry : {}
  const haveRows = Array.isArray(rows)
  const points = filterRows(rows).map((row) => normalizeBenchmarkPoint(row, body))
  const validity = validityOf(body)
  const overall = haveRows ? overallFromPoints(points) : overallFromDetail(body)
  const recommendedPoint = findRecommendedPoint(points, body)
  const recommendedRate = asNumber(body.recommended_rate)
  const peakRate = asNumber(body.peak_rate)
  const terminal = typeof body.state === 'string' && TERMINAL_BENCHMARK_STATES.has(body.state)
  const isConcurrency =
    body.load_type === 'concurrency' || String(body.load_type ?? '').includes('concurr') || points.some((point) => point.loadType === 'concurrency')
  const rateUnit = isConcurrency ? '并发流' : 'req/s'
  const rateWithUnit = (value) => `${value} ${rateUnit}`

  const warningCodes = validity?.warnings ?? []
  const lowCompletion =
    (overall?.incompleteRate !== null && overall?.incompleteRate !== undefined && overall.incompleteRate > 5) ||
    (overall?.total !== null && overall?.total !== undefined && overall.total > 0 &&
      overall?.errored !== null && overall?.errored !== undefined && (overall.errored / overall.total) * 100 > 5)
  const invalid = validity?.sufficient === false || lowCompletion
  const usableForCapacityConclusion =
    validity?.sufficient === null || validity?.sufficient === undefined
      ? invalid
        ? false
        : null
      : validity.sufficient === true && !lowCompletion && terminal

  let assessmentMessage
  if (recommendedRate === null) {
    assessmentMessage = '服务端未给出平台名义推荐值。'
  } else {
    const point = recommendedPoint
    const rateLabel = `平台名义推荐 ${rateWithUnit(recommendedRate)}`
    if (terminal !== true) {
      assessmentMessage = `${rateLabel}（压测尚未结束，结论可能变化）`
    } else if (invalid) {
      const pointText =
        point?.successful !== null && point?.total !== null
          ? `该点仅${Math.round(point.successRate ?? 0)}%完成（${point.successful}/${point.total}，incomplete=${point.incomplete}）`
          : '该点缺少完整率数据'
      const validityText =
        validity?.sufficient === false
          ? `validity.sufficient=false（${warningCodes.join(', ')}）`
          : '全网格 incomplete 比例超过 5%'
      assessmentMessage = `${rateLabel}；${pointText}，且全网格 incomplete=${overall?.incomplete ?? '?'}、${validityText}；不可作为稳定点或容量结论。`
    } else {
      assessmentMessage = `${rateLabel}；有效性检查通过，但仍需结合 TTFT/SLO 与实际业务目标判断。`
    }
  }

  const best = pickBestFullyCompletedPoint(points)
  return {
    terminal,
    validity,
    validitySufficient: validity?.sufficient ?? null,
    validityWarnings: warningCodes,
    overall,
    // Convenience top-level completeness fields used by the compact renderer.
    total: overall?.total ?? null,
    successful: overall?.successful ?? null,
    incomplete: overall?.incomplete ?? null,
    errored: overall?.errored ?? null,
    successRate: overall?.successRate ?? null,
    incompleteRate: overall?.incompleteRate ?? null,
    recommendedRate,
    peakRate,
    recommendedPoint,
      recommendedRateAssessment: {
        label: 'platform_nominal',
        rate: recommendedRate,
        rateUnit,
        validitySufficient: validity?.sufficient ?? null,
      usableForCapacityConclusion,
      message: assessmentMessage,
    },
    bestFullyCompletedPoint: best,
    bestFullyCompletedNote:
      best !== null
        ? `最高负载的完整完成点：${rateWithUnit(best.offeredRate)}（incomplete=0, errored=0, successRate=100%）`
        : haveRows
          ? '没有完整完成点（要求 successful=total、incomplete=0、errored=0）'
          : '尚无 /results 数据，无法判断完整完成点',
    points,
    notes: [
      '平台 recommendedRate 是名义推荐，不等于健康/稳定点。',
      'decodeInterTokenMeanMs 是 decode-only 每 token 间隔；timePerOutputTokenMeanMs 含 TTFT 摊薄；chunkItl* 是流式相邻 chunk 间隔。',
      ...(lowCompletion ? ['全网格 incomplete 比例超过 5%，有效性不足。'] : []),
    ],
  }
}
