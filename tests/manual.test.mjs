import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { mountPlugin, call, render } from './helpers.mjs'
import { getCatalog, resolveOperation, searchOperations } from '../lib/manual/catalog.js'

const OPENAPI = JSON.parse(readFileSync(new URL('../manual/source/openapi-v2.3.1.json', import.meta.url), 'utf8'))

function openapiOperationIds() {
  const ids = []
  for (const [path, methods] of Object.entries(OPENAPI.paths)) {
    for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
      if (methods[method]?.operationId) ids.push(`${method.toUpperCase()} ${path}`)
    }
  }
  return ids
}

test('manual covers all 271 official operations and has workflow cards', () => {
  const catalog = getCatalog()
  const expected = new Set(openapiOperationIds())
  const api = new Set(catalog.operations.filter((card) => card.kind === 'api').map((card) => card.id))
  assert.equal(expected.size, 271)
  assert.deepEqual([...expected].filter((id) => !api.has(id)), [])
  assert.deepEqual([...api].filter((id) => !expected.has(id)), [])
  assert.equal(catalog.operations.filter((card) => card.kind === 'workflow').length, 8)
  for (const card of catalog.operations) {
    assert.ok(card.title && card.summary, `${card.id}: missing title/summary`)
    assert.ok(Array.isArray(card.params), `${card.id}: params must be array`)
    assert.ok(Array.isArray(card.impact) && card.impact.length > 0, `${card.id}: empty impact`)
    assert.ok(Array.isArray(card.calls) && card.calls.length > 0, `${card.id}: missing calls`)
  }
})

test('the most dangerous operations have explicit, human-readable effects', () => {
  const restart = resolveOperation('POST /v2/models/{id}/restart')
  assert.match(restart.title, /重启/)
  assert.match(restart.impact.join('\n'), /全部实例|整组|role-only/)
  assert.match(restart.impact.join('\n'), /数分钟|KV/)
  assert.ok(restart.calls.some((c) => c.tool === 'gpustack_model_action' && c.args.action === 'restart'))

  const add = resolveOperation('POST /v2/model-routes/{id}/add-targets')
  assert.match(add.title, /不是追加/)
  assert.match(add.impact.join('\n'), /替换整个目标列表/)
  assert.match(add.impact.join('\n'), /100% 切流/)
  assert.ok(add.calls.some((c) => c.tool === 'gpustack_routes' && c.args.action === 'add-targets'))
  assert.ok(add.params.some((p) => p.name === 'body' && /数组/.test(p.description)))

  const del = resolveOperation('DELETE /v2/models/{id}')
  assert.equal(del.confirmGate, 'required')
  assert.match(del.impact.join('\n'), /200.*null|202|不可恢复/)

  const bench = resolveOperation('POST /v2/benchmarks')
  assert.match(bench.impact.join('\n'), /异步|占用.*GPU/)
  assert.match(bench.impact.join('\n'), /concurrency.*不是 req\/s|并发流数/)
})

test('manual index, search, get and sources work through the tool', async () => {
  const { tools } = mountPlugin({ dataDir: 'manual-test', baseUrl: '', secretsBackend: 'none' })
  const index = await call(tools, 'gpustack_manual', { action: 'index' })
  assert.match(render(tools, 'gpustack_manual', { action: 'index' }, index), /271 API/)

  const found = await call(tools, 'gpustack_manual', { action: 'search', query: '重启模型 影响' })
  assert.equal(found.results[0].id, 'POST /v2/models/{id}/restart')

  const got = await call(tools, 'gpustack_manual', { action: 'get', id: 'POST /v2/model-routes/{id}/add-targets' })
  const text = render(tools, 'gpustack_manual', { action: 'get' }, got)
  assert.match(text, /参数：/)
  assert.match(text, /影响：/)
  assert.match(text, /替换整个目标列表/)
  assert.match(text, /官方依据：/)
  assert.match(text, /00a18479434a120974f29930171e77f82e1d99f2/)

  const full = await call(tools, 'gpustack_manual', { action: 'get', id: 'POST /v2/models', view: 'full' })
  assert.ok(full.card.params.length > 10)
  assert.match(render(tools, 'gpustack_manual', { action: 'get' }, full), /backend_parameters/)

  const sources = await call(tools, 'gpustack_manual', { action: 'sources' })
  assert.match(render(tools, 'gpustack_manual', { action: 'sources' }, sources), /v2\.3\.1|Apache-2\.0/)
})

test('manual aliases, workflow cards and unknown-id suggestions work', async () => {
  assert.equal(resolveOperation('gpustack_model_plan')?.kind, 'workflow')
  assert.equal(resolveOperation('gpustack_routes add-targets')?.id, 'POST /v2/model-routes/{id}/add-targets')
  const { tools: planTools } = mountPlugin({ dataDir: 'manual-test', baseUrl: '', secretsBackend: 'none' })
  const plan = await call(planTools, 'gpustack_manual', {
    action: 'get',
    id: 'gpustack_model_plan',
  })
  assert.match(render(planTools, 'gpustack_manual', {}, plan), /planId|快照/)
  const { tools } = mountPlugin({ dataDir: 'manual-test', baseUrl: '', secretsBackend: 'none' })
  await assert.rejects(
    () => call(tools, 'gpustack_manual', { action: 'get', id: 'restart-all-the-things' }),
    (error) => /未知操作 id/.test(error.message) && /search/.test(error.message),
  )
})

test('manual registers as a native DSH skill with the official references bundled', () => {
  const { skills } = mountPlugin({ dataDir: 'manual-test', baseUrl: '', secretsBackend: 'none' })
  assert.equal(skills.length, 1)
  const skill = skills[0]
  assert.equal(skill.name, 'gpustack-manual')
  assert.equal(skill.source, 'runtime')
  assert.match(skill.description, /参数|影响|restart|route/)
  assert.match(skill.content, /add-targets.*整体替换/)
  assert.ok(existsSync(skill.resourceBase.path))
  assert.ok(existsSync(new URL('../manual/official/gpustack-model-management/SKILL.md', import.meta.url)))
  assert.ok(existsSync(new URL('../manual/official/gpustack-model-management/references/gotchas.md', import.meta.url)))
})

test('search returns relevant hits without drowning generic words', () => {
  const restart = searchOperations('重启模型', { limit: 5 })
  assert.equal(restart.matches[0].id, 'POST /v2/models/{id}/restart')
  const route = searchOperations('route targets weight', { limit: 5 })
  assert.ok(route.matches.some((m) => m.id.includes('model-route-targets') || m.id.includes('model-routes')))
})
