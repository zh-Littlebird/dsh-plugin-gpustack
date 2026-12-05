/** Unit tests: URL/path handling, schema validation, and spec building. */

import assert from 'node:assert/strict'
import { normalizeBaseUrl, normalizePermissions, PERMISSION_DEFAULTS } from '../lib/site.js'
import { isScopeAllowed } from '../lib/permissions.js'
import { buildQuery, detectApi, normalizePath } from '../lib/http.js'
import { buildModelSpec, pickUpdateFields, requiresRestart } from '../lib/spec.js'
import { benchmarkRow, buildBenchmarkBody, logText, resultRows } from '../lib/benchmark.js'
import { checkSupportedSchema, validateSchema } from '../lib/tool.js'
import { S } from '../lib/schema.js'
import { DOMAIN_SPECS } from '../lib/tools/domains.js'
import { mountPlugin, expectCode } from './helpers.mjs'

// --- base URL normalization -------------------------------------------------

assert.equal(normalizeBaseUrl('http://192.0.2.10:31901'), 'http://192.0.2.10:31901')
assert.equal(normalizeBaseUrl('http://192.0.2.10:31901/'), 'http://192.0.2.10:31901')
assert.equal(normalizeBaseUrl('http://192.0.2.10:31901/docs'), 'http://192.0.2.10:31901')
assert.equal(normalizeBaseUrl('http://192.0.2.10:31901/v2'), 'http://192.0.2.10:31901')
assert.equal(normalizeBaseUrl('https://example.com/gpustack/'), 'https://example.com/gpustack')
await expectCode(Promise.resolve().then(() => normalizeBaseUrl('ftp://x')), 'CONFIG_INVALID')
await expectCode(Promise.resolve().then(() => normalizeBaseUrl('http://u:p@host')), 'CONFIG_INVALID')

// --- path families ----------------------------------------------------------

assert.equal(detectApi('/v2/models'), 'management')
assert.equal(detectApi('/v2/benchmark-proxy/v1/chat/completions'), 'inference')
assert.equal(detectApi('/v1/chat/completions'), 'inference')
assert.equal(detectApi('/v1-openai/models'), 'inference')
assert.equal(detectApi('/healthz'), 'public')
assert.equal(detectApi('/auth/login'), 'public')
assert.equal(detectApi('/unknown'), null)
assert.deepEqual(normalizePath('auto', '/v2/models'), { api: 'management', path: '/v2/models' })
assert.deepEqual(normalizePath('management', 'models'), { api: 'management', path: '/v2/models' })
assert.deepEqual(normalizePath('inference', 'chat/completions'), { api: 'inference', path: '/v1/chat/completions' })
assert.deepEqual(normalizePath('public', '/version'), { api: 'public', path: '/version' })
await expectCode(Promise.resolve().then(() => normalizePath('auto', '/unknown')), 'INVALID_PATH')
await expectCode(Promise.resolve().then(() => normalizePath('auto', '/v2/models?x=1')), 'INVALID_PATH')

// --- query serialization ----------------------------------------------------

const query = buildQuery({ page: 1, perPage: 100, categories: ['a', 'b'], watch: false, empty: '' })
assert.equal(query.get('page'), '1')
assert.equal(query.getAll('categories').join(','), 'a,b')
assert.equal(query.get('watch'), 'false')
assert.equal(query.has('empty'), false)

// --- argument validation ----------------------------------------------------

const parameters = S.object(
  { action: S.string({ required: true, enum: ['show', 'set'] }), limit: S.integer() },
  { additionalProperties: false },
)
assert.deepEqual(validateSchema(parameters, { action: 'show' }), [])
assert.equal(validateSchema(parameters, { action: 'bogus' }).length, 1)
assert.equal(validateSchema(parameters, { action: 'show', extra: 1 }).length, 1)
assert.equal(validateSchema(parameters, {}).length, 1)

// --- model spec building ----------------------------------------------------

assert.deepEqual(buildModelSpec({ name: 'demo', source: 'huggingface', huggingfaceRepoId: 'Qwen/Qwen3-27B' }), {
  name: 'demo',
  source: 'huggingface',
  huggingface_repo_id: 'Qwen/Qwen3-27B',
})
await expectCode(
  Promise.resolve().then(() => buildModelSpec({ name: 'demo' }, { requireSource: true })),
  'INVALID_ARGS',
)
await expectCode(
  Promise.resolve().then(() => buildModelSpec({ name: 'demo', source: 'huggingface' })),
  'INVALID_ARGS',
)
await expectCode(
  Promise.resolve().then(() =>
    buildModelSpec({ name: 'demo', source: 'huggingface', huggingfaceRepoId: 'a/b', localPath: '/data/x' }),
  ),
  'INVALID_ARGS',
)
await expectCode(
  Promise.resolve().then(() =>
    buildModelSpec({ name: 'demo', source: 'local_path', localPath: '/data/x', backendParameters: '--x 1' }),
  ),
  'INVALID_ARGS',
)
await expectCode(
  Promise.resolve().then(() =>
    buildModelSpec({ name: 'demo', gpuIds: ['gpu-1'], gpuType: 'Ascend 910B' }),
  ),
  'INVALID_ARGS',
)
const advanced = buildModelSpec({
  name: 'demo',
  source: 'huggingface',
  huggingfaceRepoId: 'a/b',
  extra: { disaggregation: { mode: 'vllm-mooncake' } },
})
assert.deepEqual(advanced.disaggregation, { mode: 'vllm-mooncake' })
assert.equal(advanced.name, 'demo')

assert.deepEqual(pickUpdateFields({ id: 1, name: 'x', source: 'local_path', local_path: '/p', state: 'running' }), {
  name: 'x',
  source: 'local_path',
  local_path: '/p',
})
assert.equal(requiresRestart(['replicas']), false)
assert.equal(requiresRestart(['backend_parameters']), true)

// --- benchmark body ----------------------------------------------

assert.deepEqual(buildBenchmarkBody({ name: 'b1', modelId: 12 }), {
  name: 'b1',
  target_mode: 'model_instance',
  model_id: 12,
})
assert.deepEqual(
  buildBenchmarkBody({
    name: 'b2',
    modelId: 12,
    loadType: 'concurrency',
    datasetInputTokens: 1024,
    datasetOutputTokens: 256,
    requestRate: 1,
    stages: [{ rate: 1, max_requests: 8, max_seconds: 600 }],
  }),
  {
    name: 'b2',
    target_mode: 'model_instance',
    model_id: 12,
    load_type: 'concurrency',
    dataset_input_tokens: 1024,
    dataset_output_tokens: 256,
    request_rate: 1,
    stages: [{ rate: 1, max_requests: 8, max_seconds: 600 }],
  },
)
assert.deepEqual(buildBenchmarkBody({ name: 'b3', targetMode: 'route', routeName: 'qwen3-demo' }), {
  name: 'b3',
  target_mode: 'route',
  route_name: 'qwen3-demo',
})
assert.deepEqual(buildBenchmarkBody({ name: 'b4', modelId: 12, maxRequests: 8, maxSeconds: 600 }).stages, [
  { max_requests: 8, max_seconds: 600 },
])
await expectCode(Promise.resolve().then(() => buildBenchmarkBody({ name: 'x' })), 'INVALID_ARGS')
await expectCode(
  Promise.resolve().then(() => buildBenchmarkBody({ name: 'x', modelId: 12, loadType: 'burst' })),
  'INVALID_ARGS',
)
await expectCode(
  Promise.resolve().then(() =>
    buildBenchmarkBody({ name: 'x', modelId: 12, stages: [{ rate: 1, bogus: 2 }] }),
  ),
  'INVALID_ARGS',
)
await expectCode(
  Promise.resolve().then(() => buildBenchmarkBody({ name: 'x', targetMode: 'route' })),
  'INVALID_ARGS',
)

const row = benchmarkRow({
  id: 7,
  name: 'bench-demo',
  state: 'running',
  progress: 0.5,
  time_to_first_token_mean: 120,
  requests_per_second_mean: 4.2,
  dataset_input_tokens: 1024,
  created_at: '2026-11-06T01:00:00Z',
})
assert.equal(row.ttftMeanMs, 120)
assert.equal(row.rpsMean, 4.2)
assert.equal(row.datasetInputTokens, 1024)
assert.equal(row.createdAt, '2026-11-06T01:00:00.000Z')

assert.deepEqual(resultRows({ items: [{ rate: 1 }], pagination: null }), [{ rate: 1 }])
assert.deepEqual(resultRows([{ rate: 2 }]), [{ rate: 2 }])
assert.deepEqual(resultRows(null), [])
assert.equal(logText({ text: 'line\n' }).text, 'line\n')
assert.equal(logText({ json: { logs: ['a', 'b'] } }).text, 'a\nb')
assert.equal(logText({ json: { content: 'c' } }).text, 'c')
assert.equal(logText({ json: null }).text, '')

// --- operation permissions --------------------------------------------------

assert.deepEqual(normalizePermissions(undefined), { ...PERMISSION_DEFAULTS })
assert.deepEqual(normalizePermissions({ delete: false }), { ...PERMISSION_DEFAULTS, delete: false })
await expectCode(Promise.resolve().then(() => normalizePermissions({ nope: true })), 'SITE_INVALID')
await expectCode(Promise.resolve().then(() => normalizePermissions({ deploy: 'yes' })), 'SITE_INVALID')

const allAllowed = { config: { allowWrites: true, permissions: { ...PERMISSION_DEFAULTS } } }
assert.equal(isScopeAllowed(allAllowed, 'deploy'), true)
assert.equal(isScopeAllowed(allAllowed, 'inference'), true)
const deleteClosed = {
  config: { allowWrites: true, permissions: { ...PERMISSION_DEFAULTS, delete: false } },
}
assert.equal(isScopeAllowed(deleteClosed, 'delete'), false)
assert.equal(isScopeAllowed(deleteClosed, 'deploy'), true)
const readOnly = { config: { allowWrites: false, permissions: { ...PERMISSION_DEFAULTS } } }
assert.equal(isScopeAllowed(readOnly, 'deploy'), false)
assert.equal(isScopeAllowed(readOnly, 'raw'), false)
assert.equal(isScopeAllowed(readOnly, 'inference'), true)

// --- every registered tool uses the supported schema subset -----------------

const { tools } = mountPlugin({ dataDir: 'schemas-only', baseUrl: '', secretsBackend: 'none' })
assert.equal(tools.size, 20)
for (const [name, definition] of tools) {
  assert.ok(name.startsWith('gpustack_'), `unexpected tool name: ${name}`)
  assert.ok(typeof definition.description === 'string' && definition.description.length > 20, `${name} description`)
  const parameterViolations = checkSupportedSchema(definition.parameters, `${name}.parameters`)
  assert.deepEqual(parameterViolations, [], `${name} parameters: ${parameterViolations.join('; ')}`)
  const outputViolations = checkSupportedSchema(definition.output.schema, `${name}.output.schema`)
  assert.deepEqual(outputViolations, [], `${name} output: ${outputViolations.join('; ')}`)
}

// --- domain tool registry ---------------------------------------------------

const allOn = mountPlugin({
  dataDir: 'schemas-only',
  baseUrl: '',
  secretsBackend: 'none',
  tools: { gpuInstances: true, cloud: true, admin: true },
})
assert.equal(allOn.tools.size, 23)
for (const name of ['gpustack_gpu_instances', 'gpustack_cloud', 'gpustack_admin']) {
  assert.ok(allOn.tools.has(name), `${name} must be registerable`)
}

const allOff = mountPlugin({
  dataDir: 'schemas-only',
  baseUrl: '',
  secretsBackend: 'none',
  tools: {
    instances: false,
    backends: false,
    routes: false,
    providers: false,
    cache: false,
    cluster: false,
    access: false,
  },
})
assert.equal(allOff.tools.size, 13)

assert.throws(() => mountPlugin({ dataDir: 'schemas-only', tools: { nosuch: true } }), /tools/)

// Every domain action path is absolute and every ${token} is a declared param.
for (const spec of Object.values(DOMAIN_SPECS)) {
  assert.ok(spec.name.startsWith('gpustack_'), `${spec.name} name`)
  const parameterSchema = tools.get(spec.name)?.parameters
  if (parameterSchema !== undefined) {
    const declared = new Set(Object.keys(parameterSchema.properties ?? {}))
    for (const [key, action] of Object.entries(spec.actions)) {
      assert.ok(action.path.startsWith('/v2/') || action.path.startsWith('/v1'), `${spec.name}.${key} path`)
      for (const match of action.path.matchAll(/\$\{(\w+)\}/g)) {
        assert.ok(declared.has(match[1]), `${spec.name}.${key} uses undeclared parameter ${match[1]}`)
      }
      assert.ok(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(action.method), `${spec.name}.${key} method`)
      assert.ok(typeof action.summary === 'string' && action.summary.length > 0, `${spec.name}.${key} summary`)
    }
  }
}

console.log('unit tests passed')
