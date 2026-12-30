# GPUStack 操作手册（DSH）

做 GPUStack 部署、调参、路由、benchmark、日志排错前，先查操作卡，不要凭记忆猜参数或影响。

## 怎么查

1. `gpustack_manual {action:"index"}` 看 12 个操作域。
2. `gpustack_manual {action:"search", query:"<关键词>"}` 找操作，如“重启模型 影响”“路由 targets”“压测”“PD 角色”。
3. `gpustack_manual {action:"get", id:"<操作 id>"}` 读卡：参数、影响、写入前检查、成功判据、禁区、官方依据。字段很多时加 `view:"full"`。

卡是唯一操作事实源；`gpustack_manual` 覆盖全部 **271 个 OpenAPI 操作 + 8 个工作流卡**。官方技能文件也在本技能目录下：`official/gpustack-model-management/`（v2.3.1 版本，commit 00a1847…）。

## 写操作固定流程

1. **先读回**：GET 目标、相关实例、route targets、当前规格；保存旧值/快照或 `gpustack_model_plan`。
2. **查卡并向用户确认**：说清目标、精确参数/最终列表、影响（重启/不可用/耗时/KV/成本）、回滚方式；有 `confirm` 的工具才填 `confirm=true`。
3. **能预览先预览**：部署用 `POST /v2/model-evaluations`；模型变更优先 `gpustack_model_plan`（只读 diff + 本地快照）；依赖 route targets 的一定读回全部目标。
4. **执行**：只调用卡上的端点/工具；不要用 `gpustack_request` 的 `api` 标签或编码路径绕过权限。
5. **读回验收**：写后读回目标与实例/角色；被要求健康就等所有角色 ready=desired 并做一笔真实推理；**超时/非 JSON/未知结果不要盲重试**。

## 当前操作范围门（AI scope）

设置页的「AI 可以做什么？」会覆盖所有工具（typed、域工具、`gpustack_request`）：`只读` 仅允许纯查询；`日常`（默认）禁止删除/明文密钥读取；`完全开放` 才允许删除。所有模式都禁止 AI 改集群地址。

- 如果 guard 返回“当前 AI 操作范围是…已拒绝”：**立即停止，不要改参数重试，也不要用另一工具或 `gpustack_request` 绕过**。先告诉用户被拒的操作/目标/影响；由用户在设置页切换范围或改用只读方案。`confirm=true` 放不了 scope 门。
- 现有 `allowWrites`/分类权限仍会叠加生效；关闭过分类时同样不要绕过。
- 范围切换后从读回开始重新核对；不能假定上次失败调用没有副作用（超时/未知才需要对账）。

## 必背的官方坑（v2.3.1）

- **`add-targets` 是整体替换**：body 是完整目标列表；未列出的旧 target 会被删。若本想小比例灰度却漏传旧 target，可能直接变成 100% 切流并造成排队/超时。调用前必须读全 targets、保留 id，向用户确认最终集合。
- **`restart` 是整组**：没有 role-only restart；PD 会同时重启 prefill/decode/router，可能持续数分钟不可用（视镜像/缓存而定）+ KV cache 丢失。202/observe；409 时不要重复；`restarting_since` 清空不代表所有角色 ready。
- **`PUT /v2/models/{id}` 不重启**：只保存规格；改 backend_parameters/env/image/run_command 后要再 restart 才生效；不要回放整份 GET；`scaling_schedule` 启用时它控制 replicas。
- **DELETE model 返回 200 null 或 202**：会被 200/空正文/非 JSON 误报；必须等 GET 404 且无实例剩余，不要重复删。删除模型会连 route targets/自动路由一起删。
- **模型行会提前显示 running**：要读 `/v2/model-instances` 与 `role_status`。`gpustack_wait_model` 只保证 state=running；PD 请优先 `gpustack_model_wait`，它按角色/实例/代际判定。
- **不要盲信旧 `gpustack_wait_model`**：可能出现 state=running 但只有部分角色/副本 ready 就返回；超时≠失败。等待前确认实例列表成功；超时先看日志/state。
- **`POST /v2/model-routes/{id}/access` 的 principals 会替换全部授权**；`POST /v2/model-routes` 不会启停模型。
- **模型文件/workers/clusters/cache services 的写操作影响大**：会影响调度/所有相关模型；先读依赖、保存快照并确认。
- **benchmark create 即启动真实负载**：占用 GPU、影响线上；先确认预算/目标/负载；异步等终态并看 validity/完成数；`load_type=concurrency` 的数值是并发流数不是 req/s。
- **日志**：`current`/`previous`/代际要对；默认 tail/过滤可能漏早期错误；maxChars 截断可能丢最新行；errorSummary 曾把 INFO 的 `Available KV cache memory` 误报为 KV 不足。不要把摘要当根因。
- **API Key 明文只返回一次**：写 0600 文件交付，不进对话/日志/审计；不得发到不信任地址。
- **当前工具扇区**：GPUStack API 没有 role-only 重建；模型变更会整组重启。不要把 `rebuildScope=full_group` 的 plan 说成“只重启 decode”。

## 不要做的事

- 不要改 `baseUrl`（会改变后续 API Key 去向）；只在设置页/CLI 由用户操作。
- 不要在 401/403 后猜 key；先查身份权限与 scope。
- 不要只信 HTTP 200 / state=running / 平台推荐 rate / 单条 ERROR。
- 不要把 `gpustack_request` 当首选；能用 typed/工作流就用；长尾查操作卡再用 raw，并先读回写前状态。
- 不要使用编码点/路径穿越（如 `%2e%2e`）或传入别的 `api` 标签绕过权限；那属于越权。

## 官方版本口径

`gpustack_manual {action:"sources"}` 可看官方 OpenAPI 快照（v2.3.1，sha256）、官方 model-management skill（v2.3.1 对应 commit）与 docs 链接。官方 main 已到 2.4，含 2.3.1 没有的字段/接口；本手册没有混用。缺少官方说明的影响均标为经验参考/本地推断，需结合实时读回。
