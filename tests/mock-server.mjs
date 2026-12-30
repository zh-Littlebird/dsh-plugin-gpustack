/** Minimal GPUStack v2 mock used by the integration tests. */

import { createServer } from 'node:http'

export const MOCK_API_KEY = 'gpustack_test_key_abcdef1234567890'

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

function sendBinary(res, status, buffer, contentType) {
  res.writeHead(status, { 'content-type': contentType, 'content-length': buffer.length })
  res.end(buffer)
}

const MODEL = {
  id: 12,
  name: 'qwen3-demo',
  source: 'huggingface',
  huggingface_repo_id: 'Qwen/Qwen3-27B',
  backend: 'vllm',
  backend_version: '0.10.2',
  backend_parameters: ['--max-model-len', '32768'],
  env: { VLLM_USE_V1: '1' },
  image_name: null,
  replicas: 1,
  ready_replicas: 1,
  cluster_id: 1,
  state: 'running',
  state_message: null,
  access_policy: 'authed',
  created_at: '2026-11-01T10:00:00Z',
  updated_at: '2026-11-01T10:05:00Z',
}

const INSTANCE = {
  id: 34,
  name: 'qwen3-demo-abc12',
  model_id: 12,
  model_name: 'qwen3-demo',
  worker_id: 2,
  worker_name: 'worker-a',
  port: 41000,
  state: 'running',
  state_message: null,
  restart_count: 0,
  gpu_indexes: [0],
  cluster_id: 1,
}

const CLUSTER = {
  id: 1,
  name: 'default',
  provider: 'Docker',
  state: 'ready',
  is_default: true,
  workers: 2,
  ready_workers: 2,
  gpus: 2,
  models: 1,
  gateway_endpoint: 'http://192.0.2.10:31901',
}

const WORKERS = [
  {
    id: 2,
    name: 'worker-a',
    state: 'ready',
    ip: '192.0.2.150',
    port: 10150,
    cluster_id: 1,
    heartbeat_time: '2026-11-06T02:40:00Z',
    unreachable: false,
    maintenance: { enabled: false },
    labels: { 'gpu-vendor': 'nvidia' },
    status: { gpu_devices: [{ id: 'gpu-1' }, { id: 'gpu-2' }] },
  },
  {
    id: 3,
    name: 'worker-b',
    state: 'ready',
    ip: '192.0.2.151',
    port: 10150,
    cluster_id: 1,
    heartbeat_time: '2026-11-06T02:41:00Z',
    unreachable: false,
    maintenance: { enabled: true, message: 'upgrade' },
    labels: {},
    status: { gpu_devices: [] },
  },
]

const GPUS = [
  {
    id: 'gpu-1',
    uuid: 'GPU-0001',
    worker_id: 2,
    worker_name: 'worker-a',
    cluster_id: 1,
    vendor: 'NVIDIA',
    type: 'cuda',
    arch_family: 'NVIDIA-A100-80GB',
    index: 0,
    name: 'A100-80GB',
    memory: { total: 68719476736, used: 8589934592, utilization_rate: 12.5, is_unified_memory: false },
    driver_version: '24.1.0',
    temperature: 45,
    power_used: 120,
  },
  {
    id: 'gpu-2',
    uuid: 'GPU-0002',
    worker_id: 2,
    worker_name: 'worker-a',
    cluster_id: 1,
    vendor: 'NVIDIA',
    type: 'cuda',
    arch_family: 'NVIDIA-A100-80GB',
    index: 1,
    name: 'A100-80GB',
    memory: { total: 68719476736, used: 0, utilization_rate: 0 },
    driver_version: '24.1.0',
    temperature: 44,
    power_used: 118,
  },
]

const BENCHMARK = {
  id: 7,
  name: 'bench-demo',
  description: 'demo run',
  profile: 'Custom',
  dataset_name: 'Random',
  dataset_input_tokens: 1024,
  dataset_output_tokens: 256,
  dataset_seed: 42,
  cluster_id: 1,
  target_mode: 'model_instance',
  model_id: 12,
  model_name: 'qwen3-demo',
  model_instance_name: 'qwen3-demo-abc12',
  request_rate: 10,
  total_requests: null,
  max_seconds: 600,
  load_type: 'concurrency',
  stages: [{ max_requests: 8, max_seconds: 600, rate: 1 }],
  state: 'running',
  state_message: null,
  progress: 0.5,
  pid: 1234,
  requests_per_second_mean: 4.2,
  time_to_first_token_mean: 120,
  time_per_output_token_mean: 18.5,
  request_latency_mean: 900,
  request_total: 8,
  request_successful: 8,
  request_errored: 0,
  worker_id: 2,
  created_at: '2026-11-06T01:00:00Z',
  updated_at: '2026-11-06T01:05:00Z',
}

const BENCHMARK_RESULT = {
  input_tokens: 1024,
  rate: 1,
  sequence: 1,
  strategy_type: 'concurrency',
  requests_per_second_mean: 4.2,
  time_to_first_token_mean: 120,
  time_per_output_token_mean: 18.5,
  request_latency_mean: 900,
  request_errored: 0,
}

function pagination(total, page = 1, perPage = 100) {
  return { page, perPage, total, totalPage: Math.max(1, Math.ceil(total / perPage)) }
}

/** Start a loopback server; call `close()` in a test teardown. */
export async function startMock() {
  const requests = []
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    let raw = ''
    for await (const chunk of req) raw += chunk
    let body = null
    if (raw.trim().length > 0) {
      try {
        body = JSON.parse(raw)
      } catch {
        body = raw
      }
    }
    const path = url.pathname
    requests.push({ method: req.method, path, query: Object.fromEntries(url.searchParams), body, headers: req.headers })

    if (path === '/healthz' || path === '/readyz') {
      send(res, 200, 'ok')
      return
    }
    if (path === '/version') {
      send(res, 200, { version: 'v2.3.0', git_commit: 'mock' })
      return
    }
    if (path === '/auth/config') {
      send(res, 200, { external_auth: null, is_oidc: false, is_saml: false })
      return
    }

    const authorized = req.headers['x-api-key'] === MOCK_API_KEY
    if ((path.startsWith('/v2/') || path.startsWith('/v1') || path === '/v2') && !authorized) {
      send(res, 401, { code: 401, reason: 'Unauthorized', message: 'Invalid authentication credentials' })
      return
    }

    if (path === '/v2/users/me') {
      send(res, 200, { id: 1, username: 'admin', is_admin: true, is_active: true, source: 'local' })
      return
    }
    if (path === '/v2/clusters') {
      send(res, 200, { items: [CLUSTER], pagination: pagination(1) })
      return
    }
    if (path === '/v2/workers') {
      send(res, 200, { items: WORKERS, pagination: pagination(WORKERS.length) })
      return
    }
    if (path === '/v2/gpu-devices') {
      send(res, 200, { items: GPUS, pagination: pagination(GPUS.length) })
      return
    }
    if (path === '/v2/models' && req.method === 'GET') {
      const state = url.searchParams.get('state')
      if (state !== null && !['ready', 'not_ready', 'stopped'].includes(state)) {
        send(res, 422, {
          code: 422,
          reason: 'Unprocessable Entity',
          message: `state: Input should be 'ready', 'not_ready' or 'stopped'`,
          details: null,
        })
        return
      }
      send(res, 200, { items: [MODEL], pagination: pagination(1) })
      return
    }
    if (path === '/v2/models' && req.method === 'POST') {
      if (typeof body?.name !== 'string' || typeof body?.source !== 'string') {
        send(res, 422, {
          code: 422,
          reason: 'Unprocessable Entity',
          message: 'name and source are required',
          details: { name: 'required', source: 'required' },
        })
        return
      }
      send(res, 200, {
        ...MODEL,
        id: 13,
        name: body.name,
        source: body.source,
        huggingface_repo_id: body.huggingface_repo_id ?? null,
        backend: body.backend ?? 'vllm',
        state: 'pending',
        ready_replicas: 0,
        replicas: body.replicas ?? 1,
        cluster_id: body.cluster_id ?? 1,
        backend_parameters: body.backend_parameters ?? [],
      })
      return
    }
    if (path === '/v2/models/12' && req.method === 'GET') {
      send(res, 200, MODEL)
      return
    }
    if (path === '/v2/models/12' && req.method === 'PUT') {
      send(res, 200, { ...MODEL, ...body, id: 12 })
      return
    }
    if (path === '/v2/models/12' && req.method === 'DELETE') {
      // Real GPUStack v2.3.1 returns a literal JSON null for a completed delete.
      send(res, 200, null)
      return
    }
    if (path === '/v2/benchmark-profiles/default-config') {
      send(res, 200, {
        profile: 'Custom',
        dataset_name: 'Random',
        dataset_input_tokens: 1024,
        dataset_output_tokens: 256,
        load_type: 'concurrency',
      })
      return
    }
    if (path === '/v2/benchmarks' && req.method === 'GET') {
      const state = url.searchParams.get('state')
      const items = state === null || state === BENCHMARK.state ? [BENCHMARK] : []
      send(res, 200, { items, pagination: pagination(items.length) })
      return
    }
    if (path === '/v2/benchmarks' && req.method === 'POST') {
      if (typeof body?.name !== 'string' || body.name.length === 0) {
        send(res, 422, { code: 422, reason: 'Unprocessable Entity', message: 'name is required' })
        return
      }
      send(res, 200, {
        ...BENCHMARK,
        id: 8,
        name: body.name,
        target_mode: body.target_mode ?? 'model_instance',
        model_id: body.model_id ?? 12,
        load_type: body.load_type ?? 'concurrency',
        request_rate: body.request_rate ?? 10,
        dataset_input_tokens: body.dataset_input_tokens ?? 1024,
        dataset_output_tokens: body.dataset_output_tokens ?? 256,
        stages: body.stages ?? BENCHMARK.stages,
        state: 'pending',
        progress: 0,
        requests_per_second_mean: null,
        time_to_first_token_mean: null,
        time_per_output_token_mean: null,
        request_latency_mean: null,
        request_total: null,
        request_successful: null,
      })
      return
    }
    if (path === '/v2/benchmarks/7' && req.method === 'GET') {
      send(res, 200, BENCHMARK)
      return
    }
    if (path === '/v2/benchmarks/7/results' && req.method === 'GET') {
      send(res, 200, { items: [BENCHMARK_RESULT], pagination: pagination(1) })
      return
    }
    if (path === '/v2/benchmarks/7/logs' && req.method === 'GET') {
      sendText(res, 200, 'benchmark starting\nsending 8 requests\nbenchmark finished\n')
      return
    }
    if (path === '/v2/benchmarks/7/state' && req.method === 'PATCH') {
      send(res, 200, { ...BENCHMARK, state: body?.state ?? 'stopped', progress: 1 })
      return
    }
    if (path === '/v2/benchmarks/99' || path === '/v2/benchmarks/99/results' || path === '/v2/benchmarks/99/logs') {
      send(res, 404, { code: 404, reason: 'Not Found', message: 'benchmark not found' })
      return
    }
    if (path === '/v2/benchmarks/7' && req.method === 'DELETE') {
      send(res, 200, {})
      return
    }
    if (path === '/v2/models/12/instances') {
      send(res, 200, { items: [INSTANCE], pagination: pagination(1) })
      return
    }
    if (path === '/v2/models/12/restart') {
      send(res, 200, { spec_digest: 'digest-1', restarted: true, deleted_instances: [34], message: 'restart triggered' })
      return
    }
    if (path === '/v2/models/12/rollback' || path === '/v2/models/12/rollback-preview') {
      send(res, 200, { id: 12, state: 'pending', spec: { replicas: 1 }, target_revision: body?.target_revision ?? null })
      return
    }
    if (path === '/v2/models/99') {
      send(res, 404, { code: 404, reason: 'Not Found', message: 'model not found' })
      return
    }
    if (path === '/v2/model-instances/34') {
      send(res, 200, INSTANCE)
      return
    }
    if (path === '/v2/model-instances/34/logs') {
      sendText(res, 200, 'INFO starting vllm 0.10.2\nINFO listening on 41000\nINFO health check ok\n')
      return
    }
    if (path === '/v2/usage/summary') {
      send(res, 200, {
        input_tokens: 100,
        output_tokens: 50,
        total_tokens: 150,
        token_active_users: 2,
        gpu_hours: 0,
      })
      return
    }
    if (path === '/v2/usage/meta') {
      send(res, 200, {
        metrics: [
          { key: 'input_tokens', label: 'Input Tokens' },
          { key: 'total_tokens', label: 'Total Tokens' },
        ],
        granularities: [
          { key: 'day', label: 'Day' },
          { key: 'hour', label: 'Hour' },
        ],
        group_bys: [
          { key: 'route', label: 'Route' },
          { key: 'date', label: 'Date' },
          { key: 'user', label: 'User' },
        ],
        filters: { users: [], api_keys: [], routes: [], organizations: [] },
      })
      return
    }
    if (path === '/v2/usage/breakdown') {
      send(res, 200, {
        summary: {
          input_tokens: 100,
          output_tokens: 50,
          input_cached_tokens: 10,
          total_tokens: 150,
          api_requests: 3,
          models_called: 1,
        },
        group_by: body?.group_by ?? ['route'],
        granularity: body?.granularity ?? 'day',
        items: [
          {
            route: { identity: { value: { route_name: 'qwen3-demo' } }, label: 'qwen3-demo', deleted: false },
            input_tokens: 100,
            output_tokens: 50,
            input_cached_tokens: 10,
            total_tokens: 150,
            api_requests: 3,
            models_called: 1,
            last_active: '2026-11-06',
          },
        ],
        pagination: pagination(1, body?.page ?? 1, body?.perPage ?? 20),
      })
      return
    }
    if (path === '/v2/api-keys' && req.method === 'GET') {
      send(res, 200, {
        items: [
          { id: 5, name: 'ci', scope: ['management'], masked_value: 'gpustack_****abcd', value: undefined },
        ],
        pagination: pagination(1),
      })
      return
    }
    if (path === '/v1/models') {
      send(res, 200, { object: 'list', data: [{ id: 'qwen3-demo', object: 'model', owned_by: 'gpustack' }] })
      return
    }
    if (path === '/v1/chat/completions' && req.method === 'POST') {
      send(res, 200, {
        id: 'chatcmpl-mock',
        object: 'chat.completion',
        model: body?.model ?? 'unknown',
        choices: [{ index: 0, message: { role: 'assistant', content: 'pong' }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 5, completion_tokens: 1, total_tokens: 6 },
      })
      return
    }

    // --- capability-domain fixtures ------------------------------------------
    if (path === '/v2/model-routes' && req.method === 'GET') {
      send(res, 200, {
        items: [
          {
            id: 1,
            name: 'qwen3-route',
            description: 'demo route',
            access_policy: 'authed',
            targets: [{ model_id: 12, weight: 100 }],
          },
        ],
        pagination: pagination(1),
      })
      return
    }
    if (path === '/v2/model-routes' && req.method === 'POST') {
      if (typeof body?.name !== 'string' || body.name.length === 0) {
        send(res, 422, { code: 422, reason: 'Unprocessable Entity', message: 'name is required' })
        return
      }
      send(res, 200, { id: 2, name: body.name, targets: [], access_policy: 'authed' })
      return
    }
    if (path === '/v2/model-routes/1' && req.method === 'GET') {
      send(res, 200, { id: 1, name: 'qwen3-route', targets: [{ id: 5, model_id: 12 }] })
      return
    }
    if (path === '/v2/model-routes/1' && req.method === 'DELETE') {
      send(res, 200, {})
      return
    }
    if (path === '/v2/model-route-targets' && req.method === 'GET') {
      const rows = [
        { id: 5, route_id: 1, model_id: 12, weight: 100, state: 'active' },
        { id: 6, route_id: 2, model_id: 13, weight: 100, state: 'active' },
      ]
      const routeId = url.searchParams.get('route_id')
      const items = routeId === null ? rows : rows.filter((row) => String(row.route_id) === routeId)
      send(res, 200, { items, pagination: pagination(items.length) })
      return
    }
    if (path === '/v2/model-routes/1/add-targets' && req.method === 'POST') {
      // Mirrors the real v2.3.1 replacement semantics; body is a bare array.
      send(res, 200, { items: Array.isArray(body) ? body : [] })
      return
    }
    if (path === '/v2/inference-backends/list') {
      send(res, 200, {
        items: [
          {
            name: 'vllm',
            version_configs: { '0.10.2': { image: 'gpustack/vllm:0.10.2' }, '0.9.0': {} },
          },
        ],
        pagination: pagination(1),
      })
      return
    }
    if (path === '/v2/models/12/revisions') {
      send(res, 200, {
        items: [
          { id: 1, revision: 2, created_at: '2026-11-06T02:00:00Z', replicas: 1 },
          { id: 2, revision: 1, created_at: '2026-11-01T10:00:00Z', replicas: 1 },
        ],
        pagination: pagination(2),
      })
      return
    }
    if (path === '/v2/cache-services/3/logs') {
      sendText(res, 200, 'cache service starting\nready on 6379\n')
      return
    }
    if (path === '/v2/cache-service-instances/52' && req.method === 'GET') {
      send(res, 200, {
        id: 52,
        name: 'cache-demo-master-abc12',
        cache_service_id: 3,
        component: 'master',
        state: 'running',
        worker_id: 12,
        cluster_id: 1,
      })
      return
    }
    if (path === '/v2/cache-services/3/instances/52/logs') {
      sendText(res, 200, 'cache instance starting\nlistening on 6379\n')
      return
    }
    if (path === '/v2/cache-services/3/instances/52' && req.method === 'DELETE') {
      send(res, 200, { id: 52, deleted: true })
      return
    }
    if (path === '/v2/cloud-credentials/1/provider-proxy/v1/models') {
      send(res, 200, { object: 'list', data: [] })
      return
    }
    if (path === '/v2/model-instances/34/logs/download') {
      sendBinary(res, 200, Buffer.from('PK\u0003\u0004fakezipbytes'), 'application/zip')
      return
    }
    if (path === '/v2/usage/resource/breakdown' && req.method === 'POST') {
      send(res, 200, {
        summary: { total_tokens: 10, api_requests: 1 },
        items: [{ resource: 'gpu', count: 2, total_tokens: 10 }],
        pagination: pagination(1),
      })
      return
    }
    if (path === '/v2/clusters/1/dashboard') {
      res.writeHead(302, { location: 'http://grafana.example/d/cluster?var-cluster=1' })
      res.end()
      return
    }
    if (path === '/v2/models/12/dashboard') {
      res.writeHead(302, { location: 'http://grafana.example/d/model?var-model=qwen3-demo' })
      res.end()
      return
    }
    if (path === '/v2/benchmarks/7/dashboard') {
      send(res, 200, { benchmark_id: 7, series: [{ t: 0, rps: 4.2 }] })
      return
    }
    if (path === '/v2/model-files' && req.method === 'GET') {
      send(res, 200, {
        items: [{ id: 9, name: 'qwen3-demo.gguf', path: '/data/models/qwen3-demo.gguf', state: 'ready' }],
        pagination: pagination(1),
      })
      return
    }
    if (path === '/v2/benchmarks/7' && req.method === 'PUT') {
      send(res, 200, { ...BENCHMARK, ...body, id: 7 })
      return
    }
    if (path === '/v1/embeddings' && req.method === 'POST') {
      send(res, 200, { object: 'list', data: [{ index: 0, embedding: [0.1, 0.2, 0.3] }], usage: { total_tokens: 3 } })
      return
    }
    if (path === '/v1/audio/transcriptions' && req.method === 'POST') {
      const contentType = String(req.headers['content-type'] ?? '')
      if (!contentType.startsWith('multipart/form-data')) {
        send(res, 422, { code: 422, reason: 'Unprocessable Entity', message: 'multipart required' })
        return
      }
      send(res, 200, { text: 'hello from multipart', language: 'en' })
      return
    }
    if (path === '/v1/audio/speech' && req.method === 'POST') {
      sendBinary(res, 200, Buffer.from('ID3fakeaudiobytes'), 'audio/mpeg')
      return
    }

    send(res, 404, { code: 404, reason: 'Not Found', message: `not found: ${path}` })
  })

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  const port = typeof address === 'object' && address !== null ? address.port : 0
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    requests,
    async close() {
      await new Promise((resolve) => server.close(resolve))
    },
  }
}
