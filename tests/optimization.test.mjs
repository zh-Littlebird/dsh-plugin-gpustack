/** Optimization plan coverage: benchmark semantics, truncation, logs, model transactions. */

import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mountPlugin, call, render, expectCode } from './helpers.mjs'
import { buildBenchmarkReport } from '../lib/benchmark-report.js'
import { describeWarmupArgs, buildBenchmarkBody } from '../lib/benchmark.js'
import { resolveBenchmarkProfile } from '../lib/benchmark-profile.js'
import { projectResponse, salvageTopLevelFields } from '../lib/response-projection.js'
import { filterLogText, summarizeLogErrors } from '../lib/log-query.js'
import { buildModelPlan, modelSpecFingerprint, readbackMatches } from '../lib/model-plan.js'
import { PlanStore } from '../lib/plan-store.js'
import { instanceGeneration, waitForModelHealthy } from '../lib/wait.js'

const TEST_KEY = 'gpustack_optimization_test_key_123456'
process.env.GPUSTACK_OPTIMIZATION_KEY = TEST_KEY

// ---------------------------------------------------------------------------
// BenchmarkReport: validity/completion are evaluated before recommendedRate.

const syntheticReport = buildBenchmarkReport(
  {
    state: 'completed',
    recommended_rate: 10,
    peak_rate: 10,
    validity: {
      sufficient: false,
      warnings: [{ code: 'point_high_error', params: { rate: 12 } }, { code: 'budget_exhausted', params: { which: 'points' } }],
      primary_point: { input_tokens: 1024, sequence: 4, rate: 10 },
    },
  },
  [
    { strategy_type: 'constant', rate: 2, sequence: 0, request_total: 20, request_successful: 20, request_incomplete: 0, request_errored: 0, time_to_first_token_mean: 500.1, inter_token_latency_mean: 18.2, time_per_output_token_mean: 38.4 },
    { strategy_type: 'constant', rate: 4, sequence: 1, request_total: 40, request_successful: 40, request_incomplete: 0, request_errored: 0, time_to_first_token_mean: 620.3, inter_token_latency_mean: 22.5, time_per_output_token_mean: 45.6 },
    { strategy_type: 'constant', rate: 6, sequence: 4, request_total: 100, request_successful: 0, request_incomplete: 100, request_errored: 0 },
    { strategy_type: 'constant', rate: 8, sequence: 5, request_total: 100, request_successful: 0, request_incomplete: 100, request_errored: 0 },
    { strategy_type: 'constant', rate: 10, sequence: 4, request_total: 50, request_successful: 20, request_incomplete: 30, request_errored: 0, time_to_first_token_mean: 900.1, inter_token_latency_mean: 30.2, time_per_output_token_mean: 55.3, itl_per_chunk_mean: 40.1, itl_per_chunk_p95: 60.2, itl_per_chunk_p99: 75.3, itl_per_chunk_max: 90.4, output_tokens_per_second_mean: 250.5 },
    { strategy_type: 'constant', rate: 12, sequence: 6, request_total: 60, request_successful: 10, request_incomplete: 50, request_errored: 0 },
    { strategy_type: 'throughput', rate: null, sequence: 7, request_total: 10, request_successful: 0, request_incomplete: 10, request_errored: 0 },
  ],
)
assert.equal(syntheticReport.validitySufficient, false)
assert.deepEqual(syntheticReport.validityWarnings, ['point_high_error', 'budget_exhausted'])
assert.equal(syntheticReport.overall.incomplete, 280, 'throughput probe must not inflate the grid incomplete sum')
assert.equal(syntheticReport.overall.errored, 0)
assert.equal(syntheticReport.recommendedRateAssessment.rate, 10)
assert.match(syntheticReport.recommendedRateAssessment.message, /平台名义推荐/)
assert.match(syntheticReport.recommendedRateAssessment.message, /仅40%完成/)
assert.match(syntheticReport.recommendedRateAssessment.message, /不可作为稳定点/)
assert.equal(syntheticReport.bestFullyCompletedPoint.offeredRate, 4)
assert.equal(syntheticReport.bestFullyCompletedPoint.incomplete, 0)
assert.equal(syntheticReport.points.find((point) => point.offeredRate === 6).decodeInterTokenMeanMs, null, 'missing metrics stay null, not zero')

const syntheticLongContext = buildBenchmarkReport(
  { state: 'stopped', validity: { sufficient: false, warnings: [] }, load_type: 'fixed_rate' },
  [{ strategy_type: 'constant', rate: 1, request_total: 100, request_successful: 100, request_incomplete: 0, request_errored: 0, time_to_first_token_mean: 2400.5, inter_token_latency_mean: 12.3456, time_per_output_token_mean: 48.7654, itl_per_chunk_mean: 21.11, itl_per_chunk_p95: 35.5, itl_per_chunk_p99: 42.25, itl_per_chunk_max: 60.75, output_tokens_per_second_mean: 120.5 }],
)
const longPoint = syntheticLongContext.points[0]
assert.equal(longPoint.decodeInterTokenMeanMs, 12.3456)
assert.equal(longPoint.timePerOutputTokenMeanMs, 48.7654)
assert.equal(longPoint.chunkItlP99Ms, 42.25)
assert.notEqual(longPoint.decodeInterTokenMeanMs, longPoint.timePerOutputTokenMeanMs)

// ---------------------------------------------------------------------------
// Profile/warmup semantics.

const maxThroughputProfile = {
  profiles: [
    {
      name: 'Max Throughput',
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
  ],
}
const resolved = resolveBenchmarkProfile(
  { name: 'profile-only', modelId: 12, profile: 'Max Throughput' },
  maxThroughputProfile,
)
assert.equal(resolved.notFound, false)
assert.equal(resolved.args.loadType, 'fixed_rate')
assert.equal(resolved.args.autoTune, true)
assert.equal(resolved.args.datasetName, 'Random')
assert.equal(resolved.args.datasetInputTokens, 1024)
assert.equal(resolved.args.datasetOutputTokens, 128)
assert.equal(resolved.args.lowerBound, 4)
assert.equal(resolved.args.upperBound, 8192)
assert.match(resolved.notes.join('\n'), /lowerBound=4/)
const overridden = resolveBenchmarkProfile(
  { name: 'profile-override', modelId: 12, profile: 'Max Throughput', datasetInputTokens: 2048 },
  maxThroughputProfile,
)
assert.equal(overridden.args.datasetInputTokens, 2048)
const resolvedBody = buildBenchmarkBody(resolved.args)
assert.equal(resolvedBody.dataset_seed_increment, true)
assert.equal(resolvedBody.lower_bound, 4)
assert.equal(resolvedBody.max_points, 15)
assert.equal(resolvedBody.auto_tune, true)
assert.equal(resolveBenchmarkProfile({ name: 'x', modelId: 12, profile: 'No Such Profile' }, maxThroughputProfile).notFound, true)

const percentBody = buildBenchmarkBody({ name: 'warm', modelId: 12, warmupPercent: 10, cooldownPercent: 12.5 })
assert.equal(percentBody.warmup, 0.1)
assert.equal(percentBody.cooldown, 0.125)
assert.match(describeWarmupArgs({ warmupPercent: 10, cooldownPercent: 12.5 }, percentBody).join('\n'), /"percent":0\.1/)
const legacyWarmup = buildBenchmarkBody({ name: 'warm', modelId: 12, warmup: 1 })
assert.equal(legacyWarmup.warmup, 1, 'legacy warmup=1 remains one absolute request')
assert.match(describeWarmupArgs({ warmup: 1 }, legacyWarmup).join('\n'), /不是 100%/)
assert.throws(() => buildBenchmarkBody({ name: 'warm', modelId: 12, warmup: 1, warmupPercent: 10 }), /不能同时/)
assert.throws(() => buildBenchmarkBody({ name: 'warm', modelId: 12, warmupPercent: 100 }), /小于 100/)

// ---------------------------------------------------------------------------
// Field projection and truncated-JSON salvage.

const projectionSource = {
  id: 7,
  name: 'demo',
  state: 'done',
  snapshot: { huge: 'x'.repeat(1000) },
  roles: [
    { name: 'decode', env: { TOKEN: 'secret', X: '1' } },
    { name: 'prefill', env: { Y: '2' } },
  ],
}
const picked = projectResponse(projectionSource, { fields: ['id', 'roles[].env.TOKEN'] }).value
assert.equal(picked.id, 7)
assert.equal(picked.roles[0].env.TOKEN, 'secret')
assert.equal(picked.state, undefined)
assert.equal(picked.snapshot, undefined)
assert.equal(picked.roles[0].name, undefined)
const omitted = projectResponse(projectionSource, { omit: 'snapshot,roles[].env' }).value
assert.equal(omitted.snapshot, undefined)
assert.equal(omitted.roles[0].env, undefined)
assert.notEqual(projectionSource.snapshot, undefined, 'projection must not mutate the response object')
assert.equal(projectResponse(projectionSource, { summaryOnly: true }).value.snapshot, undefined)
const hugeJson =
  '{"id":77,"name":"big","state":"pending","updated_at":"2026-12-16T00:00:00Z","snapshot":{"blob":"' + 'x'.repeat(100000) + '"}}'
const salvaged = salvageTopLevelFields(hugeJson.slice(0, 3000), ['id', 'name', 'state', 'updated_at'])
assert.deepEqual(salvaged, { id: 77, name: 'big', state: 'pending', updated_at: '2026-12-16T00:00:00Z' })
assert.equal(salvaged.snapshot, undefined)

// ---------------------------------------------------------------------------
// Log querying and error summary.

const logText = [
  '2026-12-15T09:00:00Z INFO starting engine',
  '2026-12-15T09:00:01Z ERROR engine failed to allocate KV cache',
  'Traceback (most recent call last):',
  '  File "engine.py", line 10, in start',
  'ValueError: No available shared memory block for KV cache',
  '2026-12-15T09:00:02Z WARN retrying',
  '2026-12-15T09:01:00Z INFO stopped',
].join('\n')
const filteredLogs = filterLogText(logText, { pattern: 'ValueError', context: 1, maxMatches: 10 })
assert.equal(filteredLogs.matchedCount, 1)
assert.match(filteredLogs.text, /4:   File "engine\.py"/)
assert.match(filteredLogs.text, /5: ValueError: No available shared memory block/)
assert.match(filteredLogs.summary.topError.text, /ValueError: No available shared memory block/)
assert.match(filteredLogs.summary.hint, /KV cache/)
assert.equal(filterLogText(logText, { level: 'WARN' }).matchedCount, 1)
assert.equal(filterLogText(logText, { since: '2026-12-15T09:00:30Z' }).matchedCount, 1)
assert.equal(filterLogText(logText, { lastN: 1 }).shownMatches, 1)
assert.throws(() => filterLogText(logText, { pattern: '(' }), /不是合法正则/)
assert.equal(summarizeLogErrors('INFO all good').hasErrors, false)

// ---------------------------------------------------------------------------
// Model plan diff / whitelist / encrypted snapshot.

const pdModel = {
  id: 101,
  name: 'pd-demo',
  source: 'local_path',
  local_path: '/models/pd-demo',
  backend: 'vllm',
  backend_version: '0.34.0',
  backend_parameters: ['--max-model-len 8192'],
  env: { TOP: '1' },
  image_name: 'top-image',
  replicas: 1,
  ready_replicas: 3,
  cluster_id: 1,
  state: 'running',
  updated_at: '2026-12-16T00:00:00Z',
  roles: [
    { name: 'prefill', replicas: 1, image_name: 'prefill-image', backend_parameters: ['--max-model-len 8192', '--max-num-batched-tokens 8192'], env: { P_ENV: 'p-one' }, gpu_selector: { gpu_ids: ['gpu-p'], gpus_per_replica: 1 } },
    { name: 'decode', replicas: 1, image_name: 'decode-image', backend_parameters: ['--max-model-len 8192', '--max-num-seqs 16'], env: { D_ENV: 'd-one' } },
    { name: 'router', replicas: 1, image_name: 'router-image', backend_parameters: null, env: {} },
  ],
}
const modelPlan = buildModelPlan(pdModel, {
  roles: {
    decode: {
      backendParametersSet: { '--max-num-seqs': '8' },
      backendParametersAdd: { '--async-scheduling': true },
      backendParametersDelete: ['--max-model-len'],
      envSet: { NEW_ENV: 'new-secret-value' },
      envDelete: ['D_ENV'],
    },
  },
})
assert.deepEqual(modelPlan.changedFields, ['roles'])
assert.deepEqual(modelPlan.changedRoles, ['decode'])
assert.equal(modelPlan.restartRequired, true)
assert.equal(modelPlan.roleOnlySupported, false)
assert.equal(modelPlan.rebuildScope, 'full_group')
assert.deepEqual(modelPlan.affectedRoles, ['prefill', 'decode', 'router'])
assert.deepEqual(modelPlan.restartImpactRoles, ['prefill', 'decode', 'router'])
assert.equal(modelPlan.changes.some((entry) => entry.path.includes('prefill')), false)
assert.equal(modelPlan.changes.some((entry) => entry.path === 'roles.decode.backend_parameters'), true)
assert.equal(JSON.stringify(modelPlan.changes).includes('new-secret-value'), false, 'env values must be masked in diffs')
assert.equal(modelPlan.changes.some((entry) => entry.path === 'roles.decode.env.D_ENV' && entry.before === '***'), true)
assert.deepEqual(modelPlan.candidateSpec.roles[0], pdModel.roles[0], 'untouched roles stay byte-for-byte equivalent')
assert.equal(pdModel.roles[1].env.D_ENV, 'd-one', 'base model is not mutated')
const diff = modelPlan.changes.find((entry) => entry.parameterDiff)
assert.deepEqual(diff.parameterDiff.added, ['--async-scheduling'])
assert.deepEqual(diff.parameterDiff.removed, ['--max-model-len'])
assert.equal(diff.parameterDiff.changed[0].flag, '--max-num-seqs')
assert.deepEqual(readbackMatches(modelPlan, { ...pdModel, roles: modelPlan.candidateSpec.roles }).ok, true)
assert.equal(buildModelPlan(pdModel, { roles: { decode: { backendParametersSet: { '--max-num-seqs': '16' } } } }).changes.length, 0)
assert.throws(() => buildModelPlan(pdModel, { bogus: 1 }), /白名单/)
assert.throws(() => buildModelPlan(pdModel, { roles: { noSuchRole: {} } }), /角色不存在/)
assert.throws(() => buildModelPlan(pdModel, { roles: { decode: { backendParametersAdd: { '--max-num-seqs': '4' } } } }), /已存在/)
assert.throws(() => buildModelPlan(pdModel, { roles: { decode: { envSet: { A: '1' }, envDelete: ['A'] } } }), /同时出现/)
assert.equal(buildModelPlan(pdModel, { replicas: 2 }).restartRequired, false)
assert.equal(buildModelPlan(pdModel, { replicas: 2 }).rebuildScope, 'none')

const storeDir = join(tmpdir(), `dsh-gpustack-plan-store-${process.pid}-${Date.now()}`)
const planStore = new PlanStore({ dataDir: storeDir })
const savedRecord = {
  version: 1,
  planId: 'mp-test-abcdef12',
  modelId: 101,
  modelName: 'pd-demo',
  status: 'PLANNED',
  createdAt: '2026-12-16T00:00:00Z',
  updatedAt: '2026-12-16T00:00:00Z',
  changedFields: ['roles'],
  changedRoles: ['decode'],
  restartRequired: true,
  rebuildScope: 'full_group',
  baseSpec: { env: { SECRET_ENV_VALUE: 'not-on-disk-in-plaintext' } },
}
await planStore.save(savedRecord)
const rawStored = await readFile(join(storeDir, 'model-plans', `${savedRecord.planId}.json.enc`), 'utf8')
assert.equal(rawStored.includes('not-on-disk-in-plaintext'), false, 'plan snapshots are encrypted at rest')
const loadedPlan = await planStore.get(savedRecord.planId)
assert.equal(loadedPlan.baseSpec.env.SECRET_ENV_VALUE, 'not-on-disk-in-plaintext')
await planStore.update(savedRecord.planId, { status: 'VERIFIED' })
assert.equal((await planStore.get(savedRecord.planId)).status, 'VERIFIED')
assert.equal((await planStore.list()).length, 1)
await expectCode(planStore.get('../bad'), 'INVALID_ARGS')

console.log('optimization core tests passed')
