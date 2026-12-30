import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mountPlugin } from './helpers.mjs'
import { classifyCall, checkScope, scopeSummary } from '../lib/policy.js'

const root = mkdtempSync(join(tmpdir(), 'dsh-gpustack-scope-'))
try {
  const { guards } = mountPlugin({ dataDir: root, baseUrl: '', secretsBackend: 'none' })
  assert.equal(guards.length, 1)
  const guard = guards[0]
  const setMode = (mode) => writeFileSync(join(root, 'site.json'), JSON.stringify({ baseUrl: 'http://127.0.0.1:1', scopeMode: mode }))
  const call = (name, args) => guard({ name, arguments: args })
  const explains = (text, pattern) => typeof text === 'string' && pattern.test(text)

  // Default (no scopeMode) is daily: no deletes/secret reads; ordinary work still runs.
  assert.match(scopeSummary('daily'), /日常/)
  assert.equal(call('gpustack_routes', { action: 'targets', id: 1 }), undefined)
  assert.equal(call('gpustack_routes', { action: 'add-targets', id: 1, body: [] }), undefined)
  assert.equal(call('gpustack_model_action', { action: 'restart', modelId: 7 }), undefined)
  assert.ok(explains(call('gpustack_model_action', { action: 'delete', modelId: 7, confirm: true }), /日常.*不可逆/))
  assert.ok(explains(call('gpustack_routes', { action: 'delete-target', id: 1, subId: 2, confirm: true }), /日常.*不可逆/))
  assert.match(scopeSummary('daily'), /禁止删除/)

  // Read-only is stricter than the old allowWrites=false mode: inference/tests are blocked too.
  setMode('readonly')
  assert.equal(call('gpustack_models', { modelId: 7 }), undefined)
  assert.equal(call('gpustack_model_plan', { modelId: 7, patch: {} }), undefined)
  assert.equal(call('gpustack_manual', { action: 'get', id: 'gpustack_model_plan' }), undefined)
  assert.equal(call('gpustack_benchmark', { action: 'wait', benchmarkId: 7 }), undefined)
  assert.equal(call('gpustack_benchmark', { action: 'compare', ids: [7, 8] }), undefined)
  assert.match(call('gpustack_chat', { model: 'x', prompt: 'hi' }), /只读.*推理/)
  assert.match(call('gpustack_routes', { action: 'add-targets', id: 1, body: [] }), /只读/)
  assert.match(call('gpustack_benchmark', { action: 'create' }), /只读/)
  assert.match(call('gpustack_request', { path: '/v2/model-routes', method: 'POST', body: [] }), /只读/)

  // Raw endpoints are classified by final method+path, not by the raw escape hatch.
  assert.match(call('gpustack_request', { method: 'DELETE', path: '/v2/models/7', confirm: true }), /只读/)
  assert.equal(call('gpustack_request', { method: 'GET', path: '/v2/models/7' }), undefined)

  setMode('open')
  assert.equal(call('gpustack_model_action', { action: 'delete', modelId: 7, confirm: true }), undefined)
  assert.equal(call('gpustack_benchmark', { action: 'create' }), undefined)
  assert.equal(call('gpustack_request', { method: 'DELETE', path: '/v2/models/7', confirm: true }), undefined)

  // Gateway address / trust anchor is never writable by the model in any mode.
  assert.match(call('gpustack_config', { action: 'set', baseUrl: 'http://evil.example' }), /不允许修改 GPUStack 集群地址/)
  assert.equal(call('gpustack_config', { action: 'show' }), undefined)
  // Non-GPUStack tools are left to their own guards.
  assert.equal(call('gpustack_manual', { action: 'index' }), undefined)
  assert.equal(guard({ name: 'pwsh', arguments: { command: 'echo hi' } }), undefined)

  // Raw path parsing recognises numeric ids against OpenAPI templates.
  assert.equal(classifyCall('gpustack_request', { method: 'POST', path: '/v2/models/7/restart' }).risk, 'high')
  assert.equal(classifyCall('gpustack_request', { method: 'POST', path: '/v2/model-routes/12/add-targets' }).op, 'POST /v2/model-routes/{id}/add-targets')
  assert.equal(classifyCall('gpustack_request', { method: 'POST', path: '/v1/chat/completions' }).risk, 'inference')
  assert.equal(checkScope(classifyCall('gpustack_manual', {}), 'readonly'), null)

  // Every registered typed action has an explicit risk classification; new tools
  // cannot silently fall into the unknown bucket when policy is expanded.
  const { tools } = mountPlugin({ dataDir: root, baseUrl: '', secretsBackend: 'none' })
  const unknown = []
  for (const [name, definition] of tools) {
    if (name === 'gpustack_request' || name === 'gpustack_manual') continue
    const actions = definition.parameters?.properties?.action?.enum
    if (Array.isArray(actions)) {
      for (const action of actions) if (classifyCall(name, { action }).unknown) unknown.push(`${name}.${action}`)
    } else if (classifyCall(name, {}).unknown) unknown.push(name)
  }
  assert.deepEqual(unknown, [])
} finally {
  rmSync(root, { recursive: true, force: true })
}

console.log('scope tests passed')
