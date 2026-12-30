# dsh-plugin-gpustack

把 [GPUStack v2](https://gpustack.ai) 的 `/docs` 运维接口做成 DeepSeek Harness 的 Agent 工具，并配上一本**可随用随查的说明书**。安装后，模型可以盘点集群、部署模型、看实例日志、等就绪、跑推理验收、查用量、管路由/缓存/后端/用户，也能通过通用请求覆盖剩余端点。

## 1.4.1：适配 DeepSeek Harness 0.4.0-rc.1（2026-12-28）

- **兼容性版本更新**：包版本和 HTTP `User-Agent` 升至 `1.4.1`；`engines.dsh` 改为 `^0.4.0-rc.1`，`engines.node` 对齐为 `^24.22.3 || >=26.13.1`，Cordis peer 依赖声明为 `>=4.3.0 <5.0.0`。
- **按 DSH 0.4.0-rc.1（Cordis 4.3.0）核对**：所用的 `ctx.tools.register`/`tools.guard`、原生 skill 注册、Client slots/locale 与 `webServer` 路由接口仍未变更；业务接口和插件配置无需迁移。
- **Web 设置接口鉴权加固**：`/gpustack-ui` 路由显式声明 `auth: 'required'`；注册 handler 在调用原处理逻辑前校验 `peer?.principal?.kind === 'owner'`，无 Peer 或非 owner 返回 HTTP 403 结构化错误（`code: FORBIDDEN`、`message: owner access required`），不执行读写或网络探测。已有的本机回环、自定义写头与同源 Origin 防御保持不变。
- **无功能或数据破坏**：工具、skill、权限分类、默认「日常」AI 操作范围、`cordis.patch.yml` 默认值和 `$DSH_HOME/gpustack` 数据格式全部保持；从 1.4.0 升级无需修改现有配置或迁移数据。
- 新增包元数据测试与设置接口 owner-Peer 鉴权回归测试；覆盖缺失/非 owner 的 403 与零副作用、owner 放行，并校验包版本、运行时版本常量、`engines` 与 Cordis peer 声明一致。

> 兼容基线：DeepSeek Harness `0.4.0-rc.1`（`engines.dsh: ^0.4.0-rc.1`）、Cordis `>=4.3.0 <5.0.0`、Node.js `^24.22.3 || >=26.13.1`。

## 1.4.0：说明书优先（2026-12-26）

- **原生 DSH skill `gpustack-manual`** + 工具 **`gpustack_manual`**：`index` 看目录、`search` 搜操作、`get` 读“操作卡”。每条卡直接给出：**参数怎么填、会造成什么影响、先决条件、成功判据、不要做什么、官方依据与版本**。覆盖全部 **271 个 OpenAPI 操作**（OpenAPI v2.3.1 本地快照，sha256 `cbd38fa5…`）和 8 个工作流卡（模型 plan/apply、角色健康等待、日志、benchmark 判读、信任锚配置、raw 投影等）。完整人类版见 [`manual/reference.md`](./manual/reference.md)。
- **官方优先**：随包保存了 GPUStack 官方 v2.3.1 agent skill（commit `00a1847…`，Apache-2.0，见 `manual/official/`）与 OpenAPI；官方没有写清的影响明确标为经验参考/推断，不拿 2.4 的 main 文档冒充 2.3.1。
- **更简单、更安全的 AI 操作范围**：设置页默认只问一个问题——「AI 可以做什么？」三选一：**只读 / 日常（推荐） / 完全开放**。日常可做查询、改配、重启、推理、压测；**默认禁止删除和读取明文密钥**；**所有模式下 AI 都不能修改集群地址/信任锚**。旧的高级权限开关折叠保留，平时不用动。由 DSH 单调 `tools.guard` 对 typed、域工具和 `gpustack_request` 统一生效。
- **修掉 1.3.0 的高影响问题**：2xx JSON `null`（例如成功删除模型）不再被误报“非 JSON”失败；`fields/omit` 接受 JSON 字符串数组并在投影未命中时明确警告；`gpustack_routes action=targets` 传 `id` 会按 `route_id` 过滤；`add-targets` 明确标为**整体替换**并强制 `confirm=true`；`update_model restart=true` 必须同时有 restart 权限；拒绝 `%2e/%2f/%5c` 编码路径绕过；benchmark 的 `concurrency` 不再写成 `req/s`，`metrics` 模式恢复指标展示；日志截断保留末尾最新行；修正 KV cache 误报与 `torchcodec` 噪声；审计不再把工具名当 API Key 打码。
- 详细说明、数据口径与验收用例见 `manual/`、`tests/manual*.test.mjs`、`tests/scope.test.mjs`。旧 1.3.0 的全部 25 个默认工具继续保留（新增 manual 后默认 26，全部域打开 29）。

针对 PD 场景补齐了安全/语义层（1.3.0）：

- **benchmark**：默认紧凑报告先看 `validity.sufficient` 与 `successful/incomplete/errored`，再给平台名义推荐值与明确警示；区分 decode inter-token、time per output token 与 chunk ITL；支持 `action=wait`、`view=compact|full`、profile 默认值自动补全、`warmupPercent/cooldownPercent`。
- **通用请求**：HTTP 成功与 JSON 截断分开汇报；200 截断仍 `ok=true`，并可从已读取前缀恢复 `id/state` 等顶层标量；支持 `fields`/`omit`/`summaryOnly`。
- **日志**：`pattern/grep/literal/level/since/until/lastN/context/maxMatches` 先过滤再返回，并自动摘要 KV cache、OOM、ValueError、Traceback 等关键错误；`gpustack_wait_model` 失败/超时自动附带日志诊断。
- **模型配置事务**：`gpustack_model_plan → gpustack_model_apply_plan → gpustack_model_wait → gpustack_model_rollback`，以及 `gpustack_model_recover_restart`；差异白名单、加密快照、读回核对、新实例代际健康检查、失败只自动回滚一次。当前 GPUStack API 没有 role-only 重建端点，计划会明确标 `rebuildScope=full_group`，不伪装成单角色更新。

- API Key 只存在本机加密文件里（AES-256-GCM），**不进入工具参数、工具结果或会话记录**。
- 所有写操作受 `allowWrites` 开关控制；`delete` 与敏感动作需要显式 `confirm=true`。
- 网关调用写入 `audit.log`（不含请求体与查询串）；工具名不再被脱敏误伤。等待/计划/本地配置与部分失败调用的审计仍在补齐，不能把旧 audit 当完整账本（详见 `manual/` 与tests）。
- 大域工具（GPU 实例、云凭据、平台杂项）默认不注册，按需在 `tools` 配置里开启，以控制工具目录的上下文开销。

## 安装

插件是以 `dsh.bundle.patch` 声明的组合包（bundle），装进当前 profile 即可：

```powershell
# 从 npm 安装
dsh plugin --profile desktop add dsh-plugin-gpustack

# 或先从源码克隆，再按目录安装
git clone https://github.com/zh-Littlebird/dsh-plugin-gpustack
dsh plugin --profile desktop add ./dsh-plugin-gpustack
```

Agent 场景等价写法：调用 `plugin_manager` 的 `install_bundle`，`target` 传包名 `dsh-plugin-gpustack` 或本地目录绝对路径。

安装后 `gpustack_*` 工具在**下一个会话**（或工具表刷新后）可用；设置页与插件行配置页由客户端模块提供，重新加载页面后生效（通常插件状态刷新后即可看到）。重启 Harness 一定生效。

## 配置集群与凭据

**图形界面（推荐）**：打开「设置 → GPUStack」，或在「插件」页里打开 dsh-plugin-gpustack 的配置页。

- 填写集群地址（可粘贴 `/docs` 链接，会自动去掉后缀）与 API Key，点「保存」后立即生效，不需要重启。
- 「测试连接」分项显示 healthz/version、管理接口身份、推理接口模型数。
- 「AI 可以做什么？」三选一：**只读 / 日常（推荐） / 完全开放**。日常禁止删除和明文密钥读取；所有模式都禁止 AI 修改集群地址（信任锚）。
- 「高级权限（可选）」保留旧的操作权限分类与写操作总开关，折叠在页面里；需要临时删模型等操作时把范围改为「完全开放」并在调用前核对对象，不能把 `confirm=true` 当成用户授权。
- 可调整超时与组织 ID。
- 密钥只写入本机加密文件，保存后不再回显。

操作权限分类：

| 分类 | 控制的操作 |
|---|---|
| 部署模型 `deploy` | `gpustack_deploy_model` |
| 修改规格 `update` | `gpustack_update_model`；域工具的普通写动作（POST/PUT/PATCH）默认归此分类 |
| 重启与回滚 `restart` | `gpustack_model_action` 的 restart / rollback / preview-rollback |
| 删除资源 `delete` | 所有 DELETE（含域工具的 delete 动作）与 `gpustack_model_action delete`、`gpustack_request` 的 DELETE |
| 通用接口写操作 `raw` | `gpustack_request` 的 POST / PUT / PATCH；域工具中标注 `scope: raw` 的敏感写（用户/密钥/凭据/后端 YAML） |
| 推理调用 `inference` | `gpustack_chat`（含 embeddings/rerank/transcribe/speech 等模式，占用 GPU） |
| 基准测试 `benchmark` | `gpustack_benchmark` 的 create / stop（压测占用 GPU 时间） |

`allowWrites` 是写操作总开关：关闭后除 `inference` 外的写类别全部拒绝（只读模式），`inference` 仍按自己的开关执行。删除压测走 `delete` 分类。

命令行等价操作（模型不参与、也看不到输入）：

```powershell
cd 'dsh-plugin-gpustack'
node scripts/dsh-gpustack.mjs setup --base-url http://192.0.2.10:31901
node scripts/dsh-gpustack.mjs set --api-key          # 隐藏输入，形如 gpustack_xxx
node scripts/dsh-gpustack.mjs status
node scripts/dsh-gpustack.mjs test                   # 直接探活 /healthz、/version、/v2/users/me
```

优先级：环境变量 > `site.json`（设置页/CLI 写入）> 插件配置（`cordis.patch.yml` 的部署默认值）。

| 变量 | 作用 |
|---|---|
| `GPUSTACK_BASE_URL` | 集群根地址，优先级最高（设置页会显示为不可编辑） |
| `GPUSTACK_API_KEY` | API Key，`secretsBackend=auto` 时优先于文件 |
| `DSH_GPUSTACK_DATA_DIR` | 覆盖数据目录（默认 `$DSH_HOME/gpustack`） |

数据文件：

| 文件 | 内容 |
|---|---|
| `site.json` | 集群地址、写总开关、分类权限、超时、组织 ID（非机密） |
| `credentials.json` + `master.key` | 加密后的 API Key |
| `audit.log` | 调用审计（tool/method/path/status/耗时） |
| `model-plans/*.json.enc` + `model-plans/.key` | 模型配置计划的 AES-256-GCM 加密快照（含 env；密钥 mode 0600） |

## 插件配置（cordis.patch.yml）

这些是部署默认值；设置页保存的值优先于它们。

| 字段 | 默认 | 说明 |
|---|---|---|
| `baseUrl` | `''` | 集群根地址（设置页未配置时使用） |
| `apiKeyEnv` | `GPUSTACK_API_KEY` | 从哪个环境变量读 Key |
| `organizationId` | `''` | 非空时每个请求带 `x-organization-id`（跨组织操作） |
| `secretsBackend` | `auto` | `auto`/`env`/`file`/`none` |
| `timeoutMs` | `60000` | 单请求超时 |
| `maxResponseBytes` | `8388608` | 响应体上限，超出报错而不是截断成坏 JSON |
| `allowWrites` | `true` | 写操作总开关；关闭后五类写操作全部拒绝（只读模式） |
| `permissions` | 全部 `true` | 分类开关：`deploy`/`update`/`restart`/`delete`/`raw`/`inference`/`benchmark`；设置页保存的值优先 |
| `tools` | 见下 | 按能力域注册工具；关闭某域后其工具完全不出现（不占上下文） |
| `audit` | `true` | 是否写审计日志 |
| `debug` | `false` | 打印脱敏后的请求行到 stderr |

`tools` 默认值：`instances`/`backends`/`routes`/`providers`/`cache`/`cluster`/`access` 为 `true`；`gpuInstances`/`cloud`/`admin` 为 `false`（大域，按需开启）。键名写错会直接报配置错误，避免"以为开着其实没注册"。

## 工具

| 工具 | 覆盖的接口 | 用途 |
|---|---|---|
| `gpustack_config` | `site.json` | 查看/设置集群地址（不接收 Key） |
| `gpustack_test` | `/healthz` `/readyz` `/version` `/v2/users/me` `/v1/models` | 连通性与凭据自检，分项返回失败原因 |
| `gpustack_inventory` | `GET /v2/clusters` `/v2/workers` `/v2/gpu-devices` | 集群/节点/GPU 盘点与放置条件 |
| `gpustack_models` | `GET /v2/models`、`/{id}`、`/{id}/instances`；`action=revisions`/`revision`/`delete-revision`/`adapters`/`cache-metrics`/`dashboard`/`export`/`import`/`spanning-roles`/`files`/`file`/`create-file`/`update-file`/`reset-file`/`delete-file` | 模型列表/详情；回滚前查修订号；导入导出、跨角色预览与模型文件维护 |
| `gpustack_deploy_model` | `POST /v2/models` | 部署（ModelCreate 常用字段 + `extra` 高级字段） |
| `gpustack_update_model` | `GET` + `PUT /v2/models/{id}`（+ `restart`） | 改副本/参数/env，报告真正变化的字段 |
| `gpustack_model_action` | `restart` / `rollback` / `rollback-preview` / `DELETE` | 重建、回滚、删除（删除必须 confirm） |
| `gpustack_instances` | `/v2/model-instances` 一族 + `/{id}/logs/download` | 全量实例列表、实例级配置、日志附件下载（落盘） |
| `gpustack_logs` | `GET /v2/model-instances/{id}/logs` | 实例日志（text/plain，支持 previous/tail/分段）；client-side pattern/grep、level、since/until、lastN、context、maxMatches 与 errorSummary |
| `gpustack_wait_model` | `GET /v2/models/{id}` 轮询 | 等 running/error，超时返回 timedOut；失败/超时附带自动日志诊断 diagnostics |
| `gpustack_chat` | `/v1/chat/completions` + `completions`/`responses`/`embeddings`/`rerank`/`score`/`images`/`audio` | 推理验收与多模态调用；文件型端点走 multipart，语音落盘 |
| `gpustack_usage` | `summary`/`meta`/`breakdown` + `resource`/`storage`/`gpu-instances` 拆分与导出估算 | 用量汇总、明细与计费核对 |
| `gpustack_benchmark` | `/v2/benchmarks` 全套 + `dashboard`/`export`/`profiles` | 压测：list/get/metrics/results/wait/compare/logs/create/stop/delete/profiles；compact BenchmarkReport、有效性警示、profile 解析、warmupPercent；旧版操作仍兼容 |
| `gpustack_backends` | `/v2/inference-backends` + `runner-override-entries` | 部署前后端与版本（响应里的 `versions` 数组）、自定义后端 YAML |
| `gpustack_routes` | `/v2/model-routes`、`/model-route-targets`、`/access` | 模型路由、目标权重/回退、授权列表 |
| `gpustack_providers` | `/v2/model-providers` 一族 | 外部供应商增删改查、拉模型、试调用 |
| `gpustack_cache` | `/v2/cache-services`、`/cache-providers`、`/cache-service-instances` | KV 缓存服务指标/看板/日志/实例 |
| `gpustack_cluster` | `/v2/clusters`、`/worker-pools`、`/workers`、`/gpu-devices/{id}` | 集群 CRUD、拓扑、注册令牌、节点标签/私钥 |
| `gpustack_access` | `/v2/users`、`/user-directory`、`/api-keys` | 用户/成员关系/API Key（创建删除需 confirm） |
| `gpustack_gpu_instances` | `/v2/gpu-instances`、`types`、`templates`、`ssh-keys`、`volumes` | GPU 实例一族（默认关闭，`tools.gpuInstances=true` 开启） |
| `gpustack_cloud` | `/v2/cloud-credentials` + provider-proxy | 云凭据与厂商 API 代理（默认关闭） |
| `gpustack_admin` | OTA 源、PD 模式、source-probe、模型集、草稿/我的模型、看板、评测 | 平台杂项（默认关闭） |
| `gpustack_request` | 任意端点 | 其余接口的通用通道；fields/omit/summaryOnly 投影，HTTP 成功与截断分离（写操作需 confirm） |
| `gpustack_model_plan` | 只读 `GET /v2/models/{id}` + 本地加密快照 | 模型配置计划/diff/白名单与角色补丁；action=list/get 可查本机记录 |
| `gpustack_model_apply_plan` | `PUT /v2/models/{id}` + `POST /restart` + 读回 | 应用计划：PUT→读回→可选的整组重建→新实例健康→VERIFIED；失败只自动回滚一次 |
| `gpustack_model_wait` | `GET /v2/models/{id}` + `/instances` | 角色感知健康等待：running、restarting_since 清空、role_status desired=ready、全部目标实例 running |
| `gpustack_model_rollback` | `PUT /v2/models/{id}` + 可选 restart | 按 planId 恢复加密快照字段；验证后模型被再次修改默认拒绝（force 可覆盖） |
| `gpustack_model_recover_restart` | `PUT /v2/models/{id}` (replicas=0→旧值) | 卡住重启/失败实例的受控清退重建：confirm、dryRun、force、等待窗口；不做无限重试 |

域工具的写动作默认走 `update` 分类，DELETE 走 `delete`，标注为敏感写（用户/密钥/凭据/后端 YAML）的走 `raw`；删除类与敏感类还要 `confirm=true`。动作清单见每个工具 description 里的 `action=…` 列表。

`gpustack_cache` 的参数约定：`service-logs` / `instance-logs` 的 `tail` 是**末尾行数**（整数或数字字符串，`-1` 不限制），插件会把它作为 `tail` 查询参数发出（如 `tail=100`）；`gpustack_cloud proxy` 的 `tail` 是 **provider-proxy 尾路径**（字符串，可含 `/`）。`instance-logs` / `delete-instance` 可直接传 `id=缓存实例 id`（插件用 `GET /v2/cache-service-instances/{id}` 自动解析所属缓存服务），也可按接口原样传 `id=缓存服务 id` + `subId=缓存实例 id`。

压测规则：创建必须指定目标（`model_instance` 用 `modelId`，`route` 用 `routeName`）并带 `confirm=true`，时长与规模由 `stages`/`totalRequests`/`maxSeconds` 约束；长跑任务用 `action=wait`（或 `get`）等待，不要重复创建。设置页的「基准测试」卡片是只读视图（列出、停止、删除），发起压测一律由模型通过 `gpustack_benchmark` 完成。

**benchmark 先看有效性再看推荐值**：`get/results/metrics/wait` 返回 `report`（`validity.sufficient`、`validityWarnings`、全网格 `successful/incomplete/errored/...`、`recommendedRateAssessment`、`bestFullyCompletedPoint`、`points`）。server `recommended_rate` 只标为平台名义推荐；`validity=false` 或全网格 incomplete>5% 时首屏给出警示并抑制容量结论。`decodeInterTokenMeanMs` 是 decode-only 每 token 间隔，`timePerOutputTokenMeanMs` 含 TTFT 摊薄，`chunkItlMeanMs/P95Ms/P99Ms/MaxMs` 是流式相邻 chunk 间隔，`singleStreamOutputTokPerSec` 由 decode 间隔计算、`outputTokensPerSecond` 是服务端聚合输出吞吐。

**benchmark wait**：`gpustack_benchmark action=wait benchmarkId=<id> timeoutSec=600 pollIntervalSec=15 returnOn=terminal|firstPoint|stateChange`。超时不是错误（`timedOut=true`，可再次 wait）；返回 `wait.state/progress/latestPoint/completedPoints/validityAlerts`，并有 `state/progress/...` 顶层别名。`stop` 后也会读取并保留已完成 points 与 state_message 原因；取消客户端调用不等于服务端已停止。

**多轮对比**：`gpustack_benchmark action=compare ids=[7,8]` 并排每个 run 的 validity/complete 与代表性点（优先 `bestFullyCompletedPoint`，否则名义 recommended 点），列 TTFT、decode inter-token、time/output-token、chunk ITL mean/P95/P99/Max、single-stream/output tok/s。输入/输出长度、warmup、cooldown、模型、loadType、autoTune、prefixBuckets 不同或任一方 validity=false/未完赛时，`comparison.warnings` 明确标“不能直接横比/排名”，而不是给出误导性唯一排名。`results` 返回行已去掉巨量 `raw_metrics`（需要原始值用 `gpustack_request`）。

**profile 与 warmup**：create 指定非 Custom 的 `profile`（如 `Max Throughput`）时读取 `/v2/benchmark-profiles/default-config`，在不覆盖显式参数的前提下补全 dataset/load_type/autoTune/bounds 等；`requestPreview` 是实际提交体，`notes` 提醒 `autoTune=true` 的 actualStartingLoad=lowerBound、request_rate 只是名义记录值。`warmupPercent:10` / `cooldownPercent:10` 转 API `0.1`；旧 `warmup`/`cooldown` 保持 `<1=比例、>=1=绝对请求数`，所以 `warmup:1` 是一个请求而非 100%；两者同时传或百分比达到 100 会明确报错。若 `totalRequests` 没被服务端转成 stages 的 `max_requests`，结果会警示可能被忽略。

**通用请求截断**：HTTP 2xx 永远保持 `ok=true`；超过 `maxBytes` 时 `truncated=true`，不会再把 200 说成失败。若可读前缀含完整 JSON 顶层标量，`data` 只恢复可确认的 `id/name/state/updated_at` 等（不猜嵌套对象），写响应默认取摘要字段，可用 `fields`/`omit`（支持 `roles[].env` 通配）或 `summaryOnly=true` 主动投影。不要因为截断重放写请求：先用恢复出的 id 查询确认。

**日志先过滤再摘要**：`gpustack_logs modelId=<id> pattern="ValueError|OOM" context=1 level=ERROR lastN=20`；过滤在已读取的 tail 上做，有过滤时默认拉 `tail=5000`（可显式 `-1` 或分段）。`errorSummary` 返回 `hasErrors/errorLineCount/categories/topError/hint`，覆盖 KV cache 不足、shared memory、OOM、Python 异常/EngineDead/connection refused/配置代际不一致等；`matchedLines` 是过滤后总命中数，`context` 默认 1，`maxMatches` 默认 200（优先末尾）。`gpustack_wait_model` 在 error/失败实例/超时时自动附带同一摘要到 `diagnostics`，只给建议，不自动改配置。

**模型配置事务**：先 `gpustack_model_plan modelId=12 patch={...}` 生成只读 diff 与加密快照；`patch` 接受 `replicas/backendParameters/env/...` 等 ModelUpdate 白名单字段和 `roles.decode` 增量操作：`backendParametersSet/Add/Delete`（按 flag）、`envSet/envDelete`、`imageName` 等。未知字段、未知角色、Add 已存在 flag、env Set/Delete 冲突都会在 PUT 前报 `INVALID_ARGS`；同值补丁为 `NOOP`。确认 `rebuildScope`/`restartRequired` 后调用 `gpustack_model_apply_plan planId=... confirm=true`：先检查快照指纹未变（否则 `PLAN_STALE`），整份 PUT→读回→需引擎变更则整组 restart→必须观察到新实例代际且全部目标角色健康→读回核对；等待失败自动回滚一次，仍失败进入 `NEEDS_RECOVERY`，不循环。`gpustack_model_rollback planId=... confirm=true` 可按快照回滚；`gpustack_model_recover_restart modelId=... dryRun=true` 先看证据，确认后用 `replicas=0 → 旧值` 清退卡住 generation。当前 GPUStack API 不支持的 role-only 更新会明确标 `roleOnlySupported=false`、`rebuildScope=full_group`，影响所有角色，绝不伪装仅重建 decode。

注意：`gpustack_models` 的 `state` 参数是 `GET /v2/models` 的**就绪过滤**（`ready`/`not_ready`/`stopped`），不是响应里的模型状态字段；要按 `pending|partial|running|error` 筛选模型，用 `modelState`（在当前返回页内做客户端过滤）。

## 典型流程

**部署并验收**

1. `gpustack_inventory` — 确认 worker ready、卡型与余量。
2. `gpustack_deploy_model` — 提交 `name/source/backend/replicas/...`。
3. `gpustack_wait_model` — 等到 `state=running`（不要凭 200 报成功）。
4. `gpustack_chat` — 用模型名跑一次真实推理。
5. `gpustack_models modelId=<id>` — 核对实例落在预期 worker/GPU。

**排障**

1. `gpustack_models modelId=<id>` — 看 `state`、`state_message`、实例状态。
2. `gpustack_logs modelId=<id>` — 镜像/模型路径/OOM/参数问题的第一现场；重启过就加 `previous=true`。
3. 修复后 `gpustack_model_action action=restart`，再 `gpustack_wait_model`。

**改配置**

`gpustack_update_model` 只更新规格；改 `backendParameters`/`env`/镜像/PD 配置时必须 `restart=true`（或随后单独 restart），否则进程仍跑旧参数。`restart` 是整组重建且非幂等，`restarting_since` 未清空前再次调用返回 409。

**后端参数写法**

`backendParameters` 一个元素写一条完整参数（flag 与值同一项）：

```json
["--quantization ascend","--data-parallel-size 1","--tensor-parallel-size 2","--max-model-len 1048576"]
```

- 逐 token 的写法（`["--quantization","ascend"]`）会在提交前自动合并成 `"--quantization ascend"`；`extra.roles[*].backendParameters`（PD 的 prefill/decode）同样处理。合并不改变启动命令，只是把参数写成部署表单和修订对比里可读的一行一项。
- `gpustack_deploy_model` / `gpustack_update_model` 的结果会回显实际提交的 `backendParameters`，发生合并时附一条 `parameterNote`。
- 值里带空格、引号或换行时（例如内联 chat template），GPUStack 会把一项按空格拆成多个 argv；这类值请改用 `--key=value` 或 `--chat-template=/path/to/chat_template.jinja`。
- GPUStack 本身也接受 `--key=value` 和「参数名、值分两条目」两种形态（[官方说明](https://docs.gpustack.ai/2.3/zh/user-guide/model-deployment-management/)）；插件统一写成一行一项，便于阅读与比对。

## 安全边界

- Key 通过设置页 / 本地 CLI / 环境变量进入进程，工具参数里没有任何接收密钥的字段。
- 设置页的 `/gpustack-ui` 路由显式声明 `auth: 'required'`，并在调用原 handler 前校验 `peer?.principal?.kind === 'owner'`；无 Peer 或非 owner 返回 HTTP 403（`FORBIDDEN`，`owner access required`），不进入读写、审计或网络探测逻辑。处理器继续只接受本机回环请求；写请求还要求页面自定义头与同源 Origin，普通跨站请求无法调用。
- 请求强制同源（不允许 path 指向其他站点）、拒绝跟随重定向，避免 Key 被转发。
- 日志与响应中的 `gpustack_...` 形态字符串、`api_key`/`token`/`password` 等字段会被脱敏。
- 模型计划快照含完整 env，使用独立 AES-256-GCM 密钥加密落盘（`model-plans/.key`，mode 0600）；工具 diff 对 env 只显示 key 与 `***`，不会回显 baseSpec/candidateSpec。
- `gpustack_request` 的管理写操作受分类权限（`raw` / `delete`）与 `confirm=true` 双重约束；`gpustack_model_action delete` 同样要求确认。
- 模型计划 apply/rollback 受 `update`（需要 restart 时也受 `restart`）权限控制并必须 confirm；`recover_restart` 同时受 `update`+`restart` 控制并必须 confirm（诊断用 dryRun 不需要写权限）。
- 审计日志不记录请求体与查询串，避免 prompt、模型规格、token 落盘。

## 开发与测试

```powershell
cd 'dsh-plugin-gpustack'
node tests/run.mjs
```

测试用本地 mock GPUStack 覆盖：路径/URL 规范化、参数校验、26/29 个工具的注册与 schema、域工具动作表（路径占位符/方法/权限）、分类权限（关闭部署/删除/推理/基准测试/更新时对应工具被拒绝）、集群盘点、模型列表/详情与 revisions、部署、更新合并、重启/回滚/删除确认、text/plain 日志、二进制日志下载、等待就绪、推理与多模态模式（embeddings/multipart transcribe/speech 落盘）、用量与资源拆分、压测（列表/详情指标/结果/日志/看板/创建确认/停止/删除确认）、路由 CRUD 与 confirm、通用请求、401 映射与脱敏；设置接口（state/保存/密钥写入/分类权限/连接测试/基准测试列表与停止删除/跨站拒绝、显式 `auth: 'required'`、缺失/非 owner Peer 403 且无文件/审计/网络副作用、owner 放行，以及回环写头与同源 Origin 防御）；客户端模块加载、两个插槽注册与首屏渲染；包版本、运行时版本常量、`engines` 与 Cordis peer 声明一致性。

1.3.0 新增测试另外覆盖：`BenchmarkReport` 对不完整网格的口径（incomplete 计数不混入吞吐探针、validity=false、warnings、平台名义推荐点完成率不足时明确警告、优先完整完成点）、decode inter-token/time-per-output-token/chunk ITL 分列、profile-only 默认补全、warmupPercent 0.1/legacy=1、HTTP 200 大响应截断仍 ok、fields/omit/摘要投影、日志 grep/level/time/context/topError、失败等待自动诊断、模型 plan diff/白名单/冲突/加密存储、apply→readback→新实例健康→verify、失败自动回滚一次、PLAN_STALE、restart 409→NEEDS_RECOVERY、recover restart 的 replicas=0→旧值清退。

## 限制

- 二进制落盘只覆盖 `GET /v2/model-instances/{id}/logs/download` 与 speech；其它文件流（模型/用量导出若返回附件）仍用 `gpustack_request` 或 curl。
- multipart 上传只覆盖 `audio/transcriptions` 与 `images/edits`；`/v1/images/variations` 等其它文件型端点走 `gpustack_request` 不可用时用 curl。
- 脚本类压测（自定义数据集、外部 load-test 工具走 `/v2/benchmark-proxy`）不在 typed 工具内；`gpustack_benchmark` 只封装 `/v2/benchmarks` 的服务端压测。
- **角色级重建依赖 GPUStack 服务端**：当前 v2 API 只有整模型 PUT 与整组 restart，无 role-only 端点；`gpustack_model_plan` 会明确显示 `roleOnlySupported=false / rebuildScope=full_group`，不会承诺未变角色保持端口/实例。要真正做到只重建 decode，需要平台增加 capability/API。
- benchmark profile 默认值来自服务端 `/benchmark-profiles/default-config`；若服务端没有某些字段，插件只对 Max Throughput / Meet Latency SLO 补内建必要默认值。日志过滤仅在已读取的 tail/response 上限内生效；超过 maxResponseBytes 的旧日志需要缩小 tail 或完善服务端过滤/分页。
- 模型计划 apply/rollback 的验证是有限次数（失败自动回滚一次）；仍失败会停在 NEEDS_RECOVERY，由 `gpustack_model_recover_restart` 或人工介入，不会无限重启。计划快照只对同数据目录可用；单集群绑定、无 cookie 登录等限制不变。
- 看板类端点（`/v2/dashboard`、`/v2/benchmarks/{id}/dashboard` 等）返回 **302 到 Grafana**：`dashboard` 动作会返回 `redirectUrl` 供用户在浏览器打开，插件**不跟随重定向**（避免把 API Key 带到其他站点）；`/v2/dashboard`、`usage`、`usage/stats`、`models/{id}/cache-metrics` 仍是 JSON，直接返回。
- 交互式登录（SAML/OIDC/CAS）与 cookie 会话不支持：插件只用 `X-API-Key`。
- 一个插件实例绑定一个集群（`baseUrl`）；需要多集群时切换 `baseUrl` 或部署多份配置。
- 设置页写入的是 `site.json`；`cordis.patch.yml` 里的同名值作为默认值，环境变量优先级最高。
