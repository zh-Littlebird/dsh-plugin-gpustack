/**
 * Plain-language impact rules for GPUStack v2.3.1 operations.
 *
 * OpenAPI has almost no operation-level effect descriptions. Specific, source-
 * backed statements from the official v2.3.1 model-management skill win;
 * everything else is derived conservatively from method + resource. `local-
 * inferred` is shown on the card so callers can distinguish it from official
 * wording and from maintainer-verified experience.
 */

export const OFFICIAL_SKILL_COMMIT = '00a18479434a120974f29930171e77f82e1d99f2'

const read = (extra = [], source = 'local-inferred') => ({
  risk: 'read',
  label: '只读',
  impact: ['只读查询；不修改平台状态、模型配置或运行实例。', ...extra],
  source,
})

const inference = () => ({
  risk: 'inference',
  label: '推理（占用 GPU）',
  impact: [
    '推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。',
    '不修改模型配置、路由或部署规格；不是无成本的本机检查。',
  ],
  source: 'local-inferred',
})

const write = (title, extra = [], source = 'local-inferred') => ({
  risk: 'high',
  label: '高影响写',
  impact: [
    `写操作（${title}）：会改变平台配置或资源状态；影响对象与范围见下方说明。`,
    '执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。',
    ...extra,
  ],
  source,
})

/**
 * @param {string} method upper-case HTTP method
 * @param {string} path OpenAPI path template
 * @returns {{risk:string,label:string,impact:string[],source:string}}
 */
export function deriveImpact(method, path) {
  const m = String(method).toUpperCase()
  const isInferencePath =
    path.startsWith('/v1/') || path.startsWith('/v1-openai/') || path.startsWith('/v2/benchmark-proxy/')

  if (m === 'GET') {
    if (path.includes('/dashboard')) {
      return read(['看板端点通常 302 跳转 Grafana；插件只返回 redirectUrl，不跟随重定向。'], 'official-openapi')
    }
    if (path.includes('/logs')) {
      return read(['返回日志文本；日志可能很大、被 tail 限制或被插件输出上限截断；截断/缺轮次不能当成“无错误”。'], 'local-inferred')
    }
    if (/\/metrics|\/resource-metrics|\/monitoring-capabilities/.test(path)) {
      return read(['只读指标/能力；缺失数据不等于 0 利用率；先确认时间窗与 coverage。'], 'local-inferred')
    }
    if (path.includes('/request-traces')) {
      return read(['只读请求追踪；先看 capabilities；trace 数据可能采样/缺失。'], 'local-inferred')
    }
    return read()
  }

  if (m === 'POST' && path === '/v2/model-evaluations') {
    return {
      risk: 'read',
      label: '只读评估（POST）',
      impact: [
        '部署前兼容性/资源评估；官方技能明确它是只读操作，不创建、不修改模型，也不预留 GPU 容量。',
        '只返回 compatible / scheduling_messages / resource estimates；评估结果不代表实际启动一定成功。',
      ],
      source: 'official-skill',
    }
  }

  if (m === 'POST' && (path.startsWith('/v2/usage/') || path === '/v2/usage/breakdown')) {
    return {
      risk: 'read',
      label: '用量查询/导出（POST 仅承载筛选或导出参数）',
      impact: [
        '只读统计/导出：不修改模型、路由或计费配置；POST 只是因为参数在请求体里。',
        '导出可能读取大量历史数据并生成大响应/文件；使用时间窗与筛选。',
      ],
      source: 'local-inferred',
    }
  }

  if (m === 'POST' && path === '/v2/clusters/{id}/topology/preview') {
    return { risk: 'read', label: '拓扑预览', impact: ['只读预览拓扑布局；不保存位置或修改集群。'], source: 'local-inferred' }
  }
  if (m === 'POST' && path === '/v2/models/spanning-roles') {
    return { risk: 'read', label: '跨角色预览', impact: ['预览/转换跨角色配置；先读回返回结果，不应把它当作已部署变更。'], source: 'local-inferred' }
  }
  if (m === 'POST' && path === '/v2/models/export') {
    return { risk: 'read', label: '导出模型配置', impact: ['导出模型配置/清单，只读；可能包含 env 等敏感配置，不要整份贴到对话。'], source: 'local-inferred' }
  }
  if (m === 'POST' && path === '/v2/models/import') {
    return write('导入模型配置', ['可能一次创建/更新多个模型并覆盖既有配置；先备份目标模型并确认导入内容。'])
  }
  if (m === 'POST' && path === '/v2/model-instances/{id}/stop-confirmation') {
    return { risk: 'read', label: '停止前检查', impact: ['停止前的确认/检查接口；不应当作已停止，停止仍需其它操作。'], source: 'local-inferred' }
  }
  if (m === 'POST' && path.endsWith('/workload-report')) {
    return { risk: 'write', label: '实例负载上报（内部接口）', impact: ['实例负载/状态上报，通常由 worker/平台内部调用；不是用户调参入口，勿手工伪造。'], source: 'local-inferred' }
  }

  if (isInferencePath) return inference()

  if (m === 'POST' && path === '/v2/models') {
    return write('创建模型部署', [
      '创建模型并进入调度/下载/启动：会占用集群 GPU，可能拉取权重或镜像，并产生新模型与（enable_model_route=true 时）同名路由。',
      '官方 skill：创建必须发送 cluster_id；name 重名返回 409；创建响应 state 为 null，应等实际实例 running 才算成功。',
      '模型启动失败/长时间 pending 会占用资源和留下需清理的模型；不是提交即可用的同步操作。',
    ], 'official-skill')
  }

  if (m === 'PUT' && path === '/v2/models/{id}') {
    return write('保存模型规格', [
      '只保存配置；不会重启现有实例。改动 backend_parameters/env/image/run_command 后需再执行 restart（或 stop/start）才生效。',
      '官方 skill：name/source 等身份字段必需；不完整或全量回放 GET 可能覆盖无关字段；scaling_schedule.enabled 时 replicas 由计划控制。',
      '部署前/后应读回实例与角色健康；stale=true 表示仍运行旧配置。',
    ], 'official-skill')
  }

  if (m === 'DELETE' && path === '/v2/models/{id}') {
    return {
      risk: 'destructive',
      label: '破坏性',
      impact: [
        '永久删除模型及其所有实例、route targets，并可能删除自动创建的 route；不可恢复。',
        '官方 skill：若其它 target 仍用该 route 则保留；单独创建的路由不会被自动删除，可能残留空路由（503）。',
        '响应可能是 200 with null 或 202 等待旧 workload 停止；要等 GET 404 且无实例剩余，不能按 HTTP 200/空正文判断失败。',
      ],
      source: 'official-skill',
    }
  }

  if (m === 'POST' && path === '/v2/models/{id}/restart') {
    return {
      risk: 'high',
      label: '高影响写（重启）',
      impact: [
        '替换该模型的全部实例（PD 包括 prefill/decode/router），没有 role-only restart；重启期间可能无法提供服务，运行中 KV cache 丢失。',
        '官方 skill：成功通常返回 202 completed:false + observe_url；drain 期间旧实例仍在；同一时间再次 restart 返回 409（约最多 15 分钟）。',
        '经验参考：PD 冷启动可能持续数分钟；首请求可能明显偏慢；若新实例 error/restarting_since 不消失，应停止等待并读日志。',
      ],
      source: 'official-skill',
    }
  }

  if (m === 'POST' && path === '/v2/models/{id}/rollback') {
    return write('回滚模型到历史 revision', [
      '恢复指定 revision 的配置并记录新 revision；不自动重启，已运行的实例仍使用旧启动设置；需要再 restart 才生效。',
      '官方 skill：回滚保留 live identity/access；应比较当前与目标配置，必要时再验证健康与推理。',
    ], 'official-skill')
  }
  if (m === 'POST' && path === '/v2/models/{id}/rollback-preview') {
    return { risk: 'read', label: '回滚预览', impact: ['只读预览 current/target/changes/diff；不应用回滚、不重启。'], source: 'official-skill' }
  }
  if (m === 'DELETE' && /^\/v2\/models\/\{id\}\/revisions\/\{revision\}$/.test(path)) {
    return {
      risk: 'destructive',
      label: '破坏性',
      impact: ['删除一条历史 revision 记录；不可恢复；不会直接改当前部署，但会丢失可回滚版本。'],
      source: 'local-inferred',
    }
  }

  if (m === 'DELETE' && path === '/v2/model-instances/{id}') {
    return {
      risk: 'high',
      label: '高影响写（替换实例）',
      impact: [
        '删除该实例并等待平台补新实例（保持 replicas），不是缩容；PD 会 202 并在旧 workload 停止后替换，期间可能短时少一个副本。',
        '官方 skill：模型 stale 时可能 400；应改配置后走整模型 restart，而不是删单实例。',
      ],
      source: 'official-skill',
    }
  }
  if (m === 'POST' && path === '/v2/model-instances') {
    return write('创建模型实例', ['通常由部署/扩缩容自动创建；手工创建可能影响副本计数与调度，先确认。'])
  }
  if (m === 'PUT' && path === '/v2/model-instances/{id}') {
    return write('更新模型实例', ['修改实例级规格/状态字段；可能影响运行实例，先读回目标与依赖。'])
  }

  if (m === 'POST' && path === '/v2/model-routes') {
    return write('新建模型路由', ['创建对外路由；不会启动/停止模型。新 target 初始 unavailable，待模型 running 后变为 active。'])
  }
  if (m === 'PUT' && /^\/v2\/model-routes\/\{id\}$/.test(path)) {
    return write('更新模型路由', [
      '若请求带 targets：targets 成为完整列表，带 id 的保留、无 id 的新建、未列出的旧目标被删除；会立即改变流量分配。',
      '不带 targets 的字段更新不会删除现有目标；路由名等变更需注意客户端使用。',
    ], 'official-skill')
  }
  if (m === 'DELETE' && /^\/v2\/model-routes\/\{id\}$/.test(path)) {
    return {
      risk: 'destructive',
      label: '破坏性',
      impact: ['删除路由；经该路由的请求会失败/404，不会删除模型实例；不可恢复。删除前应确认没有流量依赖，或先切到新路由。'],
      source: 'local-inferred',
    }
  }
  if (m === 'POST' && /^\/v2\/model-routes\/\{id\}\/add-targets$/.test(path)) {
    return {
      risk: 'high',
      label: '高影响写（整体替换目标）',
      impact: [
        '⚠️ 不是追加：请求 body 是完整目标列表，会替换该路由的全部 targets；未列出的旧目标会被删除（官方 skill v2.3.1）。',
        '新目标初始 unavailable，待模型 running/active 才接流量；若新 target 未 ready，可能立即造成 503/超时。',
        '若只传一个新增 target，原有 target 会被移除；本想小比例灰度却可能变成 100% 切流，造成长时间排队/超时，需要恢复旧目标列表。',
        '当前工具未强制 confirm；写前请先完整读 route targets 并让用户确认最终列表。',
      ],
      source: 'official-skill + implementation',
    }
  }
  if (m === 'POST' && /^\/v2\/model-routes\/\{id\}\/access$/.test(path)) {
    return write('修改路由访问策略', [
      '设置 access_policy 与 principals；提供的 principals 列表会替换全部既有 grants（官方 skill）。',
      '授权过大可能暴露模型，过小会让现有调用方 403/404；先读回当前 access 与调用方。',
    ], 'official-skill')
  }
  if (m === 'PUT' && /^\/v2\/model-route-targets\/\{id\}$/.test(path)) {
    return write('更新单个路由目标', ['修改目标权重/模型等；权重改变会改变分流比例。目标路径使用 target id（不是 route id）。'])
  }
  if (m === 'DELETE' && /^\/v2\/model-route-targets\/\{id\}$/.test(path)) {
    return {
      risk: 'destructive',
      label: '破坏性',
      impact: ['把一个 target 从路由移除；若它是唯一/最后一个 active target，路由会无可用实例（503）。只删目标，不删模型；检查其它目标的权重与可用性再确认。'],
      source: 'local-inferred',
    }
  }
  if (m === 'POST' && /^\/v2\/model-route-targets\/\{id\}\/set-fallback$/.test(path)) {
    return write('设置回退目标', ['改变 route 的 fallback target；影响上游失败时的回退行为，先读回目标。'])
  }

  if (m === 'POST' && path === '/v2/benchmarks') {
    return {
      risk: 'high',
      label: '高影响写（压测）',
      impact: [
        '创建后即启动真实 benchmark：占用目标模型/路由 GPU，可能显著影响线上延迟和并发；是异步任务，不会立刻有结果。',
        '必须给足预算/时长并先征得用户同意；不要在繁忙生产路由上无预算打大流量。',
        '官方 skill：先确定 workload、数据集、seed、load_type；run 完成前不能当性能证据；stop 后可能保留部分结果。',
      ],
      source: 'official-skill',
    }
  }
  if (m === 'PATCH' && path === '/v2/benchmarks/{id}/state') {
    return {
      risk: 'high',
      label: '高影响写（停止压测）',
      impact: ['停止/改变运行中 benchmark 状态；停止可能留下部分结果并清理负载。官方 skill 要求停止前确认，best-effort 校验 run_id 与最终 state。'],
      source: 'official-skill',
    }
  }
  if (m === 'DELETE' && path === '/v2/benchmarks/{id}') {
    return {
      risk: 'destructive',
      label: '破坏性',
      impact: ['删除 benchmark 记录（及其结果/日志等）；不可恢复。删除前确认 benchmarkId、是否有保留价值。'],
      source: 'local-inferred',
    }
  }
  if (m === 'PUT' && path === '/v2/benchmarks/{id}') {
    return write('更新 benchmark 记录', ['修改 benchmark 元数据/状态字段；不是运行中的正常控制入口，先看当前 state 与 API 语义。'])
  }
  if (m === 'POST' && /^\/v2\/benchmarks\/\{id\}\/(metrics|results)$/.test(path)) {
    return write('写入 benchmark 汇总/结果（runner 内部）', ['通常由 benchmark runner 回写；手工修改会污染评测证据，不建议 agent 调用。'])
  }
  if (m === 'POST' && path === '/v2/benchmarks/export') {
    return { risk: 'read', label: '导出压测记录', impact: ['导出 benchmark 数据/报告，只读；可能大响应/文件。'], source: 'local-inferred' }
  }

  if (m === 'POST' && /^\/v2\/model-files\/\{id\}\/reset$/.test(path)) {
    return write('重置模型文件状态', ['可能清理/重建模型文件的下载或分析状态；后续部署可能重新下载/解析。先确认模型是否依赖该文件。'])
  }
  if (/^\/v2\/model-files/.test(path)) {
    return write('维护模型文件登记', ['创建/更新/删除模型文件源；会影响后续部署或下载；删除前检查哪些模型引用它。'])
  }

  if (/^\/v2\/api-keys/.test(path)) {
    return {
      risk: m === 'DELETE' ? 'destructive' : 'high',
      label: m === 'DELETE' ? '破坏性' : '权限/凭据写',
      impact: [
        '创建/修改/删除 API Key：scope 与 allowed_model_names 决定该 key 能访问哪些接口/模型；删除会让使用它的客户端立即 401。',
        '创建响应可能返回明文 API Key；不得回显到对话/日志，交付后请用户妥善保存。',
      ],
      source: 'local-inferred',
    }
  }

  if (/^\/v2\/users/.test(path)) {
    return write('修改用户/角色', ['会改变账号角色、状态或密码；错误赋权/禁用会扩大权限或阻断登录。先读回并确认目标。'])
  }

  if (/^\/v2\/model-providers/.test(path)) {
    if (m === 'POST' && /\/test-|\/get-models/.test(path)) {
      return { risk: 'test', label: '有副作用只读', impact: ['会真实请求外部供应商/上游模型列表或试调用，可能产生费用或限流；不修改本地模型部署。'], source: 'local-inferred' }
    }
    return write('维护模型供应商', ['创建/修改/删除外部供应商配置及凭据；可能影响供应商模型调用与费用。删除前确认引用。'])
  }

  if (/^\/v2\/inference-backends/.test(path)) {
    return write('维护推理后端', ['创建/更新/删除推理后端或版本/YAML；会影响后续模型部署或可用的启动参数，不会自动重启已运行模型。'])
  }

  if (/^\/v2\/clusters/.test(path)) {
    if (m === 'POST' && path === '/v2/clusters') return write('创建集群', ['新增编排集群；影响后续 worker 注册与调度。需要 provider/凭据等前置条件。'])
    return write('修改集群/拓扑/默认集群', ['删除集群、改默认集群、worker pool 或拓扑位置会影响调度范围与所有相关模型；先读回影响。'])
  }
  if (/^\/v2\/workers/.test(path)) {
    if (m === 'DELETE') {
      return { risk: 'destructive', label: '破坏性', impact: ['从集群移除 worker；其中运行中的模型实例可能丢失并被重建/不可用。需确认目标 worker 与空闲状态。'], source: 'local-inferred' }
    }
    return write('注册/更新 worker 或标签', ['新建/更新 worker 配置与标签会影响调度与 GPU 供给；删除 worker 可能使实例中断。'])
  }
  if (/^\/v2\/cloud-credentials/.test(path)) {
    return write('维护云凭据', ['创建/更新/删除云凭据；可能让平台获得云资源访问权限或中断 GPU 实例供应。删除前确认依赖。'])
  }
  if (/^\/v2\/cache-services|\/v2\/cache-service-instances/.test(path)) {
    return write('维护 KV 缓存服务/实例', ['创建/修改/删除缓存服务或实例会影响 PD/KV 传输与缓存命中；可能造成推理失败或性能骤降。先确认没有模型依赖。'])
  }
  if (/^\/v2\/gpu-instance/.test(path)) {
    return write('维护 GPU 实例资源', ['GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。'])
  }
  if (/^\/v2\/ota-sources/.test(path) || path === '/v2/source-probe') {
    return write('维护 OTA 源或触发探测', ['修改/刷新 OTA source 可能改变后台版本/目录数据或触发网络探测；不会直接重启模型，但可能影响后续部署。'])
  }
  if (path.startsWith('/auth/')) {
    return { risk: 'read', label: '认证流程（插件不支持 cookie）', impact: ['交互式登录/登出/密码流程；插件以 API Key 调用，不支持 cookie 会话，通常不要走此端点。'], source: 'local-inferred' }
  }

  if (m === 'DELETE') {
    return {
      risk: 'destructive',
      label: '破坏性',
      impact: ['删除该资源；通常不可恢复，且可能影响依赖它的模型/请求。先 GET 读回目标与依赖、取得用户确认。'],
      source: 'local-inferred',
    }
  }
  if (m === 'PUT' || m === 'PATCH') {
    return write('更新资源', ['保存后可能立即影响后续请求或调度；先读回旧值和目标身份，写后读回验证。'])
  }
  return write('创建/触发动作', ['可能创建资源或触发一次性任务；确认目标、参数、预算/成本，成功后读回实际状态。'])
}

export function apiFamily(path) {
  if (path === '/healthz' || path === '/readyz' || path === '/version' || path === '/openapi.json' || path.startsWith('/docs') || path.startsWith('/auth')) return 'public'
  if (path.startsWith('/v1/') || path.startsWith('/v1-openai/') || path.startsWith('/v2/benchmark-proxy/')) return 'inference'
  return 'management'
}
