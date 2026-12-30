/**
 * Resolve benchmark profile defaults before building a create request.
 *
 * GPUStack's `Max Throughput` profile documents its dataset and search bounds
 * in the profile, but a create request that only names the profile does not
 * inherit them. Reading `/v2/benchmark-profiles/default-config` and merging the
 * defaults unless the caller set an override avoids hand-copying values and
 * makes the actual request visible before it consumes GPU time.
 */

/** Server default-config key -> benchmark tool argument key. */
export const PROFILE_ARG_FIELDS = [
  ['load_type', 'loadType'],
  ['auto_tune', 'autoTune'],
  ['dataset_name', 'datasetName'],
  ['dataset_input_tokens', 'datasetInputTokens'],
  ['dataset_output_tokens', 'datasetOutputTokens'],
  ['dataset_seed', 'datasetSeed'],
  ['dataset_seed_random', 'datasetSeedRandom'],
  ['dataset_seed_increment', 'datasetSeedIncrement'],
  ['dataset_input_stdev', 'datasetInputStdev'],
  ['dataset_input_min', 'datasetInputMin'],
  ['dataset_input_max', 'datasetInputMax'],
  ['dataset_output_stdev', 'datasetOutputStdev'],
  ['dataset_output_min', 'datasetOutputMin'],
  ['dataset_output_max', 'datasetOutputMax'],
  ['lower_bound', 'lowerBound'],
  ['upper_bound', 'upperBound'],
  ['max_points', 'maxPoints'],
  ['max_total_seconds', 'maxTotalSeconds'],
  ['slo_avg_ttft_ms', 'sloAvgTtftMs'],
  ['slo_avg_tpot_ms', 'sloAvgTpotMs'],
  ['slo_p95_ttft_ms', 'sloP95TtftMs'],
  ['slo_p95_tpot_ms', 'sloP95TpotMs'],
  ['slo_p99_ttft_ms', 'sloP99TtftMs'],
  ['slo_p99_tpot_ms', 'sloP99TpotMs'],
  ['slo_avg_latency_ms', 'sloAvgLatencyMs'],
  ['slo_p95_latency_ms', 'sloP95LatencyMs'],
  ['slo_p99_latency_ms', 'sloP99LatencyMs'],
  ['prefix_buckets', 'prefixBuckets'],
  ['turns', 'turns'],
  ['max_errors', 'maxErrors'],
  ['max_error_rate', 'maxErrorRate'],
  ['stop_on_saturation', 'stopOnSaturation'],
]

/** Necessary fields to fill when an older server returns a partial profile. */
const FALLBACKS = {
  'max throughput': {
    load_type: 'fixed_rate',
    auto_tune: true,
    dataset_name: 'Random',
    dataset_input_tokens: 1024,
    dataset_output_tokens: 128,
    dataset_seed_increment: true,
    lower_bound: 4,
    upper_bound: 8192,
    max_points: 15,
    max_total_seconds: 3600,
  },
  'meet latency slo': {
    load_type: 'concurrency',
    auto_tune: true,
    dataset_name: 'Random',
    dataset_input_tokens: 128,
    dataset_output_tokens: 128,
    dataset_seed_increment: true,
    slo_avg_ttft_ms: 500,
    slo_avg_tpot_ms: 50,
    lower_bound: 4,
    upper_bound: 8192,
    max_points: 18,
    max_total_seconds: 5400,
  },
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function profilesFromConfig(payload) {
  if (Array.isArray(payload)) return payload.filter(isPlainObject)
  if (isPlainObject(payload) && Array.isArray(payload.profiles)) return payload.profiles.filter(isPlainObject)
  if (isPlainObject(payload) && typeof payload.name === 'string') return [payload]
  return []
}

/** Build a map of target argument -> default value from a profile. */
export function profileDefaults(profile) {
  const source = isPlainObject(profile) ? profile : {}
  const defaults = {}
  const unknownKeys = []
  const mappedSourceKeys = new Set(PROFILE_ARG_FIELDS.map(([sourceKey]) => sourceKey))
  for (const [sourceKey, argKey] of PROFILE_ARG_FIELDS) {
    if (source[sourceKey] !== undefined && source[sourceKey] !== null) defaults[argKey] = source[sourceKey]
  }
  for (const key of Object.keys(source)) {
    if (!mappedSourceKeys.has(key) && !['name', 'description'].includes(key)) unknownKeys.push(key)
  }
  return { defaults, unknownKeys }
}

/**
 * Merge one profile's defaults under explicit caller overrides.
 *
 * @param {Record<string, any>} args caller arguments (camelCase)
 * @param {unknown} defaultConfig response from `/v2/benchmark-profiles/default-config`
 */
export function resolveBenchmarkProfile(args, defaultConfig) {
  const requested = typeof args.profile === 'string' ? args.profile.trim() : ''
  if (requested.length === 0 || requested.toLowerCase() === 'custom') {
    return { applicable: false, args, profile: null, appliedFields: [], notes: [], available: [] }
  }
  const profiles = profilesFromConfig(defaultConfig)
  const available = profiles.map((entry) => String(entry.name ?? '')).filter(Boolean)
  let profile = profiles.find((entry) => String(entry.name ?? '').toLowerCase() === requested.toLowerCase()) ?? null
  let fallbackUsed = false
  if (profile === null) {
    const fallback = FALLBACKS[requested.toLowerCase()]
    if (fallback === undefined) {
      return {
        applicable: true,
        notFound: true,
        args,
        profile: null,
        appliedFields: [],
        notes: [],
        available,
      }
    }
    profile = { name: requested, ...fallback }
    fallbackUsed = true
  }

  const merged = { ...args, profile: String(profile.name ?? requested) }
  const appliedFields = []
  const fallback = FALLBACKS[requested.toLowerCase()] ?? {}
  const { defaults, unknownKeys } = profileDefaults(profile)
  for (const [sourceKey, argKey] of PROFILE_ARG_FIELDS) {
    if (merged[argKey] !== undefined && merged[argKey] !== null) continue
    const value = defaults[argKey] ?? fallback[sourceKey]
    if (value === undefined || value === null) continue
    merged[argKey] = value
    appliedFields.push(argKey)
  }
  const notes = []
  if (fallbackUsed) notes.push(`服务端 default-config 未列出 profile「${requested}」，已用插件内置的同名必要默认值补全。`)
  if (unknownKeys.length > 0) notes.push(`profile 中未映射为工具参数的字段：${unknownKeys.join(', ')}（如需透传请用 body 或 gpustack_request）。`)
  if (merged.autoTune === true && merged.lowerBound !== undefined) {
    notes.push(`autoTune=true 时实际探测起点 lowerBound=${merged.lowerBound}；request_rate 仅是名义记录值，不是起点。`)
  }
  return {
    applicable: true,
    notFound: false,
    profile,
    args: merged,
    appliedFields,
    notes,
    available,
  }
}

