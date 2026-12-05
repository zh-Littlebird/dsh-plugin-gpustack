# dsh-plugin-gpustack

把 [GPUStack v2](https://gpustack.ai) 的 `/docs` 运维接口做成 DeepSeek Harness 的 Agent 工具。安装后，模型可以直接盘点集群、部署模型、看实例日志、等就绪、跑推理验收、查用量、管路由/缓存/后端/用户，也能通过通用请求覆盖剩余端点：**23 个工具里 20 个默认注册，结构化覆盖 233 / 271 个 OpenAPI 操作（≈86%）**，其余（benchmark-proxy、认证流程、`/v1-openai` 别名、`images/variations`）走 `gpustack_request`。

- API Key 只存在本机加密文件里（AES-256-GCM），**不进入工具参数、工具结果或会话记录**。
- 所有写操作受 `allowWrites` 开关控制；`delete` 与敏感动作需要显式 `confirm=true`。
- 每次调用都写一行审计日志（不含请求体与查询串）。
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
- 「操作权限」按类别开关，另有写操作总开关；可单独关掉删除、部署、通用接口写等。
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
| `gpustack_logs` | `GET /v2/model-instances/{id}/logs` | 实例日志（text/plain，支持 previous/tail/分段） |
| `gpustack_wait_model` | `GET /v2/models/{id}` 轮询 | 等 running/error，超时返回 timedOut |
| `gpustack_chat` | `/v1/chat/completions` + `completions`/`responses`/`embeddings`/`rerank`/`score`/`images`/`audio` | 推理验收与多模态调用；文件型端点走 multipart，语音落盘 |
| `gpustack_usage` | `summary`/`meta`/`breakdown` + `resource`/`storage`/`gpu-instances` 拆分与导出估算 | 用量汇总、明细与计费核对 |
| `gpustack_benchmark` | `/v2/benchmarks` 全套 + `dashboard`/`export`/`profiles` | 压测：列表、指标、结果、日志、看板、创建（confirm）、停止、删除（confirm） |
| `gpustack_backends` | `/v2/inference-backends` + `runner-override-entries` | 部署前后端与版本（响应里的 `versions` 数组）、自定义后端 YAML |
| `gpustack_routes` | `/v2/model-routes`、`/model-route-targets`、`/access` | 模型路由、目标权重/回退、授权列表 |
| `gpustack_providers` | `/v2/model-providers` 一族 | 外部供应商增删改查、拉模型、试调用 |
| `gpustack_cache` | `/v2/cache-services`、`/cache-providers`、`/cache-service-instances` | KV 缓存服务指标/看板/日志/实例 |
| `gpustack_cluster` | `/v2/clusters`、`/worker-pools`、`/workers`、`/gpu-devices/{id}` | 集群 CRUD、拓扑、注册令牌、节点标签/私钥 |
| `gpustack_access` | `/v2/users`、`/user-directory`、`/api-keys` | 用户/成员关系/API Key（创建删除需 confirm） |
| `gpustack_gpu_instances` | `/v2/gpu-instances`、`types`、`templates`、`ssh-keys`、`volumes` | GPU 实例一族（默认关闭，`tools.gpuInstances=true` 开启） |
| `gpustack_cloud` | `/v2/cloud-credentials` + provider-proxy | 云凭据与厂商 API 代理（默认关闭） |
| `gpustack_admin` | OTA 源、PD 模式、source-probe、模型集、草稿/我的模型、看板、评测 | 平台杂项（默认关闭） |
| `gpustack_request` | 任意端点 | 其余接口的通用通道（写操作需 confirm） |

域工具的写动作默认走 `update` 分类，DELETE 走 `delete`，标注为敏感写（用户/密钥/凭据/后端 YAML）的走 `raw`；删除类与敏感类还要 `confirm=true`。动作清单见每个工具 description 里的 `action=…` 列表。

`gpustack_cache` 的参数约定：`service-logs` / `instance-logs` 的 `tail` 是**末尾行数**（整数或数字字符串，`-1` 不限制），插件会把它作为 `tail` 查询参数发出（如 `tail=100`）；`gpustack_cloud proxy` 的 `tail` 是 **provider-proxy 尾路径**（字符串，可含 `/`）。`instance-logs` / `delete-instance` 可直接传 `id=缓存实例 id`（插件用 `GET /v2/cache-service-instances/{id}` 自动解析所属缓存服务），也可按接口原样传 `id=缓存服务 id` + `subId=缓存实例 id`。

压测规则：创建必须指定目标（`model_instance` 用 `modelId`，`route` 用 `routeName`）并带 `confirm=true`，时长与规模由 `stages`/`totalRequests`/`maxSeconds` 约束；长跑任务用 `action=get` 轮询，不要重复创建。设置页的「基准测试」卡片只是只读视图（列出、停止、删除），发起压测一律由模型通过 `gpustack_benchmark` 完成。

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
- 设置页的 `/gpustack-ui` 接口只接受本机回环请求；写请求还要求页面自定义头与同源 Origin，普通跨站请求无法调用。
- 请求强制同源（不允许 path 指向其他站点）、拒绝跟随重定向，避免 Key 被转发。
- 日志与响应中的 `gpustack_...` 形态字符串、`api_key`/`token`/`password` 等字段会被脱敏。
- `gpustack_request` 的管理写操作受分类权限（`raw` / `delete`）与 `confirm=true` 双重约束；`gpustack_model_action delete` 同样要求确认。
- 审计日志不记录请求体与查询串，避免 prompt、模型规格、token 落盘。

## 开发与测试

```powershell
cd 'dsh-plugin-gpustack'
node tests/run.mjs
```

测试用本地 mock GPUStack 覆盖：路径/URL 规范化、参数校验、20/23 个工具的注册与 schema、域工具动作表（路径占位符/方法/权限）、分类权限（关闭部署/删除/推理/基准测试/更新时对应工具被拒绝）、集群盘点、模型列表/详情与 revisions、部署、更新合并、重启/回滚/删除确认、text/plain 日志、二进制日志下载、等待就绪、推理与多模态模式（embeddings/multipart transcribe/speech 落盘）、用量与资源拆分、压测（列表/详情指标/结果/日志/看板/创建确认/停止/删除确认）、路由 CRUD 与 confirm、通用请求、401 映射与脱敏；设置接口（state/保存/密钥写入/分类权限/连接测试/基准测试列表与停止删除/跨站拒绝）；客户端模块加载、两个插槽注册与首屏渲染。

## 限制

- 二进制落盘只覆盖 `GET /v2/model-instances/{id}/logs/download` 与 speech；其它文件流（模型/用量导出若返回附件）仍用 `gpustack_request` 或 curl。
- multipart 上传只覆盖 `audio/transcriptions` 与 `images/edits`；`/v1/images/variations` 等其它文件型端点走 `gpustack_request` 不可用时用 curl。
- 脚本类压测（自定义数据集、外部 load-test 工具走 `/v2/benchmark-proxy`）不在 typed 工具内；`gpustack_benchmark` 只封装 `/v2/benchmarks` 的服务端压测。
- 看板类端点（`/v2/dashboard`、`/v2/benchmarks/{id}/dashboard` 等）返回 **302 到 Grafana**：`dashboard` 动作会返回 `redirectUrl` 供用户在浏览器打开，插件**不跟随重定向**（避免把 API Key 带到其他站点）；`/v2/dashboard`、`usage`、`usage/stats`、`models/{id}/cache-metrics` 仍是 JSON，直接返回。
- 交互式登录（SAML/OIDC/CAS）与 cookie 会话不支持：插件只用 `X-API-Key`。
- 一个插件实例绑定一个集群（`baseUrl`）；需要多集群时切换 `baseUrl` 或部署多份配置。
- 设置页写入的是 `site.json`；`cordis.patch.yml` 里的同名值作为默认值，环境变量优先级最高。
