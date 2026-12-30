import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { MOCK_API_KEY, startMock } from './mock-server.mjs'
import { mountPlugin, call, expectCode, render } from './helpers.mjs'
import { normalizePathList, projectResponse } from '../lib/response-projection.js'
import { AuditLog } from '../lib/audit.js'
import { summarizeLogErrors } from '../lib/log-query.js'
import { truncateKeepingTail } from '../lib/tools/common.js'
import { buildBenchmarkReport } from '../lib/benchmark-report.js'

process.env.GPUSTACK_FIX_KEY = MOCK_API_KEY
const mock = await startMock()
const dataDir = join(tmpdir(), `dsh-gpustack-fixes-${process.pid}-${Date.now()}`)
const { tools } = mountPlugin({
  baseUrl: mock.baseUrl,
  apiKeyEnv: 'GPUSTACK_FIX_KEY',
  secretsBackend: 'env',
  dataDir,
  audit: false,
})

try {
  // fields may arrive as a JSON-encoded array string when the schema is `any`.
  assert.deepEqual(normalizePathList('["id","name"]'), ['id', 'name'])
  assert.deepEqual(normalizePathList('id,name'), ['id', 'name'])
  assert.deepEqual(normalizePathList(['id', 'name']), ['id', 'name'])
  assert.deepEqual(projectResponse({ items: [{ id: 1, name: 'a' }] }, { fields: '["items.id","items.name"]' }), {
    value: { items: [{ id: 1, name: 'a' }] },
    fields: ['items.id', 'items.name'],
    omitted: [],
  })

  // A real route target id filters by route_id instead of returning the global list.
  const targets = await call(tools, 'gpustack_routes', { action: 'targets', id: 1 })
  assert.equal(targets.count, 1)
  assert.equal(targets.items[0].route_id, 1)
  assert.ok(mock.requests.some((r) => r.path === '/v2/model-route-targets' && r.query.route_id === '1'))

  // add-targets is documented and enforced as an impact operation.
  await expectCode(call(tools, 'gpustack_routes', { action: 'add-targets', id: 1, body: [{ id: 5, model_id: 12, weight: 50 }] }), 'CONFIRM_REQUIRED')
  const replaced = await call(tools, 'gpustack_routes', {
    action: 'add-targets', id: 1, body: [{ id: 5, model_id: 12, weight: 50 }], confirm: true,
  })
  assert.equal(replaced.ok, true)
  assert.equal(replaced.items.length, 1)
  assert.equal(replaced.items[0].weight, 50)

  // A projected 200 with an unknown path must not masquerade as an empty result.
  const missed = await call(tools, 'gpustack_request', { path: '/v2/model-routes', fields: ['items[0].nope'] })
  assert.equal(missed.ok, true)
  assert.match(missed.warning, /fields 投影未命中/)

  const projected = await call(tools, 'gpustack_request', { path: '/v2/model-routes', fields: '["items.id","items.name"]' })
  assert.equal(projected.data.items[0].id, 1)
  assert.equal(projected.warning, null)

  // A successful 200 with JSON null is success (previous mock returns null for model delete).
  const deleted = await call(tools, 'gpustack_model_action', { modelId: 12, action: 'delete', confirm: true })
  assert.equal(deleted.ok, true)
  assert.equal(deleted.message, '模型已删除')

  // Benchmark metrics mode must actually render metrics/report, not an empty shell.
  const metrics = await call(tools, 'gpustack_benchmark', { action: 'metrics', benchmarkId: 7 })
  const metricsText = render(tools, 'gpustack_benchmark', { action: 'metrics' }, metrics)
  assert.match(metricsText, /指标：/)
  assert.ok(metricsText.length > 200)

  // Concurrency is a stream count, never req/s.
  const report = buildBenchmarkReport(
    { state: 'completed', load_type: 'concurrency', recommended_rate: 8, validity: { sufficient: true, warnings: [] } },
    [],
  )
  assert.match(report.recommendedRateAssessment.message, /8 并发流/)
  assert.doesNotMatch(report.recommendedRateAssessment.message, /req\/s/)
  assert.equal(report.recommendedRateAssessment.rateUnit, '并发流')

  // Log summaries: informational KV capacity is not an OOM, while a real shortage still is.
  assert.equal(summarizeLogErrors('INFO Available KV cache memory: 42 GiB').hasErrors, false)
  assert.equal(summarizeLogErrors('ERROR No available KV cache memory left for request').categories[0].code, 'kv_cache_memory')
  const huge = Array.from({ length: 200 }, (_, i) => `line ${i}`).join('\n')
  const kept = truncateKeepingTail(huge, 100)
  assert.match(kept, /保留末尾最新 100 字符/)
  assert.match(kept, /line 199$/m)
  assert.doesNotMatch(kept, /^line 0\n/)
} finally {
  await mock.close?.()
  await rm(dataDir, { recursive: true, force: true })
}

// Audit must not redact operation names as if they were API keys.
const auditDir = await mkdtemp(join(tmpdir(), 'dsh-gpustack-audit-'))
try {
  const audit = new AuditLog({ dataDir: auditDir, enabled: true, debug: () => {} })
  audit.append({ tool: 'gpustack_update_model', api: 'management', method: 'PUT', path: '/v2/models/12', status: 200, ok: true, durationMs: 2 })
  audit.append({ tool: 'gpustack_model_action', api: 'management', method: 'DELETE', path: '/v2/models/12', status: 200, ok: true, durationMs: 2 })
  await audit.flush()
  const rows = (await readFile(join(auditDir, 'audit.log'), 'utf8')).trim().split('\n').map((line) => JSON.parse(line))
  assert.deepEqual(rows.map((r) => r.tool), ['gpustack_update_model', 'gpustack_model_action'])
} finally {
  await rm(auditDir, { recursive: true, force: true })
}

console.log('manual fixes tests passed')
