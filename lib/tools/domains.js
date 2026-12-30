/**
 * Capability-domain tool specs.
 *
 * Each entry becomes one `gpustack_<domain>` tool with an `action` enum. The
 * endpoints mirror GPUStack v2.3.1 `openapi.json`; anything not listed here is
 * still reachable through `gpustack_request`. Adding a domain or an action is a
 * data change, not new code.
 */

import { registerDomainTool } from '../domain.js'

const GET = 'GET'
const POST = 'POST'
const PUT = 'PUT'
const PATCH = 'PATCH'
const DELETE = 'DELETE'

function act(method, path, summary, extra = {}) {
  return { method, path, summary, ...extra }
}

export const DOMAIN_SPECS = {
  instances: {
    name: 'gpustack_instances',
    title: '模型实例管理',
    label: '实例',
    intro:
      '模型实例（model-instance）的增删改查、日志下载与运维上报。日常「看某个模型的副本」优先用 gpustack_logs / gpustack_models；这里用于跨模型的全量列表和实例级操作。',
    actions: {
      list: act(GET, '/v2/model-instances', '全量实例列表（可按 state/model_id/model_name 过滤）'),
      get: act(GET, '/v2/model-instances/${id}', '单个实例详情'),
      create: act(POST, '/v2/model-instances', '创建实例（高级用法，通常由模型部署拉起）', { body: true }),
      update: act(PUT, '/v2/model-instances/${id}', '更新实例规格', { body: true }),
      delete: act(DELETE, '/v2/model-instances/${id}', '删除实例'),
      'log-options': act(GET, '/v2/model-instances/${id}/log-options', '可下载的日志选项（容器/轮转文件）'),
      dashboard: act(GET, '/v2/model-instances/${id}/dashboard', '实例看板（302 到 Grafana，返回地址）', {
        redirect: true,
      }),
      'workload-report': act(PUT, '/v2/model-instances/${id}/workload-report', '上报实例负载（服务端内部接口）', {
        body: true,
        scope: 'raw',
      }),
      'stop-confirmation': act(POST, '/v2/model-instances/${id}/stop-confirmation', '确认停止前的检查', { body: true }),
      'download-logs': act(GET, '/v2/model-instances/${id}/logs/download', '下载实例日志附件（zip/纯文本，落盘到插件数据目录）', {
        binary: true,
      }),
    },
  },

  backends: {
    name: 'gpustack_backends',
    title: '推理后端',
    label: '后端',
    intro:
      '推理后端注册表与可用版本：部署模型前用它确认 backend 名称与 backendVersion，或维护自定义后端（YAML）。',
    actions: {
      list: act(GET, '/v2/inference-backends', '列出后端配置'),
      all: act(GET, '/v2/inference-backends/all', '列出全部后端（含内置/停用）'),
      configs: act(GET, '/v2/inference-backends/list', '列出可用后端与版本配置（响应里是 versions 数组）'),
      get: act(GET, '/v2/inference-backends/${id}', '后端详情'),
      'by-name': act(GET, '/v2/inference-backends/backend_name/${key}', '按名称取后端'),
      'runner-entries': act(GET, '/v2/runner-override-entries', 'runner 覆盖项列表'),
      create: act(POST, '/v2/inference-backends', '注册后端', { body: true, scope: 'raw' }),
      update: act(PUT, '/v2/inference-backends/${id}', '更新后端', { body: true, scope: 'raw' }),
      delete: act(DELETE, '/v2/inference-backends/${id}', '删除后端'),
      'import-yaml': act(POST, '/v2/inference-backends/from-yaml', '用 YAML 注册后端', { body: true, scope: 'raw' }),
      'update-yaml': act(PUT, '/v2/inference-backends/${id}/from-yaml', '用 YAML 更新后端', { body: true, scope: 'raw' }),
    },
  },

  routes: {
    name: 'gpustack_routes',
    title: '模型路由与访问控制',
    label: '路由',
    intro:
      '模型路由（对外名称）、路由目标与授权列表。压测按 route 目标、灰度与访问控制都走这里；路由名（effective_name）也是 /v1 推理的 model 取值。',
    actions: {
      list: act(GET, '/v2/model-routes', '列出模型路由'),
      get: act(GET, '/v2/model-routes/${id}', '路由详情'),
      create: act(POST, '/v2/model-routes', '创建路由', { body: true }),
      update: act(PUT, '/v2/model-routes/${id}', '更新路由', { body: true }),
      delete: act(DELETE, '/v2/model-routes/${id}', '删除路由'),
      'add-targets': act(POST, '/v2/model-routes/${id}/add-targets', '替换路由全部目标（⚠️ 非追加；旧列表会被整体替换）', { body: true, confirm: true }),
      access: act(GET, '/v2/model-routes/${id}/access', '路由授权列表'),
      grant: act(POST, '/v2/model-routes/${id}/access', '追加路由授权', { body: true, confirm: true }),
      targets: act(GET, '/v2/model-route-targets', '列出路由目标（传 id 时按 route_id 过滤）', { queryFrom: { route_id: 'id' } }),
      'update-target': act(PUT, '/v2/model-route-targets/${subId}', '更新路由目标（权重/回退）', { body: true }),
      'delete-target': act(DELETE, '/v2/model-route-targets/${subId}', '删除路由目标'),
      'set-fallback': act(POST, '/v2/model-route-targets/${subId}/set-fallback', '设为回退目标', { body: true }),
    },
  },

  providers: {
    name: 'gpustack_providers',
    title: '模型供应商',
    label: '供应商',
    intro:
      '外部模型供应商（云厂商/自建网关）的增删改查与连通性测试。凭据字段走 body 透传，响应会被脱敏。',
    actions: {
      list: act(GET, '/v2/model-providers', '列出供应商'),
      get: act(GET, '/v2/model-providers/${id}', '供应商详情'),
      create: act(POST, '/v2/model-providers', '创建供应商（含凭据，需 confirm）', { body: true, scope: 'raw', confirm: true }),
      update: act(PUT, '/v2/model-providers/${id}', '更新供应商', { body: true, scope: 'raw', confirm: true }),
      delete: act(DELETE, '/v2/model-providers/${id}', '删除供应商'),
      models: act(POST, '/v2/model-providers/${id}/get-models', '从指定供应商拉取模型列表', { body: true }),
      'models-global': act(POST, '/v2/model-providers/get-models', '按配置拉取模型列表（不落库）', { body: true }),
      test: act(POST, '/v2/model-providers/${id}/test-model', '用指定供应商试调用模型', { body: true }),
      'test-global': act(POST, '/v2/model-providers/test-model', '按配置试调用模型', { body: true }),
      'test-decision': act(POST, '/v2/model-providers/${id}/test-decision-model', '用指定供应商试调用决策模型', {
        body: true,
      }),
      'test-decision-global': act(POST, '/v2/model-providers/test-decision-model', '按配置试调用决策模型', { body: true }),
    },
  },

  cache: {
    name: 'gpustack_cache',
    title: '缓存服务',
    label: '缓存',
    intro:
      'KV 缓存服务（cache-services）、缓存供应商与缓存实例的运维面：指标、看板、日志、实例列表与模型绑定。PD 分离/KV 卸载场景排查用。',
    actions: {
      providers: act(GET, '/v2/cache-providers', '列出缓存供应商'),
      provider: act(GET, '/v2/cache-providers/${key}', '按名称取缓存供应商'),
      services: act(GET, '/v2/cache-services', '列出缓存服务'),
      service: act(GET, '/v2/cache-services/${id}', '缓存服务详情'),
      'create-service': act(POST, '/v2/cache-services', '创建缓存服务', { body: true, scope: 'raw' }),
      'update-service': act(PUT, '/v2/cache-services/${id}', '更新缓存服务', { body: true, scope: 'raw' }),
      'delete-service': act(DELETE, '/v2/cache-services/${id}', '删除缓存服务'),
      'service-metrics': act(GET, '/v2/cache-services/${id}/metrics', '缓存服务指标'),
      'service-dashboard': act(GET, '/v2/cache-services/${id}/dashboard', '缓存服务看板（302 到 Grafana，返回地址）', {
        redirect: true,
      }),
      'service-models': act(GET, '/v2/cache-services/${id}/models', '绑定到该缓存服务的模型'),
      'service-logs': act(GET, '/v2/cache-services/${id}/logs', '缓存服务日志（文本，tail=末尾行数）', { text: true }),
      'service-instances': act(GET, '/v2/cache-services/${id}/instances', '该服务的缓存实例'),
      instances: act(GET, '/v2/cache-service-instances', '列出全部缓存实例'),
      instance: act(GET, '/v2/cache-service-instances/${id}', '缓存实例详情'),
      'update-instance': act(PUT, '/v2/cache-service-instances/${id}', '更新缓存实例', { body: true, scope: 'raw' }),
      'instance-logs': act(
        GET,
        '/v2/cache-services/${id}/instances/${subId}/logs',
        '缓存实例日志（文本；id=缓存实例 id，或 id=服务 id + subId=实例 id；tail=末尾行数）',
        { text: true, instanceScoped: true },
      ),
      'delete-instance': act(
        DELETE,
        '/v2/cache-services/${id}/instances/${subId}',
        '删除缓存实例（id=缓存实例 id，或 id=服务 id + subId=实例 id）',
        { instanceScoped: true },
      ),
    },
  },

  cluster: {
    name: 'gpustack_cluster',
    title: '集群与节点运维',
    label: '集群',
    intro:
      '集群 CRUD、拓扑、注册令牌、worker pool、worker 标签与私钥、单卡详情。只读盘点优先用 gpustack_inventory。',
    actions: {
      create: act(POST, '/v2/clusters', '创建集群', { body: true, scope: 'raw', confirm: true }),
      get: act(GET, '/v2/clusters/${id}', '集群详情'),
      update: act(PUT, '/v2/clusters/${id}', '更新集群', { body: true }),
      delete: act(DELETE, '/v2/clusters/${id}', '删除集群'),
      dashboard: act(GET, '/v2/clusters/${id}/dashboard', '集群看板（302 到 Grafana，返回地址）', { redirect: true }),
      'set-default': act(POST, '/v2/clusters/${id}/set-default', '设为默认集群', { body: true }),
      topology: act(GET, '/v2/clusters/${id}/topology', '集群拓扑'),
      'topology-preview': act(POST, '/v2/clusters/${id}/topology/preview', '拓扑预览', { body: true }),
      'topology-locations': act(POST, '/v2/clusters/${id}/topology/locations', '保存拓扑位置', { body: true, scope: 'raw' }),
      manifests: act(GET, '/v2/clusters/${id}/manifests', '集群清单（安装/接入用）'),
      'registration-token': act(GET, '/v2/clusters/${id}/registration-token', '取节点注册令牌'),
      'worker-pools': act(GET, '/v2/worker-pools', '列出 worker pool'),
      'worker-pool': act(GET, '/v2/worker-pools/${subId}', 'worker pool 详情'),
      'create-worker-pool': act(POST, '/v2/clusters/${id}/worker-pools', '在集群内创建 worker pool（id=集群 id）', {
        body: true,
      }),
      'update-worker-pool': act(PUT, '/v2/worker-pools/${subId}', '更新 worker pool', { body: true }),
      'delete-worker-pool': act(DELETE, '/v2/worker-pools/${subId}', '删除 worker pool'),
      worker: act(GET, '/v2/workers/${id}', '节点详情'),
      'create-worker': act(POST, '/v2/workers', '注册节点', { body: true, scope: 'raw', confirm: true }),
      'update-worker': act(PUT, '/v2/workers/${id}', '更新节点（维护态等）', { body: true }),
      'delete-worker': act(DELETE, '/v2/workers/${id}', '删除节点'),
      'worker-labels': act(POST, '/v2/workers/labels', '更新节点标签', { body: true }),
      'label-options': act(GET, '/v2/workers/label-options', '可用节点标签取值'),
      'worker-dashboard': act(GET, '/v2/workers/${id}/dashboard', '节点看板（302 到 Grafana，返回地址）', {
        redirect: true,
      }),
      'worker-privatekey': act(GET, '/v2/workers/${id}/privatekey', '节点私钥（响应脱敏后返回）'),
      gpu: act(GET, '/v2/gpu-devices/${key}', '单卡详情（key=GPU id 或 uuid）'),
    },
  },

  access: {
    name: 'gpustack_access',
    title: '用户与 API Key',
    label: '访问',
    intro:
      '用户、组织成员关系、用户目录与 API Key 管理。创建/删除用户与 Key 需要 confirm，且响应里的明文密钥会被脱敏，建议由用户在界面上取用。',
    actions: {
      me: act(GET, '/v2/users/me', '当前 Key 的身份'),
      'update-me': act(PUT, '/v2/users/me', '更新当前用户资料', { body: true, scope: 'raw' }),
      users: act(GET, '/v2/users', '列出用户'),
      user: act(GET, '/v2/users/${id}', '用户详情'),
      'create-user': act(POST, '/v2/users', '创建用户', { body: true, scope: 'raw', confirm: true }),
      'update-user': act(PUT, '/v2/users/${id}', '更新用户', { body: true, scope: 'raw', confirm: true }),
      'delete-user': act(DELETE, '/v2/users/${id}', '删除用户'),
      activation: act(PATCH, '/v2/users/${id}/activation', '启用/停用用户', { body: true, scope: 'raw' }),
      memberships: act(GET, '/v2/users/${id}/memberships', '用户所属组织'),
      directory: act(GET, '/v2/user-directory', '用户目录'),
      'api-keys': act(GET, '/v2/api-keys', '列出 API Key（掩码）'),
      'create-key': act(POST, '/v2/api-keys', '创建 API Key（明文密钥需由用户在界面取用）', {
        body: true,
        scope: 'raw',
        confirm: true,
      }),
      'update-key': act(PUT, '/v2/api-keys/${id}', '更新 API Key（scope/模型白名单）', { body: true, scope: 'raw' }),
      'delete-key': act(DELETE, '/v2/api-keys/${id}', '删除 API Key'),
    },
  },

  gpuInstances: {
    name: 'gpustack_gpu_instances',
    title: 'GPU 实例（云主机）',
    label: 'GPU实例',
    intro:
      'GPU 实例（GPU-as-a-Service）一族：实例、类型、模板、SSH 公钥、持久卷与卷类型。默认不注册，可在设置里开启。',
    actions: {
      instances: act(GET, '/v2/gpu-instances', '列出 GPU 实例'),
      instance: act(GET, '/v2/gpu-instances/${id}', 'GPU 实例详情'),
      create: act(POST, '/v2/gpu-instances', '创建 GPU 实例', { body: true, scope: 'raw' }),
      update: act(PUT, '/v2/gpu-instances/${id}', '更新 GPU 实例', { body: true, scope: 'raw' }),
      delete: act(DELETE, '/v2/gpu-instances/${id}', '删除 GPU 实例'),
      start: act(PUT, '/v2/gpu-instances/${id}/start', '启动 GPU 实例'),
      stop: act(PUT, '/v2/gpu-instances/${id}/stop', '停止 GPU 实例'),
      types: act(GET, '/v2/gpu-instance-types', '列出实例类型'),
      'types-aggregated': act(GET, '/v2/gpu-instance-types/aggregated', '聚合实例类型（跨集群）'),
      'create-type': act(POST, '/v2/gpu-instance-types', '创建实例类型', { body: true, scope: 'raw' }),
      'update-type': act(PUT, '/v2/gpu-instance-types', '更新实例类型', { body: true, scope: 'raw' }),
      'delete-type': act(DELETE, '/v2/gpu-instance-types/${key}', '删除实例类型'),
      'activate-type': act(PUT, '/v2/gpu-instance-types/${key}/activate', '启用实例类型'),
      'deactivate-type': act(PUT, '/v2/gpu-instance-types/${key}/deactivate', '停用实例类型'),
      flavors: act(GET, '/v2/gpu-instance-type-flavors', '实例规格（flavors）'),
      'flavors-aggregated': act(GET, '/v2/gpu-instance-type-flavors/aggregated', '聚合实例规格'),
      templates: act(GET, '/v2/gpu-instance-templates', '列出实例模板'),
      template: act(GET, '/v2/gpu-instance-templates/${id}', '实例模板详情'),
      'create-template': act(POST, '/v2/gpu-instance-templates', '创建实例模板', { body: true, scope: 'raw' }),
      'update-template': act(PUT, '/v2/gpu-instance-templates/${id}', '更新实例模板', { body: true, scope: 'raw' }),
      'delete-template': act(DELETE, '/v2/gpu-instance-templates/${id}', '删除实例模板'),
      'ssh-keys': act(GET, '/v2/gpu-instance-ssh-public-keys', '列出 SSH 公钥'),
      'ssh-key': act(GET, '/v2/gpu-instance-ssh-public-keys/${id}', 'SSH 公钥详情'),
      'create-ssh-key': act(POST, '/v2/gpu-instance-ssh-public-keys', '添加 SSH 公钥', { body: true, scope: 'raw' }),
      'update-ssh-key': act(PUT, '/v2/gpu-instance-ssh-public-keys/${id}', '更新 SSH 公钥', { body: true, scope: 'raw' }),
      'delete-ssh-key': act(DELETE, '/v2/gpu-instance-ssh-public-keys/${id}', '删除 SSH 公钥'),
      volumes: act(GET, '/v2/gpu-instance-persistent-volumes', '列出持久卷'),
      volume: act(GET, '/v2/gpu-instance-persistent-volumes/${id}', '持久卷详情'),
      'create-volume': act(POST, '/v2/gpu-instance-persistent-volumes', '创建持久卷', { body: true, scope: 'raw' }),
      'update-volume': act(PUT, '/v2/gpu-instance-persistent-volumes/${id}', '更新持久卷', { body: true, scope: 'raw' }),
      'delete-volume': act(DELETE, '/v2/gpu-instance-persistent-volumes/${id}', '删除持久卷'),
      'volume-types': act(GET, '/v2/gpu-instance-persistent-volume-types', '列出持久卷类型'),
      'volume-type': act(GET, '/v2/gpu-instance-persistent-volume-types/${id}', '持久卷类型详情'),
      'create-volume-type': act(POST, '/v2/gpu-instance-persistent-volume-types', '创建持久卷类型', {
        body: true,
        scope: 'raw',
      }),
      'update-volume-type': act(PUT, '/v2/gpu-instance-persistent-volume-types/${id}', '更新持久卷类型', {
        body: true,
        scope: 'raw',
      }),
      'delete-volume-type': act(DELETE, '/v2/gpu-instance-persistent-volume-types/${id}', '删除持久卷类型'),
    },
  },

  cloud: {
    name: 'gpustack_cloud',
    title: '云凭据',
    label: '云凭据',
    intro: '云厂商凭据管理与厂商 API 代理。默认不注册，可在设置里开启；凭据字段只走 body，响应会脱敏。',
    actions: {
      list: act(GET, '/v2/cloud-credentials', '列出云凭据'),
      get: act(GET, '/v2/cloud-credentials/${id}', '云凭据详情'),
      create: act(POST, '/v2/cloud-credentials', '创建云凭据', { body: true, scope: 'raw', confirm: true }),
      update: act(PUT, '/v2/cloud-credentials/${id}', '更新云凭据', { body: true, scope: 'raw', confirm: true }),
      delete: act(DELETE, '/v2/cloud-credentials/${id}', '删除云凭据'),
      proxy: act(GET, '/v2/cloud-credentials/${id}/provider-proxy/${tail}', '代理厂商 API（tail 为尾路径，可含 /）'),
    },
  },

  admin: {
    name: 'gpustack_admin',
    title: '平台杂项',
    label: '平台',
    intro:
      '平台级杂项：OTA 源、PD 模式、source-probe、模型集、草稿模型、我的模型、看板与模型评测。默认不注册，可在设置里开启。',
    actions: {
      ota: act(GET, '/v2/ota-sources/${key}', '读取 OTA 源配置（key=kind）'),
      'ota-builtin': act(GET, '/v2/ota-sources/${key}/builtin', '读取内置 OTA 文档'),
      'ota-update': act(PUT, '/v2/ota-sources/${key}', '更新 OTA 源配置', { body: true, scope: 'raw', confirm: true }),
      'ota-delete': act(DELETE, '/v2/ota-sources/${key}', '删除 OTA 源配置'),
      'ota-reload': act(POST, '/v2/ota-sources/${key}/reload', '重载 OTA 源'),
      'pd-modes': act(GET, '/v2/pd-modes', '可用 PD 分离模式'),
      'pd-resolve': act(GET, '/v2/pd-modes/resolve', '解析 PD 模式组合'),
      'source-probe': act(GET, '/v2/source-probe', '源探测状态'),
      'source-probe-run': act(POST, '/v2/source-probe', '立即探测源'),
      'model-sets': act(GET, '/v2/model-sets', '模型集列表'),
      'model-specs': act(GET, '/v2/model-sets/${id}/specs', '模型集内的规格'),
      'draft-models': act(GET, '/v2/draft-models', '草稿模型列表'),
      'my-models': act(GET, '/v2/my-models', '当前用户可见模型'),
      'my-model': act(GET, '/v2/my-models/${id}', '当前用户单个模型'),
      dashboard: act(GET, '/v2/dashboard', '总看板（结构未声明）'),
      'dashboard-usage': act(GET, '/v2/dashboard/usage', '看板用量'),
      'dashboard-stats': act(GET, '/v2/dashboard/usage/stats', '看板用量统计'),
      evaluate: act(POST, '/v2/model-evaluations', '发起模型评测', { body: true, scope: 'raw', confirm: true }),
    },
  },
}

/** Domain keys that are off by default because they are large or uncommon. */
export const DOMAIN_DEFAULT_ENABLED = {
  instances: true,
  backends: true,
  routes: true,
  providers: true,
  cache: true,
  cluster: true,
  access: true,
  gpuInstances: false,
  cloud: false,
  admin: false,
}

/**
 * Register the enabled domains.
 * @param {any} ctx
 * @param {any} deps
 * @param {Record<string, boolean>} enabled
 * @returns {string[]} registered tool names
 */
export function registerDomains(ctx, deps, enabled) {
  const registered = []
  for (const [key, spec] of Object.entries(DOMAIN_SPECS)) {
    if (enabled[key] === false) continue
    registerDomainTool(ctx, deps, spec)
    registered.push(spec.name)
  }
  return registered
}

/** Every domain tool name, regardless of enablement. */
export const DOMAIN_TOOL_NAMES = Object.values(DOMAIN_SPECS).map((spec) => spec.name)
