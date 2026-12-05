/** Capability-domain tools, model/usage/benchmark extensions, and file-mode inference. */

import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MOCK_API_KEY, startMock } from './mock-server.mjs'
import { mountPlugin, call, render, expectCode } from './helpers.mjs'
import { SiteStore } from '../lib/site.js'

process.env.GPUSTACK_DOMAIN_KEY = MOCK_API_KEY

const mock = await startMock()
const dataDir = join(tmpdir(), `dsh-gpustack-domains-${process.pid}-${Date.now()}`)
const { tools } = mountPlugin({
  baseUrl: mock.baseUrl,
  apiKeyEnv: 'GPUSTACK_DOMAIN_KEY',
  secretsBackend: 'env',
  dataDir,
  audit: false,
  tools: { admin: true, cloud: true, gpuInstances: true },
})

try {
  // --- routes: list / create / get / delete confirm ---------------------------
  const routes = await call(tools, 'gpustack_routes', { action: 'list' })
  assert.equal(routes.items.length, 1)
  assert.equal(routes.count, 1)
  assert.match(render(tools, 'gpustack_routes', { action: 'list' }, routes), /qwen3-route/)

  const created = await call(tools, 'gpustack_routes', { action: 'create', body: { name: 'new-route' } })
  assert.equal(created.ok, true)
  assert.equal(created.data.name, 'new-route')
  assert.equal(created.method, 'POST')

  const got = await call(tools, 'gpustack_routes', { action: 'get', id: 1 })
  assert.equal(got.data.id, 1)

  await expectCode(call(tools, 'gpustack_routes', { action: 'get' }), 'INVALID_ARGS')
  await expectCode(call(tools, 'gpustack_routes', { action: 'create' }), 'INVALID_ARGS')
  await expectCode(call(tools, 'gpustack_routes', { action: 'delete', id: 1 }), 'CONFIRM_REQUIRED')

  const deleted = await call(tools, 'gpustack_routes', { action: 'delete', id: 1, confirm: true })
  assert.equal(deleted.ok, true)
  assert.equal(deleted.method, 'DELETE')
  await expectCode(call(tools, 'gpustack_routes', { action: 'bogus' }), 'INVALID_ARGS')

  // --- backends / cache text response ----------------------------------------
  const backends = await call(tools, 'gpustack_backends', { action: 'configs' })
  assert.equal(backends.items[0].name, 'vllm')

  const cacheLogs = await call(tools, 'gpustack_cache', { action: 'service-logs', id: 3 })
  assert.match(cacheLogs.text, /cache service starting/)
  assert.match(render(tools, 'gpustack_cache', { action: 'service-logs' }, cacheLogs), /cache service starting/)

  // --- cache logs: tail as a line count (integer or numeric string) ----------
  const tailed = await call(tools, 'gpustack_cache', { action: 'service-logs', id: 3, tail: 120 })
  assert.match(tailed.text, /cache service starting/)
  assert.equal(mock.requests.at(-1).query.tail, '120')

  const tailedString = await call(tools, 'gpustack_cache', { action: 'service-logs', id: 3, tail: '50' })
  assert.equal(tailedString.ok, true)
  assert.equal(mock.requests.at(-1).query.tail, '50')

  await expectCode(call(tools, 'gpustack_cache', { action: 'service-logs', id: 3, tail: 'abc' }), 'INVALID_ARGS')
  await expectCode(call(tools, 'gpustack_cache', { action: 'services', tail: 100 }), 'INVALID_ARGS')

  // --- cache instance logs: instance id resolves the owning cache service ----
  const instanceLogs = await call(tools, 'gpustack_cache', { action: 'instance-logs', id: 52, tail: 120 })
  assert.equal(instanceLogs.path, '/v2/cache-services/3/instances/52/logs')
  assert.match(instanceLogs.text, /cache instance starting/)
  assert.equal(mock.requests.at(-1).query.tail, '120')

  // The documented service-id + subId form still works and skips the lookup.
  const instanceLogsExplicit = await call(tools, 'gpustack_cache', { action: 'instance-logs', id: 3, subId: 52 })
  assert.equal(instanceLogsExplicit.path, '/v2/cache-services/3/instances/52/logs')

  // Unknown id and service-only id both fail with an actionable INVALID_ARGS.
  await expectCode(call(tools, 'gpustack_cache', { action: 'instance-logs', id: 999 }), 'INVALID_ARGS')
  await expectCode(call(tools, 'gpustack_cache', { action: 'instance-logs', id: 3 }), 'INVALID_ARGS')

  const deletedInstance = await call(tools, 'gpustack_cache', { action: 'delete-instance', id: 52, confirm: true })
  assert.equal(deletedInstance.path, '/v2/cache-services/3/instances/52')
  assert.equal(deletedInstance.method, 'DELETE')

  // --- cloud provider-proxy: tail stays a path segment ----------------------
  const proxy = await call(tools, 'gpustack_cloud', { action: 'proxy', id: 1, tail: 'v1/models' })
  assert.equal(proxy.path, '/v2/cloud-credentials/1/provider-proxy/v1/models')
  assert.equal(proxy.ok, true)

  // --- instances: binary log download ----------------------------------------
  const download = await call(tools, 'gpustack_instances', { action: 'download-logs', id: 34 })
  assert.ok(download.filePath, 'download must report a file path')
  assert.ok(download.filePath.endsWith('.zip'), `unexpected file: ${download.filePath}`)
  assert.ok(download.bytes > 0)
  assert.ok(existsSync(download.filePath))
  assert.match(render(tools, 'gpustack_instances', { action: 'download-logs' }, download), /已保存/)

  // --- models: revisions action ---------------------------------------------
  const revisions = await call(tools, 'gpustack_models', { action: 'revisions', modelId: 12 })
  assert.equal(revisions.mode, 'action')
  assert.equal(revisions.items.length, 2)
  assert.equal(revisions.status, 200)
  assert.match(render(tools, 'gpustack_models', {}, revisions), /revision/)
  await expectCode(call(tools, 'gpustack_models', { action: 'revisions' }), 'INVALID_ARGS')
  await expectCode(call(tools, 'gpustack_models', { action: 'delete-revision', modelId: 12, revision: 1 }), 'CONFIRM_REQUIRED')

  // --- usage: resource breakdown --------------------------------------------
  const usage = await call(tools, 'gpustack_usage', {
    action: 'resource-breakdown',
    startDate: '2026-11-01',
    endDate: '2026-11-07',
  })
  assert.equal(usage.action, 'resource-breakdown')
  assert.equal(usage.breakdown.rows.length, 1)
  assert.match(render(tools, 'gpustack_usage', {}, usage), /资源|gpu/)

  // --- dashboards: Grafana 302 is reported, not followed ---------------------
  const clusterDashboard = await call(tools, 'gpustack_cluster', { action: 'dashboard', id: 1 })
  assert.equal(clusterDashboard.redirectUrl, 'http://grafana.example/d/cluster?var-cluster=1')
  assert.equal(clusterDashboard.status, 302)
  assert.match(render(tools, 'gpustack_cluster', {}, clusterDashboard), /看板地址：http:\/\/grafana\.example/)

  const modelDashboard = await call(tools, 'gpustack_models', { action: 'dashboard', modelId: 12 })
  assert.equal(modelDashboard.redirectUrl, 'http://grafana.example/d/model?var-model=qwen3-demo')

  // --- benchmark: dashboard and update --------------------------------------
  const dashboard = await call(tools, 'gpustack_benchmark', { action: 'dashboard', benchmarkId: 7 })
  assert.equal(dashboard.detail.benchmark_id, 7)

  const benchUpdate = await call(tools, 'gpustack_benchmark', {
    action: 'update',
    benchmarkId: 7,
    body: { description: 'x' },
  })
  assert.equal(benchUpdate.detail.description, 'x')

  // --- model files -----------------------------------------------------------
  const files = await call(tools, 'gpustack_models', { action: 'files' })
  assert.equal(files.items.length, 1)
  assert.equal(files.items[0].name, 'qwen3-demo.gguf')

  // --- inference modes ------------------------------------------------------
  const embedding = await call(tools, 'gpustack_chat', { model: 'qwen3-demo', mode: 'embeddings', prompt: 'hello' })
  assert.equal(embedding.mode, 'embeddings')
  assert.equal(embedding.data.data.length, 1)

  mkdirSync(dataDir, { recursive: true })
  const audioPath = join(dataDir, 'sample.wav')
  writeFileSync(audioPath, 'RIFFfakewav')
  const transcript = await call(tools, 'gpustack_chat', {
    model: 'whisper',
    mode: 'transcribe',
    filePath: audioPath,
  })
  assert.match(JSON.stringify(transcript.data), /hello from multipart/)
  const multipartSeen = mock.requests.some(
    (entry) =>
      entry.path === '/v1/audio/transcriptions' &&
      String(entry.headers['content-type'] ?? '').startsWith('multipart/form-data'),
  )
  assert.ok(multipartSeen, 'transcribe must send multipart/form-data')

  const speech = await call(tools, 'gpustack_chat', { model: 'tts', mode: 'speech', prompt: '你好' })
  assert.ok(speech.filePath && existsSync(speech.filePath))
  assert.equal(speech.contentType, 'audio/mpeg')

  // --- permission gating on domain writes -----------------------------------
  const restrictedDir = join(tmpdir(), `dsh-gpustack-domain-restricted-${process.pid}-${Date.now()}`)
  const site = new SiteStore({ dir: restrictedDir })
  await site.write({ baseUrl: mock.baseUrl, permissions: { update: false } })
  const restricted = mountPlugin({
    baseUrl: '',
    apiKeyEnv: 'GPUSTACK_DOMAIN_KEY',
    secretsBackend: 'env',
    dataDir: restrictedDir,
    audit: false,
  })
  await expectCode(
    call(restricted.tools, 'gpustack_routes', { action: 'create', body: { name: 'blocked' } }),
    'PERMISSION_DENIED',
  )
  const readable = await call(restricted.tools, 'gpustack_routes', { action: 'list' })
  assert.equal(readable.ok, true)
} finally {
  await mock.close()
}

console.log('domain tests passed')
