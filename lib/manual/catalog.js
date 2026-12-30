/**
 * GPUStack operation manual catalog.
 *
 * Built from the pinned official OpenAPI v2.3.1 snapshot plus the official
 * v2.3.1 model-management skill and curated, provenance-tagged local guidance.
 * One card covers ONE official operation; typed-tool workflows that don't map
 * to a single endpoint are added as `kind: "workflow"` cards below.
 */

import { readFileSync } from 'node:fs'
import { DOMAIN_SPECS } from '../tools/domains.js'
import { deriveImpact, apiFamily, OFFICIAL_SKILL_COMMIT } from './impact.js'

const readJson = (relative) => JSON.parse(readFileSync(new URL(relative, import.meta.url), 'utf8'))
const OPENAPI = readJson('../../manual/source/openapi-v2.3.1.json')
const overrides = readJson('../../manual/overrides.json')

export const TARGET_VERSION = 'GPUStack v2.3.1'
export const OPENAPI_SHA256 = 'cbd38fa5e322af3cb2d724738f7e0119ef3b44be3f1207822fb946301b3820de'
export const SKILL_COMMIT = OFFICIAL_SKILL_COMMIT

const SKILL_URL = `https://github.com/gpustack/gpustack/blob/${OFFICIAL_SKILL_COMMIT}/skills/gpustack-model-management/SKILL.md`
const API_REF_URL = `https://github.com/gpustack/gpustack/blob/${OFFICIAL_SKILL_COMMIT}/skills/gpustack-model-management/references/api.md`
const GOTCHAS_URL = `https://github.com/gpustack/gpustack/blob/${OFFICIAL_SKILL_COMMIT}/skills/gpustack-model-management/references/gotchas.md`

export const SOURCES = [
  {
    id: 'gpustack-openapi-v2.3.1',
    title: 'GPUStack v2.3.1 OpenAPI（服务器 /openapi.json 的本地快照）',
    url: 'https://docs.gpustack.ai/2.3/',
    note: `203 paths / 271 operations / 451 schemas；canonical sha256=${OPENAPI_SHA256}。只有 summary/description/field schema，官方字段说明覆盖有限。`,
    license: 'Apache-2.0 (GPUStack project)',
  },
  {
    id: 'gpustack-skill-v2.3.1',
    title: 'GPUStack 官方 Agent skill · model management（v2.3.1 版本）',
    url: SKILL_URL,
    note: `commit ${OFFICIAL_SKILL_COMMIT}，为 v2.3.1 编写；包含官方流程、参数语义与 gotchas。main 后续版本已漂到 2.4，未混用。`,
    license: 'Apache-2.0；随包见 manual/official/LICENSE-APACHE-2.0.txt',
  },
  {
    id: 'gpustack-docs-2.3',
    title: 'GPUStack v2.3 官方文档',
    url: 'https://docs.gpustack.ai/2.3/',
    note: '部署、PD、路由、运维与性能指南；API 级影响说明以 OpenAPI/skill 与实现校验为主。',
  },
]

const DEDICATED_MAP = new Map([
  ['GET /v2/models', { tool: 'gpustack_models', args: { action: 'list' }, title: '列出模型' }],
  ['GET /v2/models/{id}', { tool: 'gpustack_models', args: { action: 'get', modelId: '<id>' }, title: '查看模型详情' }],
  ['POST /v2/models', { tool: 'gpustack_deploy_model', args: {}, title: '部署模型', essentialParams: ['name', 'source', 'cluster_id', 'backend', 'backend_version', 'backend_parameters', 'image_name', 'run_command', 'replicas', 'roles', 'disaggregation', 'enable_model_route', 'gpu_selector', 'gpu_type_selector', 'worker_selector', 'env'] }],
  ['PUT /v2/models/{id}', { tool: 'gpustack_update_model', args: { modelId: '<id>' }, title: '修改模型规格', essentialParams: ['name', 'source', 'cluster_id', 'backend', 'backend_parameters', 'env', 'image_name', 'run_command', 'replicas', 'roles', 'scaling_schedule', 'gpu_selector', 'gpu_type_selector', 'worker_selector'] }],
  ['DELETE /v2/models/{id}', { tool: 'gpustack_model_action', args: { action: 'delete', modelId: '<id>', confirm: true }, title: '删除模型', confirm: true }],
  ['POST /v2/models/{id}/restart', { tool: 'gpustack_model_action', args: { action: 'restart', modelId: '<id>' }, title: '重启模型（整组重建）', essentialParams: [] }],
  ['POST /v2/models/{id}/rollback', { tool: 'gpustack_model_action', args: { action: 'rollback', modelId: '<id>' }, title: '回滚模型到历史 revision', essentialParams: ['target_revision'] }],
  ['POST /v2/models/{id}/rollback-preview', { tool: 'gpustack_model_action', args: { action: 'preview-rollback', modelId: '<id>' }, title: '预览模型回滚', essentialParams: ['target_revision'] }],
  ['GET /v2/models/{id}/revisions', { tool: 'gpustack_models', args: { action: 'revisions', modelId: '<id>' }, title: '查看模型历史 revisions' }],
  ['GET /v2/models/{id}/revisions/{revision}', { tool: 'gpustack_models', args: { action: 'revision', modelId: '<id>', revision: '<revision>' }, title: '查看指定 revision' }],
  ['DELETE /v2/models/{id}/revisions/{revision}', { tool: 'gpustack_models', args: { action: 'delete-revision', modelId: '<id>', revision: '<revision>', confirm: true }, title: '删除模型 revision', confirm: true }],
  ['GET /v2/models/{id}/cache-metrics', { tool: 'gpustack_models', args: { action: 'cache-metrics', modelId: '<id>' }, title: '查看模型缓存指标' }],
  ['GET /v2/models/{id}/dashboard', { tool: 'gpustack_models', args: { action: 'dashboard', modelId: '<id>' }, title: '打开模型看板（Grafana 跳转）' }],
  ['POST /v2/models/export', { tool: 'gpustack_models', args: { action: 'export' }, title: '导出模型配置' }],
  ['POST /v2/models/import', { tool: 'gpustack_models', args: { action: 'import' }, title: '导入模型配置' }],
  ['POST /v2/models/spanning-roles', { tool: 'gpustack_models', args: { action: 'spanning-roles' }, title: '预览跨角色模型配置' }],
  ['GET /v2/models/{id}/instances', { tool: 'gpustack_instances', args: { action: 'list', query: { model_id: '<id>' } }, title: '列出模型的实例' }],
  ['GET /v2/model-instances', { tool: 'gpustack_instances', args: { action: 'list' }, title: '列出模型实例' }],
  ['GET /v2/model-instances/{id}', { tool: 'gpustack_instances', args: { action: 'get', id: '<id>' }, title: '查看模型实例详情' }],
  ['GET /v2/model-instances/{id}/logs', { tool: 'gpustack_logs', args: { instanceId: '<id>' }, title: '读取模型实例日志' }],
  ['GET /v2/model-instances/{id}/logs/download', { tool: 'gpustack_instances', args: { action: 'download-logs', id: '<id>' }, title: '下载模型实例日志附件' }],
  ['GET /v2/benchmarks', { tool: 'gpustack_benchmark', args: { action: 'list' }, title: '列出 benchmark' }],
  ['GET /v2/benchmarks/{id}', { tool: 'gpustack_benchmark', args: { action: 'get', benchmarkId: '<id>' }, title: '查看 benchmark' }],
  ['GET /v2/benchmarks/{id}/results', { tool: 'gpustack_benchmark', args: { action: 'results', benchmarkId: '<id>' }, title: '读取 benchmark 逐点结果' }],
  ['GET /v2/benchmarks/{id}/logs', { tool: 'gpustack_benchmark', args: { action: 'logs', benchmarkId: '<id>' }, title: '读取 benchmark 日志' }],
  ['POST /v2/benchmarks', { tool: 'gpustack_benchmark', args: { action: 'create', confirm: true }, title: '创建并启动 benchmark', confirm: true, essentialParams: ['name', 'model_id', 'target_mode', 'route_name', 'dataset_name', 'dataset_input_tokens', 'dataset_output_tokens', 'dataset_seed', 'load_type', 'request_rate', 'total_requests', 'max_seconds', 'stages', 'profile', 'warmup', 'cooldown'] }],
  ['PATCH /v2/benchmarks/{id}/state', { tool: 'gpustack_benchmark', args: { action: 'stop', benchmarkId: '<id>' }, title: '停止 benchmark', essentialParams: ['state', 'run_id'] }],
  ['DELETE /v2/benchmarks/{id}', { tool: 'gpustack_benchmark', args: { action: 'delete', benchmarkId: '<id>', confirm: true }, title: '删除 benchmark', confirm: true }],
  ['GET /v2/benchmark-profiles/default-config', { tool: 'gpustack_benchmark', args: { action: 'profiles' }, title: '查看 benchmark 默认 profile 配置' }],
  ['GET /v2/models/{id}/cache-metrics/', { tool: 'gpustack_models', args: { action: 'cache-metrics', modelId: '<id>' }, title: '查看模型缓存指标' }],
  ['GET /v2/usage/summary', { tool: 'gpustack_usage', args: { action: 'summary' }, title: '查看用量汇总' }],
  ['GET /v2/usage/meta', { tool: 'gpustack_usage', args: { action: 'meta' }, title: '查看用量维度字典' }],
  ['POST /v2/usage/breakdown', { tool: 'gpustack_usage', args: { action: 'breakdown' }, title: '查询用量明细' }],
  ['POST /v2/usage/breakdown/export', { tool: 'gpustack_usage', args: { action: 'export' }, title: '导出用量明细' }],
  ['POST /v2/usage/breakdown/export/estimate', { tool: 'gpustack_usage', args: { action: 'export-estimate' }, title: '估算用量导出规模' }],
])

const PATH_KEYWORDS = [
  ['/model-route-targets', '路由目标 权重 回退 target route target'],
  ['/model-routes', '模型路由 路由 对外名称 访问 access route'],
  ['/model-instances', '模型实例 实例 logs 日志 副本 instance'],
  ['/model-instance', '模型实例'],
  ['/model-files', '模型文件 权重文件 model file'],
  ['/model-sets', '模型目录 模型集 catalog model set spec'],
  ['/model-evaluations', '部署评估 兼容性 资源估算 evaluation placement'],
  ['/benchmarks', '压测 基准 benchmark 性能负载'],
  ['/benchmark-profiles', '压测 预设 profile'],
  ['/benchmark-proxy', '压测代理 proxy model instance'],
  ['/model-providers', '模型供应商 provider 外部模型'],
  ['/models', '模型 model 部署 参数'],
  ['/model', '模型'],
  ['/workers', 'worker 节点 工人 节点 worker'],
  ['/clusters', '集群 cluster 拓扑 worker-pool'],
  ['/gpu-devices', 'GPU 显卡 设备 显存'],
  ['/gpu-instance', 'GPU 实例 云主机 gpu-instance'],
  ['/cache-services', 'KV 缓存 cache 服务 Mooncake'],
  ['/cache-service-instances', 'KV 缓存实例'],
  ['/cache-providers', '缓存供应商'],
  ['/inference-backends', '推理后端 backend 版本'],
  ['/api-keys', 'API Key 密钥 key scope'],
  ['/users', '用户 user 角色 权限'],
  ['/user-directory', '用户目录'],
  ['/usage', '用量 统计 billing usage'],
  ['/system', '系统诊断 health logs'],
  ['/request-traces', '请求追踪 trace'],
  ['/monitoring', '监控 指标 metrics'],
  ['/ota-sources', 'OTA 源 更新'],
  ['/source-probe', '源探测'],
  ['/auth', '认证 登录 auth'],
  ['/v1', '推理 OpenAI chat completions embeddings rerank'],
]

const DOMAIN_NAMES = {
  models: '模型',
  instances: '模型实例',
  routes: '路由与目标',
  benchmarks: '压测',
  workers: '集群节点与 GPU',
  backends: '后端与供应商',
  cache: 'KV 缓存',
  keys: 'API Key 与用户',
  usage: '用量与系统',
  inference: '推理接口',
  other: '其他接口',
}

function categoryFor(path) {
  if (path.startsWith('/v1') || path.startsWith('/v2/benchmark-proxy')) return 'inference'
  if (path.startsWith('/v2/benchmarks') || path.startsWith('/v2/benchmark-profiles')) return 'benchmarks'
  if (path.startsWith('/v2/model-routes') || path.startsWith('/v2/model-route-targets')) return 'routes'
  if (path.startsWith('/v2/model-instances') || path === '/v2/model-instances') return 'instances'
  if (path.startsWith('/v2/models') || path.startsWith('/v2/model-files') || path.startsWith('/v2/model-sets') || path.startsWith('/v2/model-evaluations')) return 'models'
  if (path.startsWith('/v2/workers') || path.startsWith('/v2/clusters') || path.startsWith('/v2/gpu-devices') || path.startsWith('/v2/gpu-instance')) return 'workers'
  if (path.startsWith('/v2/cache-')) return 'cache'
  if (path.startsWith('/v2/inference-backends') || path.startsWith('/v2/model-providers')) return 'backends'
  if (path.startsWith('/v2/api-keys') || path.startsWith('/v2/users') || path.startsWith('/v2/user-directory')) return 'keys'
  if (path.startsWith('/v2/usage') || path.startsWith('/v2/system') || path.startsWith('/v2/ota-sources') || path.startsWith('/v2/source-probe') || path.startsWith('/v2/config')) return 'usage'
  return 'other'
}

function keywordsFor(path) {
  const list = []
  for (const [needle, words] of PATH_KEYWORDS) if (path.includes(needle)) list.push(...words.split(' '))
  return [...new Set(list)]
}

function normalizePath(path) {
  return String(path)
    .replace(/\$\{[^}]+\}/g, '{}')
    .replace(/\{[^}]+\}/g, '{}')
}

function buildDomainMap() {
  const map = new Map()
  for (const spec of Object.values(DOMAIN_SPECS)) {
    for (const [actionName, action] of Object.entries(spec.actions)) {
      const method = String(action.method).toUpperCase()
      map.set(`${method} ${normalizePath(action.path)}`, {
        tool: spec.name,
        action: actionName,
        summary: action.summary ?? '',
        confirm: action.confirm === true || method === 'DELETE',
        spec,
        actionDef: action,
      })
    }
  }
  return map
}

const domainMap = buildDomainMap()

const RESPONSE_TYPES = { 200: '成功', 201: '已创建', 202: '已接受/异步进行中', 204: '成功无正文', 400: '参数/业务错误', 401: '未认证', 403: '无权限', 404: '不存在', 409: '冲突/进行中', 422: '校验失败', 500: '服务端错误', 503: '无可用实例/依赖不可用' }

const FIELD_HINTS = {
  name: '资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。',
  source: '模型权重来源：huggingface / model_scope / local_path。',
  cluster_id: '目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。',
  replicas: '期望副本数；0 表示停止；PD 模型中它是 0/1 总开关，角色副本看 roles[].replicas。',
  backend: '推理后端名：vLLM / SGLang / MindIE / VoxBox / Custom 或已启用的其它后端。',
  backend_version: '后端版本；内置后端不能与 image_name 同时设置。',
  backend_parameters: '按一项完整参数的字符串数组（如 "--max-model-len=32768"）；内置后端拒绝 --port/--api-key/--served-model-name。',
  env: '模型容器的环境变量对象；保存后需 restart 才作用于运行实例。',
  image_name: '镜像名；Custom 后端或覆盖内置镜像；保存后需 restart。',
  run_command: 'Custom 后端启动命令，支持 {{model_path}} {{port}} {{model_name}} {{worker_ip}} {{gpu_count}} {{gpu_ids}}。',
  enable_model_route: '创建时自动建立同名路由；不开启时模型能跑但 /v1 会 404 Model not found。',
  roles: 'PD 分离角色列表，含 name(prefill/decode/router)、replicas 及各角色参数/env/放置。',
  disaggregation: 'PD 分离模式与厂商；需与后端/硬件匹配。',
  scaling_schedule: '定时扩缩容计划对象；enabled=true 时它控制 replicas；发送时需整对象，否则会替换并清掉原规则。',
  worker_selector: '按 worker 标签选择放置节点（如 {"gpu":"a100"}）。',
  gpu_selector: '按 gpu id/数量选择设备。',
  gpu_type_selector: '按 GPU 类型/切片比例选择，如 accelerator_sliced_memory_percentage。',
  categories: '模型类别：llm/embedding/image/video/reranker/speech_to_text/text_to_speech/decision/unknown。',
  cpu_offloading: '允许 CPU 内存参与推理（CPU-only Custom 后端需要）。',
  restart_on_error: '实例 error 后自动重启（默认 true；间隔逐渐变长，最多约 5 分钟）。',
  distributed_inference_across_workers: '是否跨 worker 分布式推理；默认随后端变化，部分 PUT 可能重算。',
  dataset_name: '压测数据集：Random 或 ShareGPT。',
  dataset_input_tokens: 'Random 数据集输入 token 长度。',
  dataset_output_tokens: 'Random 数据集输出 token 长度。',
  dataset_seed: '随机种子；A/B 对比要固定相同种子。',
  load_type: '负载类型：fixed_rate 或 concurrency；report 的输出单位取决于它。',
  request_rate: '所测负载轴上的值：fixed_rate 时是 req/s，concurrency 时是并发流数，不是 req/s。',
  total_requests: '总请求预算（也可用 max_seconds）。',
  max_seconds: '最长运行时间预算（秒）。',
  target_mode: '压测目标：model_instance（模型直连/PD router）或 route（网关路由）。',
  route_name: 'target_mode=route 时要压测的路由名。',
  model_id: '要压测的模型 ID。',
  run_id: 'benchmark 运行代次；停止时用于防止停错运行。',
  state: '目标状态；benchmark stop 时为 stopped。',
  target_revision: '回滚目标 revision（不是 row id）。',
  weight: '同一路由内的权重；路由权重需全为正或全为 0。',
  provider_id: '外部模型供应商目标（与 model_id 二选一）。',
  access_policy: '路由访问策略。',
  principals: '访问主体列表；官方 skill 提醒该列表会替换全部既有 grants。',
}

function schemaType(schema) {
  if (!schema || typeof schema !== 'object') return 'any'
  if (schema.$ref) return schema.$ref.split('/').pop()
  if (Array.isArray(schema.oneOf)) return schema.oneOf.map((s) => schemaType(s)).filter((t, i, a) => a.indexOf(t) === i).join('|')
  if (Array.isArray(schema.anyOf)) return schema.anyOf.map((s) => schemaType(s)).filter((t, i, a) => a.indexOf(t) === i).join('|')
  if (schema.type === 'array') return `array<${schemaType(schema.items)}>`
  return schema.type ?? 'any'
}

function deref(schema) {
  let current = schema
  let guard = 0
  while (current && typeof current === 'object' && current.$ref && guard < 12) {
    const parts = current.$ref.split('/')
    let cursor = OPENAPI
    for (const part of parts.slice(1)) cursor = cursor?.[part]
    current = cursor
    guard += 1
  }
  return current
}

function describeSchema(schema, fallback = null) {
  const s = deref(schema)
  if (s?.description) return s.description
  if (s?.title) return s.title
  return fallback
}

function paramType(schema) {
  const s = deref(schema)
  if (!s) return 'any'
  if (s.enum) return `enum(${s.enum.join(' | ')})`
  return schemaType(s)
}

function collectParams(op) {
  const params = []
  for (const raw of op.parameters ?? []) {
    if (raw.in === 'header') continue
    const s = deref(raw.schema)
    params.push({
      name: raw.name,
      in: raw.in ?? 'query',
      type: paramType(raw.schema),
      required: raw.required === true,
      description: raw.description ?? (FIELD_HINTS[raw.name] ?? QUERY_HINTS[raw.name] ?? '官方未说明；按字段名与响应核对。'),
      ...(s?.default !== undefined ? { default: s.default } : {}),
      ...(s?.enum ? { enum: s.enum } : {}),
    })
  }
  return params
}

const QUERY_HINTS = {
  page: '页码，默认通常 1。',
  perPage: '每页条数，默认通常 100（受服务端上限约束）。',
  page_size: '每页条数，最多 10（请求追踪场景）。',
  search: '搜索关键词。',
  state: '状态过滤；模型列表的 state 查询参数是就绪过滤（ready/not_ready/stopped），与响应 state 不同。',
  cluster_id: '按集群 ID 过滤。',
  model_id: '按模型 ID 过滤。',
  route_id: '按路由 ID 过滤。',
  worker_id: '按 worker ID 过滤。',
  tail: '日志末尾行数；只限制后端容器日志部分，越界读取仍可能很大。',
  previous: '是否取上一轮（重启前）日志。',
  window: '相对时间窗，如 1h / 30m。',
  start: 'Unix 秒起始时间。',
  end: 'Unix 秒结束时间。',
  pageSize: '每页条数。',
}

function collectBody(op) {
  const content = op.requestBody?.content
  if (!content) return { params: [], shape: null }
  const media = content['application/json'] ?? Object.values(content)[0]
  if (!media?.schema) return { params: [], shape: null }
  const root = deref(media.schema)
  if (!root) return { params: [], shape: null }
  if (root.type === 'array') {
    const item = deref(root.items)
    const fields = Object.entries(item?.properties ?? {}).map(([name, raw]) => {
      const s = deref(raw)
      return `${name}:${paramType(raw)}${item?.required?.includes(name) ? '*' : ''}${describeSchema(raw) ? ` — ${describeSchema(raw)}` : ''}`
    })
    return {
      params: [{
        name: 'body',
        in: 'body',
        type: 'array',
        required: op.requestBody?.required === true,
        description: `请求体是数组${fields.length ? `；每项字段：${fields.join('；')}` : ''}`,
        shape: fields,
      }],
      shape: fields,
    }
  }
  const required = new Set(root.required ?? [])
  const params = []
  for (const [name, raw] of Object.entries(root.properties ?? {})) {
    const s = deref(raw)
    let description = s?.description ?? FIELD_HINTS[name] ?? null
    if (!description) description = '官方未说明用途；先读回/用示例确认。'
    const entry = {
      name,
      in: 'body',
      type: paramType(raw),
      required: required.has(name),
      description,
    }
    if (s?.enum) entry.enum = s.enum
    if (s?.default !== undefined) entry.default = s.default
    params.push(entry)
  }
  return { params, shape: null }
}

function humanResponseSummary(op) {
  const codes = Object.keys(op.responses ?? {}).filter((code) => RESPONSE_TYPES[code])
  const notable = codes.filter((code) => ['202', '204'].includes(code))
  return notable.length > 0 ? `HTTP ${codes.join('/')}；注意 ${notable.map((c) => `${c}=${RESPONSE_TYPES[c]}`).join('、')}` : `HTTP ${codes.join('/')}`
}

function primaryCall(method, path, override) {
  const key = `${method} ${shellPath(path)}`
  const dedicated = DEDICATED_MAP.get(key)
  if (dedicated) return { ...dedicated, rawFallback: true }
  const domain = domainMap.get(`${method} ${normalizePath(path)}`)
  if (domain) {
    const args = { action: domain.action }
    for (const match of String(domain.actionDef.path).matchAll(/\$\{([^}]+)\}/g)) {
      const token = match[1]
      if (['id', 'subId', 'key', 'revision', 'tail'].includes(token)) args[token] = `<${token}>`
    }
    return {
      tool: domain.tool,
      args,
      title: `${domain.spec.label} · ${domain.summary}`,
      confirm: domain.confirm,
      rawFallback: true,
      essentialParams: override?.essentialParams,
    }
  }
  return null
}

// DEDICATED_MAP uses `${id}` style placeholders; OpenAPI paths use `{id}`.
function shellPath(path) {
  return String(path).replace(/\{([^}]+)\}/g, (_, name) => `{${name}}`)
}

function titleFor(method, path, op, override, call) {
  if (override?.title) return override.title
  if (call?.title) return call.title
  return op.summary ?? `${method} ${path}`
}

function buildOperation(method, path, op) {
  const id = `${method} ${path}`
  const override = overrides[id] ?? {}
  const impact = deriveImpact(method, path)
  const call = primaryCall(method, path, override)
  const api = apiFamily(path)
  const params = [...collectParams(op), ...collectBody(op).params]
  const title = titleFor(method, path, op, override, call)
  const summary =
    override.summary ??
    (call?.title ? `${override.title ?? call.title}（HTTP ${method} ${path}）` : op.summary ?? `${method} ${path}`)
  const risk = override.risk ?? impact.risk
  const labels = { read: '只读', inference: '推理（占 GPU）', write: '写操作', high: '高影响写', destructive: '破坏性', test: '有副作用只读' }
  const tag = override.risk
    ? { label: override.risk === 'empty' ? '无操作' : labels[override.risk] ?? override.risk }
    : { label: impact.label }
  const calls = []
  if (call && !override.rawOnly) {
    const c = { tool: call.tool, args: { ...(call.args ?? {}) }, note: override.callNote ?? '推荐调用' }
    if (call.tool === 'gpustack_model_action' && call.args?.action === 'restart') {
      c.note = '推荐；但 wait=false 后返回的状态可能是重启前值，请改用 gpustack_model_wait 验证健康'
    }
    calls.push(c)
  }
  const rawCall = {
    tool: 'gpustack_request',
    args: { api, method, path, ...(params.some((p) => p.in === 'query') ? { query: '<按下方 query 参数>' } : {}), ...(params.some((p) => p.in === 'body') ? { body: '<按下方 body 参数>' } : {}) },
    note: call && !override.rawOnly ? '原始通用调用（不能替代 typed 的校验/渲染）' : '通用调用',
  }
  if (override.rawOnly || !call) calls.push(rawCall)
  else if (override.includeRaw !== false) calls.push(rawCall)
  const confirm = override.confirm ?? (call ? (call.confirm === true ? 'required' : 'not-forced') : ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && api !== 'inference' ? 'required' : 'none')
  const official = []
  if (op.description) {
    official.push({
      label: 'GPUStack OpenAPI v2.3.1',
      url: 'server:/openapi.json',
      summary: op.summary,
      quote: op.description,
    })
  } else {
    official.push({ label: 'GPUStack OpenAPI v2.3.1', url: 'server:/openapi.json', summary: op.summary, note: '官方 OpenAPI 只有 summary，无 description。' })
  }
  for (const item of override.official ?? []) official.push(item)
  if (impact.source.includes('official-skill') && !official.some((o) => o.url === SKILL_URL)) {
    official.push({ label: 'GPUStack 官方 model-management skill（v2.3.1）', url: SKILL_URL, note: '影响句来自该版本官方 skill/gotchas。' })
  }
  const domain = override.domain ?? categoryFor(path)
  return {
    id,
    kind: 'api',
    operationId: op.operationId ?? null,
    method,
    path,
    api,
    domain,
    title,
    summary,
    risk,
    riskLabel: tag.label,
    tierLabel: tag.label,
    params,
    essentialParams: override.essentialParams ?? call?.essentialParams ?? [],
    impact: override.impact ?? impact.impact,
    impactSource: override.impact ? 'curated (official skill + implementation)' : impact.source,
    confirmGate: confirm,
    requiresUserApproval: risk !== 'read' && !['read-only'].includes(risk),
    calls,
    aliases: [
      id,
      op.operationId,
      `${method} ${path}`,
      ...(call ? [`${call.tool}${call.args?.action ? ` ${call.args.action}` : ''}`] : []),
      ...(override.aliases ?? []),
      ...(override.keywords ?? []),
      ...keywordsFor(path),
    ].filter(Boolean),
    keywords: [...new Set([...(override.keywords ?? []), ...keywordsFor(path)])],
    preconditions: override.preconditions ?? [],
    success: override.success ?? (risk === 'read' || risk === 'read-only' ? ['结果与查询条件一致；注意截断/缺失数据标记。'] : ['写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。']),
    avoid: override.avoid ?? [],
    related: override.related ?? [],
    responses: humanResponseSummary(op),
    official,
    provenance: {
      contract: `OpenAPI v2.3.1 (sha256 ${OPENAPI_SHA256.slice(0, 12)}…)`,
      impact: override.impact ? 'curated; see official links + implementation' : impact.source,
    },
  }
}

function workflowCards() {
  return overrides._workflows ?? []
}

function build() {
  const operations = []
  for (const [path, methods] of Object.entries(OPENAPI.paths)) {
    for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
      const op = methods[method]
      if (!op || typeof op !== 'object' || !op.operationId) continue
      operations.push(buildOperation(method.toUpperCase(), path, op))
    }
  }
  for (const workflow of workflowCards()) operations.push(workflow)
  const seen = new Map()
  for (const card of operations) {
    if (seen.has(card.id)) throw new Error(`duplicate operation id: ${card.id}`)
    seen.set(card.id, card)
  }
  const domainCounts = {}
  for (const card of operations.filter((c) => c.kind === 'api')) domainCounts[card.domain] = (domainCounts[card.domain] ?? 0) + 1
  const domains = Object.entries(domainCounts).map(([id, count]) => ({ id, title: DOMAIN_NAMES[id] ?? id, count, kind: 'api' }))
  domains.push({ id: 'workflow', title: '任务/工具工作流', count: operations.filter((c) => c.kind === 'workflow').length, kind: 'workflow' })
  return {
    schemaVersion: 1,
    plugin: 'dsh-plugin-gpustack',
    manualVersion: '1.0.0',
    targetVersion: TARGET_VERSION,
    openapiSha256: OPENAPI_SHA256,
    skillCommit: SKILL_COMMIT,
    generatedAt: '2026-12-26',
    domains,
    sources: SOURCES,
    operations,
    byId: seen,
  }
}

let cached
export function getCatalog() {
  if (!cached) cached = build()
  return cached
}

export function resolveOperation(identifier) {
  if (typeof identifier !== 'string' || identifier.trim().length === 0) return undefined
  const catalog = getCatalog()
  const needle = identifier.trim().toLowerCase()
  if (catalog.byId.has(identifier)) return catalog.byId.get(identifier)
  if (catalog.byId.has(needle)) return catalog.byId.get(needle)
  return catalog.operations.find((card) => card.aliases.some((alias) => String(alias).toLowerCase() === needle))
}

function tokensOf(text) {
  return String(text ?? '').toLowerCase().split(/[\s,，;；/|()（）:：]+/).filter((t) => t.length >= 2)
}

const STOP_WORDS = new Set(['影响', '参数', '怎么', '如何', '操作', '说明', '什么', '一下', 'the', 'and', 'for', 'with', 'api', 'please'])

export function searchOperations(query, options = {}) {
  const limit = Math.min(20, Math.max(1, Number(options.limit) || 8))
  const raw = String(query ?? '').trim().toLowerCase()
  if (!raw) return { query: '', total: 0, matches: [] }
  const rawTerms = tokensOf(raw)
  const terms = rawTerms.filter((term) => !STOP_WORDS.has(term))
  const domain = options.domain ? String(options.domain).toLowerCase() : null
  const scored = []
  for (const card of getCatalog().operations) {
    if (domain && card.domain !== domain && card.kind !== 'workflow') continue
    const haystack = [card.id, card.title, card.summary, ...(card.aliases ?? []), ...(card.keywords ?? []), ...(card.impact ?? []), ...(card.params ?? []).map((p) => `${p.name} ${p.description}`)].join(' ').toLowerCase()
    let score = 0
    if (haystack.includes(raw)) score += 30
    let specific = 0
    for (const term of terms) {
      if (card.id.toLowerCase().includes(term)) { score += 8; specific += 1 }
      if (card.title.toLowerCase().includes(term)) { score += 6; specific += 1 }
      if (haystack.includes(term)) { score += 3; specific += 1 }
    }
    if (terms.length > 1 && specific === 0) score = 0
    if (score > 0) scored.push({ card, score })
  }
  scored.sort((a, b) => b.score - a.score || a.card.id.localeCompare(b.card.id))
  return {
    query: String(query),
    total: scored.length,
    matches: scored.slice(0, limit).map(({ card }) => ({
      id: card.id,
      title: card.title,
      kind: card.kind,
      risk: card.risk,
      summary: card.summary,
      impact: Array.isArray(card.impact) ? card.impact[0] : card.impact,
    })),
  }
}

function formatParam(p) {
  const bits = []
  if (p.in) bits.push(p.in)
  if (p.required) bits.push('必填')
  if (p.type) bits.push(p.type)
  if (p.default !== undefined) bits.push(`默认 ${JSON.stringify(p.default)}`)
  if (Array.isArray(p.enum)) bits.push(`可选 ${p.enum.join('/')}`)
  return `- ${p.name}${bits.length ? `（${bits.join('，')}）` : ''}: ${p.description ?? '（无说明）'}`
}

export function renderIndex(catalog = getCatalog()) {
  const lines = [
    `GPUStack 操作手册 · ${catalog.operations.length} 张操作卡（${catalog.operations.filter((c) => c.kind === 'api').length} API + ${catalog.operations.filter((c) => c.kind === 'workflow').length} 工作流）`,
    `目标版本：${catalog.targetVersion} · OpenAPI sha256 ${catalog.openapiSha256.slice(0, 12)}… · skill commit ${catalog.skillCommit.slice(0, 8)}`,
    '',
    '用法：search 找操作/接口 → get 读参数 + 影响 + 确认要求 → 调用；写前先读回并让用户确认。',
    '',
    '操作域：',
  ]
  for (const d of catalog.domains) lines.push(`  ${d.id}（${d.title}）：${d.count}`)
  lines.push('', '也可直接搜：重启、模型参数、路由 targets、压测、日志、PD 角色、rollback、API Key', '例：gpustack_manual {action:"search", query:"重启模型 影响"}；{action:"get", id:"POST /v2/models/{id}/restart"}')
  return lines.join('\n')
}

export function renderCard(card, options = {}) {
  const full = options.view === 'full'
  const essential = new Set(card.essentialParams ?? [])
  const required = card.params.filter((p) => p.required || p.in === 'path' || p.in === 'query')
  const optional = card.params.filter((p) => !required.includes(p))
  const mustShow = required.filter((p) => p.required || !['body'].includes(p.in))
  const shownOptional = full ? optional : optional.filter((p) => essential.has(p.name)).slice(0, 10)
  const hiddenOptional = optional.filter((p) => !shownOptional.includes(p))
  const lines = [
    `操作 ${card.id}`,
    `标题：${card.title}`,
    `风险：${card.riskLabel ?? card.risk}`,
    '',
    ...(card.summary ? [card.summary, ''] : []),
  ]
  if (card.kind === 'api') lines.push(`HTTP：${card.method} ${card.path}`, `API 面：${card.api}｜响应提示：${card.responses}`, '')
  lines.push('调用：')
  if (!card.calls || card.calls.length === 0) lines.push('  （仅按上方 HTTP 端点；优先用 gpustack_request）')
  for (const call of card.calls ?? []) {
    const args = Object.entries(call.args ?? {}).map(([k, v]) => `${k}:${JSON.stringify(v)}`).join(', ')
    lines.push(`  ${call.tool}${args ? ` {${args}}` : ''}${call.note ? `  · ${call.note}` : ''}`)
  }
  lines.push('', '参数：')
  const relevant = full ? card.params : [...mustShow, ...shownOptional]
  if (relevant.length === 0) lines.push('  （无请求参数）')
  else for (const p of relevant) lines.push(formatParam(p))
  if (!full && hiddenOptional.length > 0) {
    lines.push(`  另有 ${hiddenOptional.length} 个可选 body 字段未展开（${hiddenOptional.slice(0, 12).map((p) => p.name).join('、')}${hiddenOptional.length > 12 ? ' …' : ''}）；读全表：action=get + view="full"。`)
  }
  lines.push('', '影响：')
  for (const item of card.impact ?? []) lines.push(`  - ${item}`)
  if (card.impactSource) lines.push(`  依据：${card.impactSource}`)
  if (card.requiresUserApproval) {
    lines.push('', '确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。')
  }
  lines.push(`  当前工具门：${card.confirmGate === 'required' ? '要求 confirm=true（仍不等同于用户授权）' : card.confirmGate === 'not-forced' ? '不强制 confirm（仍有权限分类）；按流程先取得用户同意' : '无写确认门'}`)
  if (card.preconditions?.length) {
    lines.push('', '写入前/先决条件：')
    for (const line of card.preconditions) lines.push(`  - ${line}`)
  }
  lines.push('', '成功判据：')
  for (const line of card.success ?? []) lines.push(`  - ${line}`)
  if (card.avoid?.length) {
    lines.push('', '不要这样做：')
    for (const line of card.avoid) lines.push(`  - ${line}`)
  }
  if (card.related?.length) lines.push('', `相关：${card.related.join('、')}`)
  if (card.official?.length) {
    lines.push('', '官方依据：')
    for (const o of card.official.slice(0, full ? 20 : 4)) {
      lines.push(`  - ${o.label ?? '官方'}${o.url ? ` — ${o.url}` : ''}`)
      if (o.summary && o.summary !== card.title) lines.push(`    摘要：${o.summary}`)
      if (o.quote) lines.push(`    原文：${String(o.quote).replace(/\s+/g, ' ').slice(0, full ? 1200 : 300)}`)
      if (o.note) lines.push(`    说明：${o.note}`)
    }
  }
  lines.push('', `来源：${Object.values(card.provenance ?? {}).join('；')}`)
  return lines.join('\n')
}

export function summarizeCard(card) {
  return {
    id: card.id,
    title: card.title,
    risk: card.risk,
    summary: card.summary,
    params: card.params,
    impact: card.impact,
    calls: card.calls,
    preconditions: card.preconditions,
    success: card.success,
    avoid: card.avoid,
    official: card.official,
  }
}
