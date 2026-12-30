/** End-to-end tool tests for the GPUStack optimization plan features. */

import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mountPlugin, call, render, expectCode } from './helpers.mjs'
import { validateSchema } from '../lib/tool.js'

const TEST_KEY = 'gpustack_optimization_tools_key_123456'
process.env.GPUSTACK_OPT_TOOLS_KEY = TEST_KEY

const requests = []
const state = {
  gen: 1,
  restartMode: 'ok',
  restartCalls: 0,
  benchBodies: [],
  bench200: null,
  waitCalls: 0,
}

const LOG_TEXT = [
  '2026-12-15T09:00:00Z INFO starting engine',
  '2026-12-15T09:00:01Z ERROR engine failed to allocate KV cache',
  'Traceback (most recent call last):',
  '  File "engine.py", line 10, in start',
  'ValueError: No available shared memory block for KV cache',
  '2026-12-15T09:00:02Z WARN retrying',
].join('\n')

const PD_BASE = {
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
  state_message: null,
  restarting_since: null,
  updated_at: '2026-12-16T00:00:00Z',
  role_status: {
    prefill: { desired: 1, ready: 1, draining: 0 },
    decode: { desired: 1, ready: 1, draining: 0 },
    router: { desired: 1, ready: 1, draining: 0 },
  },
  roles: [
    { name: 'prefill', replicas: 1, image_name: 'prefill-image', backend_parameters: ['--max-model-len 8192', '--max-num-batched-tokens 8192'], env: { P_ENV: 'p-one' }, gpu_selector: { gpu_ids: ['gpu-p'], gpus_per_replica: 1 } },
    { name: 'decode', replicas: 1, image_name: 'decode-image', backend_parameters: ['--max-model-len 8192', '--max-num-seqs 16'], env: { D_ENV: 'd-one' } },
    { name: 'router', replicas: 1, image_name: 'router-image', backend_parameters: null, env: {} },
  ],
}

function instancesFor(gen, instanceState = 'running', message = null) {
  return PD_BASE.roles.map((role, index) => ({
    id: gen * 100 + index,
    name: `pd-demo-${role.name}-${gen}`,
    model_id: 101,
    model_name: 'pd-demo',
    role: role.name,
    state: instanceState,
    state_message: message,
    worker_id: 2,
    worker_name: 'worker-a',
    port: 42000 + gen * 10 + index,
    pid: 5000 + gen * 10 + index,
    restart_count: 0,
    gpu_indexes: [index],
    created_at: `2026-12-16T00:${String(gen).padStart(2, '0')}:00Z`,
  }))
}

function makeRoleStatus(roleState = 'ready') {
  const status = {}
  for (const role of PD_BASE.roles) {
    status[role.name] = { desired: role.replicas, ready: roleState === 'ready' ? role.replicas : 0, draining: 0 }
  }
  return status
}

function resetPD(restartMode = 'ok') {
  state.gen = 1
  state.restartMode = restartMode
  state.restartCalls = 0
  state.model = structuredClone(PD_BASE)
  state.instances = instancesFor(state.gen)
  state.model.updated_at = '2026-12-16T00:00:00Z'
}

function healthyModel(model) {
  state.model = { ...model, state: 'running', ready_replicas: 3, restarting_since: null, role_status: makeRoleStatus('ready') }
  state.instances = instancesFor(state.gen)
}

function failedModel(model, gen) {
  state.gen = gen
  state.model = {
    ...model,
    state: 'error',
    ready_replicas: 0,
    restarting_since: '2026-12-16T00:01:00Z',
    role_status: makeRoleStatus('error'),
  }
  state.instances = instancesFor(gen, 'error', 'ValueError: No available shared memory block for KV cache')
}

function send(res, status, body) {
  const text = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(text),
  })
  res.end(text)
}

function sendText(res, status, text) {
  res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' })
  res.end(text)
}

function benchPoint(rate, total, successful, incomplete, fields = {}) {
  return {
    strategy_type: 'constant',
    rate,
    sequence: rate,
    input_tokens: 1024,
    request_total: total,
    request_successful: successful,
    request_incomplete: incomplete,
    request_errored: 0,
    ...fields,
  }
}

const WAIT_ROWS = [
  benchPoint(8, 10, 10, 0, { time_to_first_token_mean: 100, raw_metrics: { blob: 'x'.repeat(5000) } }),
  benchPoint(14, 20, 10, 10, { time_to_first_token_mean: 500, inter_token_latency_mean: 20, time_per_output_token_mean: 50, itl_per_chunk_p99: 70 }),
]

function waitBenchmark(callCount) {
  const terminal = callCount >= 3
  return {
    id: 201,
    name: 'wait-demo',
    state: terminal ? 'completed' : 'running',
    progress: terminal ? 100 : 50,
    validity: { sufficient: false, warnings: [{ code: 'budget_exhausted' }] },
    recommended_rate: 14,
    peak_rate: 14,
    request_total: 20,
    request_successful: 10,
    request_incomplete: 10,
    request_errored: 0,
    model_name: 'pd-demo',
    model_instance_name: 'pd-demo-router',
    profile: 'Max Throughput',
    load_type: 'fixed_rate',
    dataset_input_tokens: 1024,
    dataset_output_tokens: 128,
  }
}

const projectionSource = {
  id: 7,
  name: 'small-demo',
  state: 'done',
  snapshot: { huge: 'x'.repeat(500) },
  roles: [
    { name: 'decode', env: { TOKEN: 'secret-token', X: '1' } },
    { name: 'prefill', env: { Y: '2' } },
  ],
}

const bigResponse = {
  id: 77,
  name: 'big-write',
  state: 'pending',
  state_message: null,
  updated_at: '2026-12-16T00:00:00Z',
  created_at: '2026-12-16T00:00:00Z',
  snapshot: { blob: 'x'.repeat(200_000) },
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  let raw = ''
  for await (const chunk of req) raw += chunk
  let body = null
  if (raw.trim().length > 0) {
    try { body = JSON.parse(raw) } catch { body = raw }
  }
  const path = url.pathname
  requests.push({ method: req.method, path, query: Object.fromEntries(url.searchParams), body })

  if (path === '/v2/benchmark-profiles/default-config') {
    send(res, 200, {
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
    })
    return
  }
  if (path === '/v2/benchmarks' && req.method === 'POST') {
    state.benchBodies.push(body)
    state.bench200 = {
      ...body,
      id: 200,
      state: 'pending',
      progress: 0,
      request_total: null,
      request_successful: null,
      request_incomplete: null,
      request_errored: null,
    }
    send(res, 200, state.bench200)
    return
  }
  if (path === '/v2/benchmarks/200' && req.method === 'GET') {
    send(res, 200, state.bench200)
    return
  }
  if (path === '/v2/benchmarks/200/results') {
    send(res, 200, { items: [], pagination: { page: 1, perPage: 20, total: 0 } })
    return
  }
  if (path === '/v2/benchmarks/201' && req.method === 'GET') {
    state.waitCalls += 1
    send(res, 200, waitBenchmark(state.waitCalls))
    return
  }
  if (path === '/v2/benchmarks/201/results') {
    send(res, 200, state.waitCalls >= 3 ? WAIT_ROWS : [])
    return
  }
  if (path === '/v2/benchmarks/202' && req.method === 'GET') {
    send(res, 200, { ...waitBenchmark(3), id: 202, name: 'compare-long-input', dataset_input_tokens: 2048 })
    return
  }
  if (path === '/v2/benchmarks/202/results') {
    send(res, 200, WAIT_ROWS)
    return
  }
  if (path === '/v2/small') {
    send(res, 200, projectionSource)
    return
  }
  if ((path === '/v2/big-ok' && req.method === 'GET') || (path === '/v2/big-write' && req.method === 'POST')) {
    send(res, 200, bigResponse)
    return
  }
  if (path === '/v2/models/103/instances') {
    send(res, 200, { items: [{ id: 503, name: 'log-demo', model_id: 103, model_name: 'log-demo', state: 'running', worker_id: 2, worker_name: 'worker-a', port: 43000 }], pagination: { page: 1, perPage: 100, total: 1 } })
    return
  }
  if (path === '/v2/model-instances/503/logs') {
    sendText(res, 200, LOG_TEXT)
    return
  }
  if (path === '/v2/models/104') {
    send(res, 200, { id: 104, name: 'broken', state: 'error', state_message: 'startup failed', replicas: 1, ready_replicas: 0, role_status: null })
    return
  }
  if (path === '/v2/models/104/instances') {
    send(res, 200, { items: [{ id: 504, name: 'broken-1', model_id: 104, model_name: 'broken', state: 'error', state_message: 'ValueError: out of KV cache', worker_id: 2, worker_name: 'worker-a', port: 43001 }], pagination: { page: 1, perPage: 100, total: 1 } })
    return
  }
  if (path === '/v2/model-instances/504/logs') {
    sendText(res, 200, LOG_TEXT)
    return
  }
  if (path === '/v2/models/101' && req.method === 'GET') {
    send(res, 200, state.model)
    return
  }
  if (path === '/v2/models/101' && req.method === 'PUT') {
    const previousReplicas = state.model.replicas
    const next = { ...state.model, ...body, id: 101, updated_at: new Date().toISOString() }
    state.model = next
    if (next.replicas === 0) {
      state.instances = []
      state.model.state = 'pending'
      state.model.ready_replicas = 0
      state.model.role_status = makeRoleStatus('error')
    } else if (previousReplicas === 0 && next.replicas > 0) {
      state.gen += 1
      healthyModel(state.model)
    }
    send(res, 200, state.model)
    return
  }
  if (path === '/v2/models/101/instances') {
    send(res, 200, { items: state.instances, pagination: { page: 1, perPage: 100, total: state.instances.length } })
    return
  }
  if (path === '/v2/models/101/restart' && req.method === 'POST') {
    state.restartCalls += 1
    if (state.restartMode === 'restart409' && state.restartCalls === 1) {
      send(res, 409, { code: 409, message: 'restart in progress' })
      return
    }
    const previousIds = state.instances.map((entry) => entry.id)
    if (state.restartMode === 'fail-once' && state.restartCalls === 1) {
      failedModel(state.model, state.gen + 1)
      send(res, 200, { restarted: true, deleted_instances: previousIds, message: 'restart triggered' })
      return
    }
    state.gen += 1
    healthyModel(state.model)
    send(res, 200, { restarted: true, deleted_instances: previousIds, message: 'restart triggered' })
    return
  }
  send(res, 404, { code: 404, message: `not found: ${path}` })
})

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const port = server.address().port
const dataDir = join(tmpdir(), `dsh-gpustack-optimization-tools-${process.pid}-${Date.now()}`)
const { tools } = mountPlugin({
  baseUrl: `http://127.0.0.1:${port}`,
  apiKeyEnv: 'GPUSTACK_OPT_TOOLS_KEY',
  secretsBackend: 'env',
  dataDir,
  audit: false,
  timeoutMs: 5_000,
  maxResponseBytes: 64 * 1024,
})

function assertOutput(name, args, value) {
  const schema = tools.get(name)?.output?.schema
  const violations = validateSchema(schema, value)
  assert.deepEqual(violations, [], `${name} output violates schema: ${violations.join('; ')}`)
}

try {
  // --- generic request: HTTP success, truncation, field projection ---------
  const truncated = await call(tools, 'gpustack_request', { path: '/v2/big-ok' })
  assert.equal(truncated.ok, true, 'HTTP 200 must not become failure because the body is truncated')
  assert.equal(truncated.status, 200)
  assert.equal(truncated.truncated, true)
  assert.equal(truncated.error, null)
  assert.equal(truncated.data.id, 77)
  assert.equal(truncated.data.state, 'pending')
  assert.match(truncated.warning ?? '', /截断/)
  assertOutput('gpustack_request', { path: '/v2/big-ok' }, truncated)
  assert.match(render(tools, 'gpustack_request', {}, truncated), /成功/)

  const writeSummary = await call(tools, 'gpustack_request', {
    path: '/v2/big-write',
    method: 'POST',
    body: {},
    confirm: true,
  })
  assert.equal(writeSummary.ok, true)
  assert.equal(writeSummary.truncated, true)
  assert.equal(writeSummary.data.id, 77)
  assert.equal(writeSummary.data.name, 'big-write')
  assert.equal(writeSummary.data.snapshot, undefined, 'large write responses default to summary fields')

  const picked = await call(tools, 'gpustack_request', {
    path: '/v2/small',
    fields: ['id', 'roles[].name'],
  })
  assert.equal(picked.ok, true)
  assert.deepEqual(picked.data, { id: 7, roles: [{ name: 'decode' }, { name: 'prefill' }] })
  assert.equal(picked.data.snapshot, undefined)
  const omitted = await call(tools, 'gpustack_request', {
    path: '/v2/small',
    omit: 'snapshot,roles[].env',
  })
  assert.equal(omitted.data.snapshot, undefined)
  assert.equal(omitted.data.roles[0].env, undefined)
  assert.equal(omitted.data.roles[0].name, 'decode')

  // --- benchmark create: profile defaults, warmup percent, preview ----------
  const created = await call(tools, 'gpustack_benchmark', {
    action: 'create',
    name: 'max-profile-test',
    modelId: 101,
    profile: 'Max Throughput',
    confirm: true,
  })
  assert.equal(created.benchmarks[0].id, 200)
  const profileBody = state.benchBodies.at(-1)
  assert.equal(profileBody.profile, 'Max Throughput')
  assert.equal(profileBody.load_type, 'fixed_rate')
  assert.equal(profileBody.auto_tune, true)
  assert.equal(profileBody.dataset_name, 'Random')
  assert.equal(profileBody.dataset_input_tokens, 1024)
  assert.equal(profileBody.dataset_output_tokens, 128)
  assert.equal(profileBody.dataset_seed_increment, true)
  assert.equal(profileBody.lower_bound, 4)
  assert.equal(profileBody.upper_bound, 8192)
  assert.equal(profileBody.max_points, 15)
  assert.equal(created.requestPreview.dataset_input_tokens, 1024)
  assert.match(created.notes.join('\n'), /lowerBound=4/)
  assertOutput('gpustack_benchmark', { action: 'create' }, created)
  assert.match(render(tools, 'gpustack_benchmark', {}, created), /Max Throughput|平台名义推荐|已创建压测/)

  const warm = await call(tools, 'gpustack_benchmark', {
    action: 'create',
    name: 'warm-percent-test',
    modelId: 101,
    profile: 'Custom',
    warmupPercent: 10,
    cooldownPercent: 10,
    confirm: true,
  })
  const warmBody = state.benchBodies.at(-1)
  assert.equal(warmBody.warmup, 0.1)
  assert.equal(warmBody.cooldown, 0.1)
  assert.match(warm.notes.join('\n'), /warmupPercent=10%/)
  assert.match(warm.notes.join('\n'), /"percent":0\.1/)
  const warmLegacy = await call(tools, 'gpustack_benchmark', {
    action: 'create',
    name: 'warm-legacy-test',
    modelId: 101,
    profile: 'Custom',
    warmup: 1,
    confirm: true,
  })
  assert.equal(state.benchBodies.at(-1).warmup, 1)
  assert.match(warmLegacy.notes.join('\n'), /不是 100%/)
  const beforeConflict = state.benchBodies.length
  await expectCode(
    call(tools, 'gpustack_benchmark', {
      action: 'create',
      name: 'conflict',
      modelId: 101,
      profile: 'Custom',
      warmup: 1,
      warmupPercent: 10,
      confirm: true,
    }),
    'INVALID_ARGS',
  )
  assert.equal(state.benchBodies.length, beforeConflict)
  await expectCode(
    call(tools, 'gpustack_benchmark', {
      action: 'create',
      name: 'unknown-profile',
      modelId: 101,
      profile: 'No Such Profile',
      confirm: true,
    }),
    'INVALID_ARGS',
  )

  // --- benchmark wait: compact progress, terminal report ---------------------
  state.waitCalls = 0
  const waited = await call(tools, 'gpustack_benchmark', {
    action: 'wait',
    benchmarkId: 201,
    timeoutSec: 5,
    pollIntervalSec: 1,
    returnOn: 'terminal',
  })
  assert.equal(waited.mode, 'wait')
  assert.equal(waited.state, 'completed')
  assert.equal(waited.timedOut, false)
  assert.equal(waited.completedPoints, 1)
  assert.equal(waited.latestPoint.offeredRate, 14)
  assert.equal(waited.report.validitySufficient, false)
  assert.equal(waited.validityAlerts.some((entry) => entry.startsWith('budget_exhausted')), true)
  assert.equal(waited.report.bestFullyCompletedPoint.offeredRate, 8)
  assert.equal(waited.results[0].raw_metrics, undefined, 'raw grid rows must not echo raw_metrics in compact view')
  assert.match(render(tools, 'gpustack_benchmark', {}, waited), /validity=false/)
  assertOutput('gpustack_benchmark', { action: 'wait' }, waited)

  const compared = await call(tools, 'gpustack_benchmark', { action: 'compare', ids: [201, 202] })
  assert.equal(compared.comparison.entries.length, 2)
  assert.equal(compared.comparison.comparable, false)
  assert.equal(compared.comparison.warnings.some((entry) => entry.includes('不能直接横比')), true)
  assert.equal(compared.comparison.warnings.some((entry) => entry.includes('validity=false')), true)
  assert.match(render(tools, 'gpustack_benchmark', {}, compared), /多轮 benchmark 对比/)
  assertOutput('gpustack_benchmark', { action: 'compare' }, compared)
  await expectCode(call(tools, 'gpustack_benchmark', { action: 'compare', ids: [201] }), 'INVALID_ARGS')

  // --- logs: filter before truncation, summary, wait diagnostics ------------
  const logs = await call(tools, 'gpustack_logs', { modelId: 103, pattern: 'ValueError', context: 1 })
  assert.equal(logs.filtered, true)
  assert.equal(logs.matchedLines, 1)
  assert.match(logs.text, /^4: /m)
  assert.match(logs.text, /5: ValueError: No available shared memory block/)
  assert.match(logs.errorSummary.topError.text, /ValueError: No available shared memory block/)
  assert.equal(requests.at(-1).query.tail, '5000', 'filtering fetches a wider default tail')
  assert.match(render(tools, 'gpustack_logs', {}, logs), /错误摘要/)
  assertOutput('gpustack_logs', { modelId: 103, pattern: 'ValueError' }, logs)

  const warned = await call(tools, 'gpustack_logs', { modelId: 103, level: 'WARN' })
  assert.equal(warned.matchedLines, 1)
  assert.match(warned.text, /WARN retrying/)

  const waitFailed = await call(tools, 'gpustack_wait_model', { modelId: 104, timeoutSec: 5, intervalSec: 1 })
  assert.equal(waitFailed.state, 'error')
  assert.match(waitFailed.diagnostics.summary.topError.text, /ValueError: No available shared memory block/)
  assert.match(waitFailed.hint, /自动读取实例/)

  // --- model plan -> apply -> readback -> restart -> verify -----------------
  resetPD('ok')
  const planRes = await call(tools, 'gpustack_model_plan', {
    modelId: 101,
    patch: {
      roles: {
        decode: {
          backendParametersSet: { '--max-num-seqs': '8' },
          envSet: { NEW_ENV: 'new-secret-value' },
          envDelete: ['D_ENV'],
        },
      },
    },
    options: { timeoutSec: 5, intervalSec: 1 },
  })
  assert.equal(planRes.ok, true)
  assert.equal(planRes.status, 'PLANNED')
  assert.deepEqual(planRes.changedFields, ['roles'])
  assert.deepEqual(planRes.changedRoles, ['decode'])
  assert.equal(planRes.restartRequired, true)
  assert.equal(planRes.roleOnlySupported, false)
  assert.equal(planRes.rebuildScope, 'full_group')
  assert.equal(JSON.stringify(planRes.changes).includes('new-secret-value'), false)
  assert.equal(state.model.roles[1].backend_parameters.includes('--max-num-seqs 16'), true, 'plan must not mutate')
  assertOutput('gpustack_model_plan', { modelId: 101 }, planRes)
  const planList = await call(tools, 'gpustack_model_plan', { action: 'list' })
  assert.equal(planList.plans.some((entry) => entry.planId === planRes.planId), true)
  assertOutput('gpustack_model_plan', { action: 'list' }, planList)
  const planGet = await call(tools, 'gpustack_model_plan', { action: 'get', planId: planRes.planId })
  assert.equal(planGet.status, 'PLANNED')
  assert.equal(planGet.baseSpec, undefined, 'plan get must not echo the raw snapshot env')
  assert.equal(planGet.candidateSpec, undefined)
  assertOutput('gpustack_model_plan', { action: 'get' }, planGet)

  const beforeApply = state.instances.map((entry) => entry.id)
  const applied = await call(tools, 'gpustack_model_apply_plan', {
    planId: planRes.planId,
    confirm: true,
    timeoutSec: 5,
    intervalSec: 1,
  })
  assert.equal(applied.ok, true)
  assert.equal(applied.outcome, 'verified')
  assert.equal(applied.status, 'VERIFIED')
  assert.equal(state.model.roles[1].backend_parameters.includes('--max-num-seqs 8'), true)
  assert.equal(state.model.roles[1].env.D_ENV, undefined)
  assert.equal(state.model.roles[1].env.NEW_ENV, 'new-secret-value')
  assert.notDeepEqual(state.instances.map((entry) => entry.id), beforeApply)
  assert.equal(state.instances.every((entry) => entry.state === 'running'), true)
  assert.match(render(tools, 'gpustack_model_apply_plan', {}, applied), /VERIFIED/)
  assertOutput('gpustack_model_apply_plan', { planId: planRes.planId }, applied)

  const waitHealthy = await call(tools, 'gpustack_model_wait', { modelId: 101, timeoutSec: 5, intervalSec: 1 })
  assert.equal(waitHealthy.ok, true)
  assert.equal(waitHealthy.healthy, true)
  assert.deepEqual(waitHealthy.targetRoles, [])
  assert.match(render(tools, 'gpustack_model_wait', {}, waitHealthy), /readyInstances=3 desiredReplicas=1/)
  assertOutput('gpustack_model_wait', { modelId: 101 }, waitHealthy)

  const rolled = await call(tools, 'gpustack_model_rollback', {
    planId: planRes.planId,
    confirm: true,
    timeoutSec: 5,
    intervalSec: 1,
  })
  assert.equal(rolled.ok, true)
  assert.equal(rolled.outcome, 'rolled_back')
  assert.equal(rolled.status, 'ROLLED_BACK')
  assert.equal(state.model.roles[1].backend_parameters.includes('--max-num-seqs 16'), true)
  assert.equal(state.model.roles[1].env.D_ENV, 'd-one')
  assert.equal(state.model.roles[1].env.NEW_ENV, undefined)
  assertOutput('gpustack_model_rollback', { planId: planRes.planId }, rolled)

  // --- automatic one-shot rollback on failed restart ------------------------
  resetPD('fail-once')
  const failingPlan = await call(tools, 'gpustack_model_plan', {
    modelId: 101,
    patch: { roles: { decode: { backendParametersSet: { '--max-num-seqs': '9' } } } },
    options: { timeoutSec: 5, intervalSec: 1, autoRollback: true },
  })
  const autoRolled = await call(tools, 'gpustack_model_apply_plan', {
    planId: failingPlan.planId,
    confirm: true,
    timeoutSec: 5,
    intervalSec: 1,
  })
  assert.equal(autoRolled.ok, false)
  assert.equal(autoRolled.outcome, 'rolled_back')
  assert.equal(autoRolled.status, 'ROLLED_BACK')
  assert.equal(state.restartCalls, 2, 'one failed restart + exactly one rollback restart')
  assert.equal(state.model.roles[1].backend_parameters.includes('--max-num-seqs 16'), true)
  assert.equal(state.model.state, 'running')
  assert.match(render(tools, 'gpustack_model_apply_plan', {}, autoRolled), /ROLLED_BACK/)

  // --- stale plan is refused before PUT -------------------------------------
  resetPD('ok')
  const stalePlan = await call(tools, 'gpustack_model_plan', {
    modelId: 101,
    patch: { roles: { decode: { envSet: { CHANGE_ME: '1' } } } },
    options: { timeoutSec: 5, intervalSec: 1 },
  })
  state.model.env.TOP = 'external-change'
  await expectCode(
    call(tools, 'gpustack_model_apply_plan', { planId: stalePlan.planId, confirm: true }),
    'PLAN_STALE',
  )
  assert.equal(state.model.roles[1].env.CHANGE_ME, undefined)

  // --- restart 409: mark NEEDS_RECOVERY, do not blindly loop ----------------
  resetPD('restart409')
  const stuckPlan = await call(tools, 'gpustack_model_plan', {
    modelId: 101,
    patch: { roles: { decode: { imageName: 'decode-image-v2' } } },
    options: { timeoutSec: 5, intervalSec: 1 },
  })
  const needsRecovery = await call(tools, 'gpustack_model_apply_plan', {
    planId: stuckPlan.planId,
    confirm: true,
    timeoutSec: 5,
    intervalSec: 1,
  })
  assert.equal(needsRecovery.outcome, 'needs_recovery')
  assert.equal(needsRecovery.status, 'NEEDS_RECOVERY')
  assert.equal(state.restartCalls, 1, '409 must not be retried in a loop')

  // --- controlled stuck-restart recovery ------------------------------------
  resetPD('ok')
  state.model.state = 'error'
  state.model.ready_replicas = 0
  state.model.role_status = makeRoleStatus('error')
  state.model.restarting_since = new Date(Date.now() - 20 * 60_000).toISOString()
  state.instances = instancesFor(state.gen, 'error', 'ValueError: out of KV cache')
  await expectCode(
    call(tools, 'gpustack_model_recover_restart', { modelId: 101 }),
    'CONFIRM_REQUIRED',
  )
  const dryRecover = await call(tools, 'gpustack_model_recover_restart', { modelId: 101, dryRun: true })
  assert.equal(dryRecover.outcome, 'would_recover')
  assert.equal(state.model.replicas, 1)
  const recovered = await call(tools, 'gpustack_model_recover_restart', {
    modelId: 101,
    confirm: true,
    timeoutSec: 5,
    intervalSec: 1,
    minStalledSec: 1,
  })
  assert.equal(recovered.ok, true)
  assert.equal(recovered.outcome, 'recovered')
  assert.equal(state.model.replicas, 1)
  assert.equal(state.model.state, 'running')
  assert.equal(state.model.restarting_since, null)
  assert.equal(state.instances.every((entry) => entry.state === 'running'), true)
  assert.equal(recovered.waited.generationChanged, true)
  assertOutput('gpustack_model_recover_restart', { modelId: 101 }, recovered)

  const noEvidence = await call(tools, 'gpustack_model_recover_restart', { modelId: 101, confirm: true })
  assert.equal(noEvidence.outcome, 'noop')
} finally {
  await new Promise((resolve) => server.close(resolve))
}

console.log('optimization tool tests passed')
