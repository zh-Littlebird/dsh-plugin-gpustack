/** Settings API tests: state, save, credential write, and connection test. */

import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { access, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRuntime } from '../lib/config.js'
import { HttpTransport } from '../lib/http.js'
import { GpuStackClient } from '../lib/api.js'
import { createUiHandler, registerUiRoute } from '../lib/ui-api.js'
import { MOCK_API_KEY, startMock } from './mock-server.mjs'

const OWNER_PEER = { id: 'test-owner', principal: { kind: 'owner' } }
const NON_OWNER_PEER = { id: 'test-viewer', principal: { kind: 'viewer' } }

async function pathExists(path) {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

async function invokeRouteHandler(handler, req, peer) {
  let status = 0
  let headers = {}
  let text = ''
  const res = {
    writeHead(value, nextHeaders) {
      status = value
      headers = nextHeaders
    },
    end(value) {
      text = String(value ?? '')
    },
  }
  await handler(req, res, peer)
  return { status, headers, body: JSON.parse(text) }
}

/**
 * Route-level auth tests. They run through registerUiRoute and a dedicated
 * runtime so denied requests can be checked for file/network/audit effects.
 */
async function runUiRouteAuthTests(mock) {
  const envDataDir = process.env.DSH_GPUSTACK_DATA_DIR
  const envBaseUrl = process.env.GPUSTACK_BASE_URL
  const envApiKey = process.env.GPUSTACK_UI_AUTH_TEST_KEY
  delete process.env.DSH_GPUSTACK_DATA_DIR
  delete process.env.GPUSTACK_BASE_URL
  process.env.GPUSTACK_UI_AUTH_TEST_KEY = MOCK_API_KEY

  const dataDir = await mkdtemp(join(tmpdir(), 'dsh-gpustack-ui-auth-'))
  let authServer
  try {
    let resolveCalls = 0
    let clientForCalls = 0
    let auditAppends = 0
    const baseRuntime = createRuntime({
      baseUrl: mock.baseUrl,
      apiKeyEnv: 'GPUSTACK_UI_AUTH_TEST_KEY',
      secretsBackend: 'env',
      dataDir,
      audit: false,
    })
    const runtime = {
      ...baseRuntime,
      resolveSettings(options) {
        resolveCalls += 1
        return baseRuntime.resolveSettings(options)
      },
    }
    const clientFor = ({ settings }) => {
      clientForCalls += 1
      const transport = new HttpTransport({ settings, debug: () => {} })
      return { transport, client: new GpuStackClient({ settings, transport }) }
    }
    const audit = { append() { auditAppends += 1 } }

    let route
    const ctx = {
      inject(names, callback) {
        assert.deepEqual([...names], ['webServer'])
        callback(ctx)
      },
      get(name) {
        if (name !== 'webServer') return undefined
        return {
          register(value) {
            route = value
            return () => {}
          },
        }
      },
    }
    registerUiRoute(ctx, { runtime, clientFor, audit, debug: () => {} })
    assert.ok(route, 'registerUiRoute must register the settings route')
    assert.equal(route.kind, 'prefix')
    assert.equal(route.path, '/gpustack-ui')
    assert.equal(route.auth, 'required')
    assert.equal(route.handler.length, 3, 'owner-guarded handler must accept req, res, peer')

    let activePeer
    authServer = createServer((req, res) => route.handler(req, res, activePeer))
    await new Promise((resolve) => authServer.listen(0, '127.0.0.1', resolve))
    const address = authServer.address()
    const port = typeof address === 'object' && address !== null ? address.port : 0
    const authBase = `http://127.0.0.1:${port}`

    async function call(method, path, options = {}) {
      activePeer = options.peer
      const response = await fetch(`${authBase}${path}`, {
        method,
        headers: {
          accept: 'application/json',
          ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
          ...(options.header === true ? { 'x-gpustack-ui': '1' } : {}),
          ...(options.origin === undefined ? {} : { origin: options.origin }),
        },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
      })
      return { status: response.status, headers: response.headers, body: await response.json() }
    }

    const siteFile = baseRuntime.siteStore.file
    const files = [siteFile, join(dataDir, 'credentials.json'), join(dataDir, 'audit.log')]
    for (const file of files) assert.equal(await pathExists(file), false, `unexpected file before requests: ${file}`)
    const requestsBefore = mock.requests.length

    // Missing Peer: even an otherwise valid write must not reach the handler.
    const noPeerWrite = await call('POST', '/gpustack-ui/config', {
      header: true,
      origin: authBase,
      body: { baseUrl: mock.baseUrl },
    })
    assert.equal(noPeerWrite.status, 403)
    assert.equal(noPeerWrite.headers.get('cache-control'), 'no-store')
    assert.deepEqual(noPeerWrite.body, {
      error: {
        code: 'FORBIDDEN',
        message: 'owner access required',
        hint: '请从 Harness owner 的本机会话打开设置页。',
      },
    })
    assert.equal(resolveCalls, 0, 'missing-peer write must not resolve settings')
    assert.equal(clientForCalls, 0, 'missing-peer write must not construct a client')
    assert.equal(auditAppends, 0, 'missing-peer write must not append audit')
    assert.equal(mock.requests.length, requestsBefore, 'missing-peer write must not reach network')
    for (const file of files) assert.equal(await pathExists(file), false, `missing-peer write created ${file}`)

    // Non-owner read and an otherwise valid network-triggering test endpoint.
    const nonOwnerRead = await call('GET', '/gpustack-ui/state', { peer: NON_OWNER_PEER })
    assert.equal(nonOwnerRead.status, 403)
    assert.equal(nonOwnerRead.body.error.code, 'FORBIDDEN')
    assert.equal(resolveCalls, 0, 'non-owner read must not resolve settings')

    const nonOwnerTest = await call('POST', '/gpustack-ui/test', {
      peer: NON_OWNER_PEER,
      header: true,
      origin: authBase,
    })
    assert.equal(nonOwnerTest.status, 403)
    assert.equal(nonOwnerTest.body.error.code, 'FORBIDDEN')
    assert.equal(nonOwnerTest.body.error.message, 'owner access required')
    assert.equal(resolveCalls, 0, 'non-owner test must not resolve settings')
    assert.equal(clientForCalls, 0, 'non-owner test must not construct a client')
    assert.equal(auditAppends, 0, 'non-owner test must not append audit')
    assert.equal(mock.requests.length, requestsBefore, 'non-owner test must not reach network')
    for (const file of files) assert.equal(await pathExists(file), false, `non-owner test created ${file}`)

    // Owner still has to pass the existing write-header, Origin and loopback guards.
    const noHeader = await call('POST', '/gpustack-ui/config', {
      peer: OWNER_PEER,
      body: { allowWrites: false },
    })
    assert.equal(noHeader.status, 403)
    assert.equal(noHeader.body.error.code, 'WRITE_FORBIDDEN')
    assert.equal(auditAppends, 0)
    assert.equal(await pathExists(siteFile), false)

    const crossSite = await call('POST', '/gpustack-ui/config', {
      peer: OWNER_PEER,
      header: true,
      origin: 'http://evil.example',
      body: { allowWrites: false },
    })
    assert.equal(crossSite.status, 403)
    assert.equal(crossSite.body.error.code, 'WRITE_FORBIDDEN')
    assert.equal(auditAppends, 0)
    assert.equal(await pathExists(siteFile), false)

    const nonLoopback = await invokeRouteHandler(
      route.handler,
      {
        socket: { remoteAddress: '192.0.2.10' },
        headers: {},
        method: 'GET',
        url: '/gpustack-ui/health',
      },
      OWNER_PEER,
    )
    assert.equal(nonLoopback.status, 403)
    assert.equal(nonLoopback.body.error.code, 'FORBIDDEN')
    assert.match(nonLoopback.body.error.message, /本机/)

    // Owner is admitted and reaches the original state/write handler.
    const ownerRead = await call('GET', '/gpustack-ui/state', { peer: OWNER_PEER })
    assert.equal(ownerRead.status, 200)
    assert.equal(ownerRead.body.ok, true)
    assert.ok(resolveCalls > 0, 'owner read must resolve settings')

    const ownerWrite = await call('POST', '/gpustack-ui/config', {
      peer: OWNER_PEER,
      header: true,
      origin: authBase,
      body: { allowWrites: false, timeoutMs: 5000 },
    })
    assert.equal(ownerWrite.status, 200)
    assert.deepEqual(ownerWrite.body.saved.sort(), ['allowWrites', 'timeoutMs'])
    assert.equal(ownerWrite.body.config.allowWrites, false)
    assert.equal(ownerWrite.body.config.timeoutMs, 5000)
    assert.equal(auditAppends, 1, 'owner write must reach the original audit path')
    assert.equal(clientForCalls, 0, 'owner state/config calls must not touch the GPUStack network')
    assert.equal(mock.requests.length, requestsBefore)
    assert.equal(await pathExists(siteFile), true, 'owner write must persist through the original handler')
    const saved = await baseRuntime.resolveSettings({ tolerateSecretErrors: true })
    assert.equal(saved.config.allowWrites, false)
    assert.equal(saved.config.timeoutMs, 5000)

    console.log('ui route auth tests passed')
  } finally {
    if (authServer !== undefined) await new Promise((resolve) => authServer.close(resolve))
    await rm(dataDir, { recursive: true, force: true })
    if (envDataDir === undefined) delete process.env.DSH_GPUSTACK_DATA_DIR
    else process.env.DSH_GPUSTACK_DATA_DIR = envDataDir
    if (envBaseUrl === undefined) delete process.env.GPUSTACK_BASE_URL
    else process.env.GPUSTACK_BASE_URL = envBaseUrl
    if (envApiKey === undefined) delete process.env.GPUSTACK_UI_AUTH_TEST_KEY
    else process.env.GPUSTACK_UI_AUTH_TEST_KEY = envApiKey
  }
}

const mock = await startMock()
const dataDir = join(tmpdir(), `dsh-gpustack-ui-${process.pid}-${Date.now()}`)
const runtime = createRuntime({
  baseUrl: '',
  apiKeyEnv: 'GPUSTACK_UI_TEST_KEY',
  secretsBackend: 'file',
  dataDir,
  audit: false,
})
const clientFor = ({ settings }) => {
  const transport = new HttpTransport({ settings, debug: () => {} })
  return { transport, client: new GpuStackClient({ settings, transport }) }
}
const handler = createUiHandler({
  runtime,
  clientFor,
  audit: { append() {} },
  debug: () => {},
})
const server = createServer((req, res) => {
  handler(req, res)
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const address = server.address()
const port = typeof address === 'object' && address !== null ? address.port : 0
const base = `http://127.0.0.1:${port}`

async function call(method, path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      accept: 'application/json',
      ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(options.header === true ? { 'x-gpustack-ui': '1' } : {}),
      ...(options.origin === undefined ? {} : { origin: options.origin }),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })
  const body = await response.json()
  return { status: response.status, body }
}

try {
  await runUiRouteAuthTests(mock)

  // Initial state: no cluster configured, no key.
  const initial = await call('GET', '/gpustack-ui/state')
  assert.equal(initial.status, 200)
  assert.equal(initial.body.baseUrl, null)
  assert.equal(initial.body.credentials.apiKey, 'missing')

  // Writes require the page header.
  const rejected = await call('POST', '/gpustack-ui/config', { body: { baseUrl: mock.baseUrl } })
  assert.equal(rejected.status, 403)
  assert.equal(rejected.body.error.code, 'WRITE_FORBIDDEN')

  // Cross-site origin is refused even with the header.
  const crossSite = await call('POST', '/gpustack-ui/config', {
    header: true,
    origin: 'http://evil.example',
    body: { baseUrl: mock.baseUrl },
  })
  assert.equal(crossSite.status, 403)

  // Save address + write switch + timeout.
  const saved = await call('POST', '/gpustack-ui/config', {
    header: true,
    body: { baseUrl: `${mock.baseUrl}/docs`, allowWrites: false, timeoutMs: 5000 },
  })
  assert.equal(saved.status, 200)
  assert.equal(saved.body.baseUrl, mock.baseUrl, 'docs suffix must be stripped')
  assert.equal(saved.body.config.allowWrites, false)
  assert.equal(saved.body.config.timeoutMs, 5000)
  assert.deepEqual(saved.body.saved.sort(), ['allowWrites', 'baseUrl', 'timeoutMs'])

  // The saved values drive tool resolution immediately (no restart).
  const settings = await runtime.resolveSettings({ tolerateSecretErrors: true })
  assert.equal(settings.config.allowWrites, false)
  assert.equal(settings.config.timeoutMs, 5000)

  // Per-category permissions save independently and reject unknown keys.
  const permissionsSaved = await call('POST', '/gpustack-ui/config', {
    header: true,
    body: { permissions: { delete: false } },
  })
  assert.equal(permissionsSaved.status, 200)
  assert.equal(permissionsSaved.body.config.permissions.delete, false)
  assert.equal(permissionsSaved.body.config.permissions.deploy, true)
  const unknownPermission = await call('POST', '/gpustack-ui/config', {
    header: true,
    body: { permissions: { nope: true } },
  })
  assert.equal(unknownPermission.status, 400)

  // The simple AI-scope setting saves with revision-safe validation.
  const scopeSaved = await call('POST', '/gpustack-ui/config', {
    header: true,
    body: { scopeMode: 'readonly' },
  })
  assert.equal(scopeSaved.status, 200)
  assert.equal(scopeSaved.body.config.scopeMode, 'readonly')
  const badScope = await call('POST', '/gpustack-ui/config', { header: true, body: { scopeMode: 'yolo' } })
  assert.equal(badScope.status, 400)

  // A too-short key is rejected; a real one is stored and never echoed.
  const short = await call('PUT', '/gpustack-ui/api-key', { header: true, body: { value: 'x' } })
  assert.equal(short.status, 400)
  const stored = await call('PUT', '/gpustack-ui/api-key', { header: true, body: { value: MOCK_API_KEY } })
  assert.equal(stored.status, 200)
  assert.equal(stored.body.credentials.apiKey, 'available')
  assert.equal(JSON.stringify(stored.body).includes(MOCK_API_KEY), false)

  // With a key present, the read-only master switch is what the page reports.
  const afterKey = await call('GET', '/gpustack-ui/state')
  assert.match(afterKey.body.hint ?? '', /只读/)

  // Connection test reaches the mock cluster.
  const tested = await call('POST', '/gpustack-ui/test', { header: true })
  assert.equal(tested.status, 200)
  assert.equal(tested.body.ok, true, JSON.stringify(tested.body))
  assert.equal(tested.body.version, 'v2.3.0')
  assert.equal(tested.body.management.status, 'ok')
  assert.equal(tested.body.inference.modelCount, 1)

  // --- benchmark panel ------------------------------------------------------
  // Re-open write operations (the earlier steps closed the master switch).
  const reopened = await call('POST', '/gpustack-ui/config', {
    header: true,
    body: { allowWrites: true, permissions: { delete: true } },
  })
  assert.equal(reopened.status, 200)

  const panel = await call('GET', '/gpustack-ui/benchmarks')
  assert.equal(panel.status, 200)
  assert.equal(panel.body.ok, true)
  assert.equal(panel.body.benchmarks.length, 1)
  assert.equal(panel.body.benchmarks[0].id, 7)
  assert.equal(panel.body.permissions.benchmark, true)
  assert.equal(panel.body.permissions.delete, true)

  // The page is read-only: starting a run is the model's job.
  const pageCreate = await call('POST', '/gpustack-ui/benchmarks', {
    header: true,
    body: { name: 'from-page', modelId: 12 },
  })
  assert.equal(pageCreate.status, 405)

  const stopped = await call('POST', '/gpustack-ui/benchmarks/7/stop', { header: true })
  assert.equal(stopped.status, 200)
  assert.equal(stopped.body.benchmark.state, 'stopped')

  const removed = await call('DELETE', '/gpustack-ui/benchmarks/7', { header: true })
  assert.equal(removed.status, 200)
  assert.equal(removed.body.deleted, true)

  const noHeaderStop = await call('POST', '/gpustack-ui/benchmarks/7/stop')
  assert.equal(noHeaderStop.status, 403)

  // Clearing the key leaves the address in place.
  const cleared = await call('DELETE', '/gpustack-ui/api-key', { header: true })
  assert.equal(cleared.status, 200)
  assert.equal(cleared.body.credentials.apiKey, 'missing')
  assert.equal(cleared.body.baseUrl, mock.baseUrl)

  // An explicit empty address clears it.
  const unset = await call('POST', '/gpustack-ui/config', { header: true, body: { baseUrl: null } })
  assert.equal(unset.status, 200)
  assert.equal(unset.body.baseUrl, null)

  console.log('ui-api tests passed')
} finally {
  await new Promise((resolve) => server.close(resolve))
  await mock.close()
}
