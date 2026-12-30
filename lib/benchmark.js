/**
 * GPUStack benchmark (`/v2/benchmarks`) helpers shared by the typed tool and the
 * settings-page API.
 *
 * The server mixes measurement fields (null until the run finishes), run
 * configuration, and a full resource snapshot into one object. Everything here
 * maps that into small, stable JSON shapes so a tool result and a panel row can
 * be read without dumping the snapshot.
 */

import { GpuStackError } from './errors.js'
import { asInteger, asNumber, asString, formatTime } from './tools/common.js'

/** States reported by `/v2/benchmarks`. */
export const BENCHMARK_STATES = ['pending', 'queued', 'running', 'completed', 'stopped', 'error', 'unreachable']

/** Algorithms for arriving load. */
export const BENCHMARK_LOAD_TYPES = ['concurrency', 'fixed_rate']

/** Whether the run targets one instance or a model route. */
export const BENCHMARK_TARGET_MODES = ['model_instance', 'route']

/** Terminal states a benchmark can settle into without further progress. */
const TERMINAL_STATES = new Set(['completed', 'stopped', 'error', 'unreachable'])

export function isTerminalState(state) {
  return typeof state === 'string' && TERMINAL_STATES.has(state)
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function positiveInteger(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : null
}

/** Compact row used by list mode and the panel. */
export function benchmarkRow(entry) {
  const body = isPlainObject(entry) ? entry : {}
  // `/v2/benchmarks` already carries the mean metrics on the row itself.
  return {
    id: asInteger(body.id),
    name: asString(body.name),
    state: asString(body.state),
    stateMessage: asString(body.state_message),
    progress: asNumber(body.progress),
    modelName: asString(body.model_name),
    modelInstanceName: asString(body.model_instance_name),
    targetMode: asString(body.target_mode),
    profile: asString(body.profile),
    loadType: asString(body.load_type),
    requestRate: asInteger(body.request_rate),
    datasetInputTokens: asInteger(body.dataset_input_tokens),
    datasetOutputTokens: asInteger(body.dataset_output_tokens),
    requestTotal: asInteger(body.request_total),
    requestSuccessful: asInteger(body.request_successful),
    requestErrored: asInteger(body.request_errored),
    requestIncomplete: asInteger(body.request_incomplete),
    recommendedRate: asNumber(body.recommended_rate),
    peakRate: asNumber(body.peak_rate),
    validitySufficient: body.validity && typeof body.validity.sufficient === 'boolean' ? body.validity.sufficient : null,
    validityWarnings:
      body.validity && Array.isArray(body.validity.warnings)
        ? body.validity.warnings.map((warning) =>
            typeof warning === 'string' ? warning : typeof warning?.code === 'string' ? warning.code : String(warning),
          )
        : [],
    ttftMeanMs: asNumber(body.time_to_first_token_mean),
    ttftP95Ms: asNumber(body.time_to_first_token_p95),
    tpotMeanMs: asNumber(body.time_per_output_token_mean),
    tpotP95Ms: asNumber(body.time_per_output_token_p95),
    latencyMeanMs: asNumber(body.request_latency_mean),
    latencyP95Ms: asNumber(body.request_latency_p95),
    rpsMean: asNumber(body.requests_per_second_mean),
    tokensPerSecondMean: asNumber(body.tokens_per_second_mean),
    workerId: asInteger(body.worker_id),
    clusterId: asInteger(body.cluster_id),
    createdAt: formatTime(body.created_at),
    updatedAt: formatTime(body.updated_at),
  }
}

/** Measurements exactly as the server names them, camelCased. */
export function benchmarkMetrics(entry) {
  const body = isPlainObject(entry) ? entry : {}
  const decodeInterTokenMean = asNumber(body.inter_token_latency_mean)
  return {
    requestsPerSecondMean: asNumber(body.requests_per_second_mean),
    requestLatencyMean: asNumber(body.request_latency_mean),
    requestLatencyP95: asNumber(body.request_latency_p95),
    requestLatencyP99: asNumber(body.request_latency_p99),
    ttftMean: asNumber(body.time_to_first_token_mean),
    ttftP95: asNumber(body.time_to_first_token_p95),
    ttftP99: asNumber(body.time_to_first_token_p99),
    tpotMean: asNumber(body.time_per_output_token_mean),
    tpotP95: asNumber(body.time_per_output_token_p95),
    tpotP99: asNumber(body.time_per_output_token_p99),
    interTokenLatencyMean: asNumber(body.inter_token_latency_mean),
    itlPerChunkMean: asNumber(body.itl_per_chunk_mean),
    itlPerChunkP95: asNumber(body.itl_per_chunk_p95),
    itlPerChunkP99: asNumber(body.itl_per_chunk_p99),
    itlPerChunkMax: asNumber(body.itl_per_chunk_max),
    tokensPerSecondMean: asNumber(body.tokens_per_second_mean),
    outputTokensPerSecondMean: asNumber(body.output_tokens_per_second_mean),
    inputTokensPerSecondMean: asNumber(body.input_tokens_per_second_mean),
    concurrencyMean: asNumber(body.request_concurrency_mean),
    concurrencyMax: asNumber(body.request_concurrency_max),
    requestTotal: asInteger(body.request_total),
    requestSuccessful: asInteger(body.request_successful),
    requestErrored: asInteger(body.request_errored),
    requestIncomplete: asInteger(body.request_incomplete),
    peakRate: asNumber(body.peak_rate),
    recommendedRate: asNumber(body.recommended_rate),
    sloMetRate: asNumber(body.slo_met_rate),
    // Explicit semantic aliases. The legacy keys above remain for callers
    // written against 1.x, but new displays should not abbreviate either
    // time_per_output_token or decode inter-token latency as "TPOT".
    decodeInterTokenMeanMs: decodeInterTokenMean,
    decodeInterTokenP95Ms: asNumber(body.inter_token_latency_p95),
    decodeInterTokenP99Ms: asNumber(body.inter_token_latency_p99),
    timePerOutputTokenMeanMs: asNumber(body.time_per_output_token_mean),
    timePerOutputTokenP95Ms: asNumber(body.time_per_output_token_p95),
    timePerOutputTokenP99Ms: asNumber(body.time_per_output_token_p99),
    chunkItlMeanMs: asNumber(body.itl_per_chunk_mean),
    chunkItlP95Ms: asNumber(body.itl_per_chunk_p95),
    chunkItlP99Ms: asNumber(body.itl_per_chunk_p99),
    chunkItlMaxMs: asNumber(body.itl_per_chunk_max),
    outputTokensPerSecond: asNumber(body.output_tokens_per_second_mean),
    singleStreamOutputTokPerSec:
      decodeInterTokenMean !== null && decodeInterTokenMean > 0 ? 1000 / decodeInterTokenMean : null,
  }
}

/**
 * Detail view: run configuration plus metrics. The embedded `snapshot` (whole
 * worker/GPU/model state at run time) is deliberately dropped; use
 * `gpustack_request GET /v2/benchmarks/{id}` when it is needed.
 */
export function benchmarkDetail(entry) {
  const body = isPlainObject(entry) ? entry : {}
  return {
    ...benchmarkRow(body),
    description: asString(body.description),
    datasetName: asString(body.dataset_name),
    datasetSeed: asInteger(body.dataset_seed),
    requestRate: asInteger(body.request_rate),
    totalRequests: asInteger(body.total_requests),
    maxSeconds: asNumber(body.max_seconds),
    stages: Array.isArray(body.stages) ? body.stages : [],
    autoTune: typeof body.auto_tune === 'boolean' ? body.auto_tune : null,
    lowerBound: asNumber(body.lower_bound),
    upperBound: asNumber(body.upper_bound),
    maxPoints: asInteger(body.max_points),
    maxTotalSeconds: asNumber(body.max_total_seconds),
    turns: asInteger(body.turns),
    warmup: asNumber(body.warmup),
    cooldown: asNumber(body.cooldown),
    prefixBuckets: Array.isArray(body.prefix_buckets) ? body.prefix_buckets : [],
    maxErrors: asInteger(body.max_errors),
    maxErrorRate: asNumber(body.max_error_rate),
    stopOnSaturation: typeof body.stop_on_saturation === 'boolean' ? body.stop_on_saturation : null,
    validity: isPlainObject(body.validity) ? body.validity : null,
    recommendedRate: asNumber(body.recommended_rate),
    peakRate: asNumber(body.peak_rate),
    requestIncomplete: asInteger(body.request_incomplete),
    metrics: benchmarkMetrics(body),
  }
}

function requireText(value, field) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new GpuStackError('INVALID_ARGS', `${field} 为空`, { hint: `请提供 ${field}。` })
  }
  return value.trim()
}

function optionalPositiveInteger(value, field) {
  if (value === undefined || value === null) return null
  const integer = positiveInteger(value)
  if (integer === null) {
    throw new GpuStackError('INVALID_ARGS', `${field} 必须是正整数`, { hint: `例如 ${field}=1024。` })
  }
  return integer
}

function optionalPositiveNumber(value, field) {
  if (value === undefined || value === null) return null
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new GpuStackError('INVALID_ARGS', `${field} 必须是正数`, { hint: `例如 ${field}=600。` })
  }
  return value
}

/** Normalize one stage object; unknown keys are rejected rather than forwarded. */
export function normalizeStages(stages) {
  if (stages === undefined || stages === null) return null
  if (!Array.isArray(stages)) {
    throw new GpuStackError('INVALID_ARGS', 'stages 必须是数组', {
      hint: '例如 [{"rate":1,"max_requests":8,"max_seconds":600}]。',
    })
  }
  return stages.map((stage, index) => {
    if (!isPlainObject(stage)) {
      throw new GpuStackError('INVALID_ARGS', `stages[${index}] 必须是对象`, {
        hint: '允许字段：rate、max_requests、max_seconds。',
      })
    }
    const entry = {}
    for (const key of Object.keys(stage)) {
      if (!['rate', 'max_requests', 'max_seconds'].includes(key)) {
        throw new GpuStackError('INVALID_ARGS', `stages[${index}] 含未知字段：${key}`, {
          hint: '允许字段：rate、max_requests、max_seconds。',
        })
      }
    }
    if (stage.rate !== undefined && stage.rate !== null) {
      const rate = optionalPositiveNumber(stage.rate, `stages[${index}].rate`)
      if (rate !== null) entry.rate = rate
    }
    if (stage.max_requests !== undefined && stage.max_requests !== null) {
      const maxRequests = optionalPositiveInteger(stage.max_requests, `stages[${index}].max_requests`)
      if (maxRequests !== null) entry.max_requests = maxRequests
    }
    if (stage.max_seconds !== undefined && stage.max_seconds !== null) {
      const maxSeconds = optionalPositiveNumber(stage.max_seconds, `stages[${index}].max_seconds`)
      if (maxSeconds !== null) entry.max_seconds = maxSeconds
    }
    if (Object.keys(entry).length === 0) {
      throw new GpuStackError('INVALID_ARGS', `stages[${index}] 没有任何有效字段`, {
        hint: '至少提供 rate、max_requests 或 max_seconds。',
      })
    }
    return entry
  })
}

/**
 * Build the `BenchmarkCreate` body from tool/panel arguments.
 *
 * `model_instance` targets need a `modelId` (resolved server-side to an
 * instance); `route` targets need a `routeName`. Everything else is optional
 * and only sent when the caller provided it.
 */
export function buildBenchmarkBody(args = {}) {
  const name = requireText(args.name, 'name')
  const targetMode = args.targetMode === undefined ? 'model_instance' : args.targetMode
  if (!BENCHMARK_TARGET_MODES.includes(targetMode)) {
    throw new GpuStackError('INVALID_ARGS', `targetMode 必须是 ${BENCHMARK_TARGET_MODES.join(' / ')}`, {
      hint: 'model_instance 表示压某个实例，route 表示压模型路由。',
    })
  }
  const loadType = args.loadType === undefined || args.loadType === null ? null : args.loadType
  if (loadType !== null && !BENCHMARK_LOAD_TYPES.includes(loadType)) {
    throw new GpuStackError('INVALID_ARGS', `loadType 必须是 ${BENCHMARK_LOAD_TYPES.join(' / ')}`, {
      hint: 'concurrency 按并发加压，fixed_rate 按固定 QPS 加压。',
    })
  }

  const body = { name, target_mode: targetMode }
  if (args.description !== undefined && args.description !== null) body.description = String(args.description)
  if (args.profile !== undefined && args.profile !== null) body.profile = String(args.profile)
  if (args.clusterId !== undefined && args.clusterId !== null) {
    const clusterId = optionalPositiveInteger(args.clusterId, 'clusterId')
    if (clusterId !== null) body.cluster_id = clusterId
  }
  if (args.workerId !== undefined && args.workerId !== null) {
    const workerId = optionalPositiveInteger(args.workerId, 'workerId')
    if (workerId !== null) body.worker_id = workerId
  }

  if (targetMode === 'model_instance') {
    const modelId = optionalPositiveInteger(args.modelId, 'modelId')
    if (modelId === null) {
      throw new GpuStackError('INVALID_ARGS', 'model_instance 模式需要 modelId', {
        hint: '先用 gpustack_models 查模型 id；面板里从下拉框选择。',
      })
    }
    body.model_id = modelId
    if (args.modelName !== undefined && args.modelName !== null) body.model_name = String(args.modelName)
  } else {
    const routeName = requireText(args.routeName, 'routeName')
    body.route_name = routeName
  }

  if (args.datasetName !== undefined && args.datasetName !== null) body.dataset_name = String(args.datasetName)
  const datasetInput = optionalPositiveInteger(args.datasetInputTokens, 'datasetInputTokens')
  if (datasetInput !== null) body.dataset_input_tokens = datasetInput
  const datasetOutput = optionalPositiveInteger(args.datasetOutputTokens, 'datasetOutputTokens')
  if (datasetOutput !== null) body.dataset_output_tokens = datasetOutput
  if (args.datasetSeed !== undefined && args.datasetSeed !== null) {
    const seed = optionalPositiveInteger(args.datasetSeed, 'datasetSeed')
    if (seed !== null) body.dataset_seed = seed
  }
  for (const [argKey, bodyKey] of [
    ['datasetSeedRandom', 'dataset_seed_random'],
    ['datasetSeedIncrement', 'dataset_seed_increment'],
    ['stopOnSaturation', 'stop_on_saturation'],
  ]) {
    if (typeof args[argKey] === 'boolean') body[bodyKey] = args[argKey]
  }
  for (const [argKey, bodyKey] of [
    ['datasetInputStdev', 'dataset_input_stdev'],
    ['datasetInputMin', 'dataset_input_min'],
    ['datasetInputMax', 'dataset_input_max'],
    ['datasetOutputStdev', 'dataset_output_stdev'],
    ['datasetOutputMin', 'dataset_output_min'],
    ['datasetOutputMax', 'dataset_output_max'],
  ]) {
    if (args[argKey] === undefined || args[argKey] === null) continue
    if (typeof args[argKey] !== 'number' || !Number.isFinite(args[argKey]) || args[argKey] < 0) {
      throw new GpuStackError('INVALID_ARGS', `${argKey} 必须是非负数`, { hint: '填入数据集长度分布的最小/最大/标准差。' })
    }
    body[bodyKey] = args[argKey]
  }

  if (loadType !== null) body.load_type = loadType
  const requestRate = optionalPositiveInteger(args.requestRate, 'requestRate')
  if (requestRate !== null) body.request_rate = requestRate
  const totalRequests = optionalPositiveInteger(args.totalRequests, 'totalRequests')
  if (totalRequests !== null) body.total_requests = totalRequests
  const maxSeconds = optionalPositiveNumber(args.maxSeconds, 'maxSeconds')
  if (maxSeconds !== null) body.max_seconds = maxSeconds

  const stages = normalizeStages(args.stages)
  if (stages !== null) {
    body.stages = stages
  } else if (args.maxRequests !== undefined || args.maxSeconds !== undefined) {
    const stage = {}
    const maxRequests = optionalPositiveInteger(args.maxRequests, 'maxRequests')
    if (maxRequests !== null) stage.max_requests = maxRequests
    const stageSeconds = optionalPositiveNumber(args.stageMaxSeconds ?? args.maxSeconds, 'stageMaxSeconds')
    if (stageSeconds !== null) stage.max_seconds = stageSeconds
    if (requestRate !== null) stage.rate = requestRate
    body.stages = [stage]
  }

  const autoTune = args.autoTune
  if (autoTune === true) {
    body.auto_tune = true
    body.lower_bound = optionalPositiveNumber(args.lowerBound, 'lowerBound') ?? 1
    body.upper_bound = optionalPositiveNumber(args.upperBound, 'upperBound') ?? 64
    body.max_points = optionalPositiveInteger(args.maxPoints, 'maxPoints') ?? 10
    if (args.maxTotalSeconds !== undefined && args.maxTotalSeconds !== null) {
      body.max_total_seconds = optionalPositiveNumber(args.maxTotalSeconds, 'maxTotalSeconds')
    }
  }
  if (args.turns !== undefined && args.turns !== null) {
    body.turns = optionalPositiveInteger(args.turns, 'turns')
  }
  for (const [argKey, bodyKey] of [
    ['sloAvgTtftMs', 'slo_avg_ttft_ms'],
    ['sloAvgTpotMs', 'slo_avg_tpot_ms'],
    ['sloP95TtftMs', 'slo_p95_ttft_ms'],
    ['sloP95TpotMs', 'slo_p95_tpot_ms'],
    ['sloP99TtftMs', 'slo_p99_ttft_ms'],
    ['sloP99TpotMs', 'slo_p99_tpot_ms'],
    ['sloAvgLatencyMs', 'slo_avg_latency_ms'],
    ['sloP95LatencyMs', 'slo_p95_latency_ms'],
    ['sloP99LatencyMs', 'slo_p99_latency_ms'],
  ]) {
    const value = optionalPositiveNumber(args[argKey], argKey)
    if (value !== null) body[bodyKey] = value
  }
  if (args.prefixBuckets !== undefined && args.prefixBuckets !== null) body.prefix_buckets = args.prefixBuckets
  if (args.maxErrors !== undefined && args.maxErrors !== null) {
    body.max_errors = optionalPositiveInteger(args.maxErrors, 'maxErrors')
  }
  if (args.maxErrorRate !== undefined && args.maxErrorRate !== null) {
    if (typeof args.maxErrorRate !== 'number' || !Number.isFinite(args.maxErrorRate) || args.maxErrorRate < 0 || args.maxErrorRate > 1) {
      throw new GpuStackError('INVALID_ARGS', 'maxErrorRate 必须是 0～1 之间的比例', {
        hint: '例如 0.05 表示最多允许 5% 的错误。',
      })
    }
    body.max_error_rate = args.maxErrorRate
  }

  // warmup/cooldown are percent-of-requests in the GPUStack UI but the API
  // treats values < 1 as a ratio and >= 1 as an absolute request count. The
  // explicit *Percent arguments remove that ambiguity. 100% cannot be encoded
  // as ratio 1 (the API would read that as one request), so reject it.
  if (args.warmup != null && args.warmupPercent != null) {
    throw new GpuStackError('INVALID_ARGS', 'warmup 与 warmupPercent 不能同时提供', {
      hint: '百分比用 warmupPercent（如 10）；绝对请求数用旧字段 warmup（如 1 表示 1 个请求）。',
    })
  }
  if (args.cooldown != null && args.cooldownPercent != null) {
    throw new GpuStackError('INVALID_ARGS', 'cooldown 与 cooldownPercent 不能同时提供', {
      hint: '百分比用 cooldownPercent（如 10）；绝对请求数用旧字段 cooldown。',
    })
  }
  if (args.warmupPercent !== undefined && args.warmupPercent !== null) {
    body.warmup = percentAsRatio(args.warmupPercent, 'warmupPercent')
  } else if (args.warmup !== undefined && args.warmup !== null) {
    body.warmup = optionalPositiveNumber(args.warmup, 'warmup')
  }
  if (args.cooldownPercent !== undefined && args.cooldownPercent !== null) {
    body.cooldown = percentAsRatio(args.cooldownPercent, 'cooldownPercent')
  } else if (args.cooldown !== undefined && args.cooldown !== null) {
    body.cooldown = optionalPositiveNumber(args.cooldown, 'cooldown')
  }
  return body
}

function percentAsRatio(value, field) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value >= 100) {
    throw new GpuStackError('INVALID_ARGS', `${field} 必须是大于 0 且小于 100 的百分比`, {
      hint: '例如 10 表示 10%，API 会收到 0.1。需要 100% 请改用旧字段 warmup/cooldown 的绝对请求数语义。',
    })
  }
  return Math.round(value * 100) / 10_000
}

/** Human-readable warmup/cooldown semantics for the create response. */
export function describeWarmupArgs(args, body) {
  const notes = []
  const one = (percentArg, legacyArg, bodyArg) => {
    if (args[percentArg] !== undefined && args[percentArg] !== null) {
      notes.push(
        `${percentArg}=${args[percentArg]}% 已转换为 API ${bodyArg}=${body[bodyArg]}（runner --${bodyArg} ${JSON.stringify({ percent: body[bodyArg], mode: 'requests' })}）。`,
      )
    } else if (args[legacyArg] !== undefined && args[legacyArg] !== null) {
      notes.push(
        `${legacyArg}=${args[legacyArg]} 沿用旧语义：小于 1 是比例，大于等于 1 是绝对请求数（例如 1 是一个请求，不是 100%）。`,
      )
    }
  }
  one('warmupPercent', 'warmup', 'warmup')
  one('cooldownPercent', 'cooldown', 'cooldown')
  return notes
}

/** One benchmark result row: `GET /results` may return a list or an envelope. */
export function resultRows(payload) {
  if (Array.isArray(payload)) return payload
  if (isPlainObject(payload) && Array.isArray(payload.items)) return payload.items
  return []
}

/**
 * Strip the bulky guidellm `raw_metrics` payload from result rows while
 * keeping all measurement fields and their original names. The normalized
 * BenchmarkReport is still the preferred compact view; raw_metrics remains
 * available through gpustack_request for a targeted investigation.
 */
export function compactResultRows(payload) {
  return resultRows(payload).map((row) => {
    if (!isPlainObject(row) || !Object.hasOwn(row, 'raw_metrics')) return row
    const { raw_metrics: _rawMetrics, ...rest } = row
    return rest
  })
}

/**
 * Benchmark logs arrive either as plain text or as a JSON envelope
 * (`{logs: [...]}` / `{logs: "..."}` / `{content: "..."}`).
 */
export function logText(result) {
  const payload = result?.json
  if (typeof payload === 'string') return { text: payload, truncated: false }
  if (isPlainObject(payload)) {
    const candidate = payload.logs ?? payload.content ?? payload.text ?? payload.data
    if (typeof candidate === 'string') return { text: candidate, truncated: false }
    if (Array.isArray(candidate)) {
      const lines = candidate.map((entry) => (typeof entry === 'string' ? entry : JSON.stringify(entry)))
      return { text: lines.join('\n'), truncated: false }
    }
  }
  if (typeof result?.text === 'string' && result.text.length > 0) {
    return { text: result.text, truncated: result.truncated === true }
  }
  return { text: '', truncated: false }
}
