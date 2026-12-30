# GPUStack 操作手册（完整参考）

> 本文件由 `scripts/build-manual.mjs` 从 `manual/source/openapi-v2.3.1.json`、`manual/overrides.json`、`lib/manual/impact.js` 生成。
> 与模型侧 `gpustack_manual` 共用同一目录；不要手改本文件。

GPUStack 操作手册 · 279 张操作卡（271 API + 8 工作流）
目标版本：GPUStack v2.3.1 · OpenAPI sha256 cbd38fa5e322… · skill commit 00a18479

用法：search 找操作/接口 → get 读参数 + 影响 + 确认要求 → 调用；写前先读回并让用户确认。

操作域：
  inference（推理接口）：40
  other（其他接口）：35
  keys（API Key 与用户）：14
  usage（用量与系统）：21
  workers（集群节点与 GPU）：60
  models（模型）：27
  instances（模型实例）：11
  cache（KV 缓存）：17
  benchmarks（压测）：13
  routes（路由与目标）：12
  backends（后端与供应商）：21
  workflow（任务/工具工作流）：8

也可直接搜：重启、模型参数、路由 targets、压测、日志、PD 角色、rollback、API Key
例：gpustack_manual {action:"search", query:"重启模型 影响"}；{action:"get", id:"POST /v2/models/{id}/restart"}

## 官方来源与许可

- **GPUStack v2.3.1 OpenAPI（服务器 /openapi.json 的本地快照）** — https://docs.gpustack.ai/2.3/。203 paths / 271 operations / 451 schemas；canonical sha256=cbd38fa5e322af3cb2d724738f7e0119ef3b44be3f1207822fb946301b3820de。只有 summary/description/field schema，官方字段说明覆盖有限。（Apache-2.0 (GPUStack project)）
- **GPUStack 官方 Agent skill · model management（v2.3.1 版本）** — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/SKILL.md。commit 00a18479434a120974f29930171e77f82e1d99f2，为 v2.3.1 编写；包含官方流程、参数语义与 gotchas。main 后续版本已漂到 2.4，未混用。（Apache-2.0；随包见 manual/official/LICENSE-APACHE-2.0.txt）
- **GPUStack v2.3 官方文档** — https://docs.gpustack.ai/2.3/。部署、PD、路由、运维与性能指南；API 级影响说明以 OpenAPI/skill 与实现校验为主。

## 操作卡

---

操作 GET /v2/benchmark-proxy/v1/models
标题：List Models
风险：只读

List Models

HTTP：GET /v2/benchmark-proxy/v1/models
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"GET", path:"/v2/benchmark-proxy/v1/models", query:"<按下方 query 参数>"}  · 通用调用

参数：
- categories（query，array<string>，默认 []）: Model categories to filter by.
- with_meta（query，boolean|null）: Include model meta information.

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/benchmark-proxy/v1/chat/completions
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v2/benchmark-proxy/v1/chat/completions
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v2/benchmark-proxy/v1/chat/completions"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/benchmark-proxy/v1/completions
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v2/benchmark-proxy/v1/completions
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v2/benchmark-proxy/v1/completions"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/benchmark-proxy/v1/responses
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v2/benchmark-proxy/v1/responses
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v2/benchmark-proxy/v1/responses"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/benchmark-proxy/v1/embeddings
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v2/benchmark-proxy/v1/embeddings
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v2/benchmark-proxy/v1/embeddings"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/benchmark-proxy/v1/audio/transcriptions
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v2/benchmark-proxy/v1/audio/transcriptions
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v2/benchmark-proxy/v1/audio/transcriptions"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/benchmark-proxy/v1/audio/speech
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v2/benchmark-proxy/v1/audio/speech
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v2/benchmark-proxy/v1/audio/speech"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/benchmark-proxy/v1/images/generations
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v2/benchmark-proxy/v1/images/generations
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v2/benchmark-proxy/v1/images/generations"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/benchmark-proxy/v1/images/edits
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v2/benchmark-proxy/v1/images/edits
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v2/benchmark-proxy/v1/images/edits"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/benchmark-proxy/v1/audio/translations
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v2/benchmark-proxy/v1/audio/translations
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v2/benchmark-proxy/v1/audio/translations"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/benchmark-proxy/v1/images/variations
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v2/benchmark-proxy/v1/images/variations
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v2/benchmark-proxy/v1/images/variations"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/benchmark-proxy/v1/moderations
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v2/benchmark-proxy/v1/moderations
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v2/benchmark-proxy/v1/moderations"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/benchmark-proxy/v1/score
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v2/benchmark-proxy/v1/score
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v2/benchmark-proxy/v1/score"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/benchmark-proxy/v1/videos/sync
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v2/benchmark-proxy/v1/videos/sync
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v2/benchmark-proxy/v1/videos/sync"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/benchmark-proxy/v1/systemone
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v2/benchmark-proxy/v1/systemone
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v2/benchmark-proxy/v1/systemone"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /healthz
标题：Healthz
风险：只读

Healthz

HTTP：GET /healthz
API 面：public｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"public", method:"GET", path:"/healthz"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /readyz
标题：Readyz
风险：只读

Readyz

HTTP：GET /readyz
API 面：public｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"public", method:"GET", path:"/readyz"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /version
标题：Version
风险：只读

Version

HTTP：GET /version
API 面：public｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"public", method:"GET", path:"/version"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /auth/login
标题：Login
风险：认证流程（插件不支持 cookie）

Login

HTTP：POST /auth/login
API 面：public｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"public", method:"POST", path:"/auth/login", body:"<按下方 body 参数>"}  · 通用调用

参数：
  （无请求参数）
  另有 2 个可选 body 字段未展开（username、password）；读全表：action=get + view="full"。

影响：
  - 交互式登录/登出/密码流程；插件以 API Key 调用，不支持 cookie 会话，通常不要走此端点。
  依据：local-inferred
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /auth/logout
标题：Logout
风险：认证流程（插件不支持 cookie）

Logout

HTTP：POST /auth/logout
API 面：public｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"public", method:"POST", path:"/auth/logout"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 交互式登录/登出/密码流程；插件以 API Key 调用，不支持 cookie 会话，通常不要走此端点。
  依据：local-inferred
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /auth/update-password
标题：Update Password
风险：认证流程（插件不支持 cookie）

Update Password

HTTP：POST /auth/update-password
API 面：public｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"public", method:"POST", path:"/auth/update-password", body:"<按下方 body 参数>"}  · 通用调用

参数：
- current_password（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- new_password（body，必填，string）: 官方未说明用途；先读回/用示例确认。

影响：
  - 交互式登录/登出/密码流程；插件以 API Key 调用，不支持 cookie 会话，通常不要走此端点。
  依据：local-inferred
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /auth/config
标题：Get Auth Config
风险：只读

Get Auth Config

HTTP：GET /auth/config
API 面：public｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"public", method:"GET", path:"/auth/config"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /auth/oidc/login
标题：Oidc Login
风险：只读

Oidc Login

HTTP：GET /auth/oidc/login
API 面：public｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"public", method:"GET", path:"/auth/oidc/login"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /auth/oidc/callback
标题：Oidc Callback
风险：只读

Oidc Callback

HTTP：GET /auth/oidc/callback
API 面：public｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"public", method:"GET", path:"/auth/oidc/callback"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /auth/saml/login
标题：Saml Login
风险：只读

Saml Login

HTTP：GET /auth/saml/login
API 面：public｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"public", method:"GET", path:"/auth/saml/login"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /auth/saml/callback
标题：Saml Callback
风险：只读

Saml Callback

HTTP：GET /auth/saml/callback
API 面：public｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"public", method:"GET", path:"/auth/saml/callback"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /auth/saml/callback
标题：Saml Callback
风险：认证流程（插件不支持 cookie）

Saml Callback

HTTP：POST /auth/saml/callback
API 面：public｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"public", method:"POST", path:"/auth/saml/callback"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 交互式登录/登出/密码流程；插件以 API Key 调用，不支持 cookie 会话，通常不要走此端点。
  依据：local-inferred
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /auth/saml/logout/callback
标题：Saml Logout Callback
风险：只读

Saml Logout Callback

HTTP：GET /auth/saml/logout/callback
API 面：public｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"public", method:"GET", path:"/auth/saml/logout/callback"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /auth/saml/logout/callback
标题：Saml Logout Callback
风险：认证流程（插件不支持 cookie）

Saml Logout Callback

HTTP：POST /auth/saml/logout/callback
API 面：public｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"public", method:"POST", path:"/auth/saml/logout/callback"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 交互式登录/登出/密码流程；插件以 API Key 调用，不支持 cookie 会话，通常不要走此端点。
  依据：local-inferred
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /auth/cas/login
标题：Cas Login
风险：只读

Cas Login

HTTP：GET /auth/cas/login
API 面：public｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"public", method:"GET", path:"/auth/cas/login"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /auth/cas/callback
标题：Cas Callback
风险：只读

Cas Callback

HTTP：GET /auth/cas/callback
API 面：public｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"public", method:"GET", path:"/auth/cas/callback"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/users/me
标题：访问 · 当前 Key 的身份
风险：只读

访问 · 当前 Key 的身份（HTTP GET /v2/users/me）

HTTP：GET /v2/users/me
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_access {action:"me"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/users/me"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
  （无请求参数）

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get User Me
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/users/me
标题：访问 · 更新当前用户资料
风险：高影响写

访问 · 更新当前用户资料（HTTP PUT /v2/users/me）

HTTP：PUT /v2/users/me
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_access {action:"update-me"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/users/me", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
  （无请求参数）
  另有 3 个可选 body 字段未展开（full_name、avatar_url、password）；读全表：action=get + view="full"。

影响：
  - 写操作（修改用户/角色）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 会改变账号角色、状态或密码；错误赋权/禁用会扩大权限或阻断登录。先读回并确认目标。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update User Me
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/user-directory
标题：访问 · 用户目录
风险：只读

访问 · 用户目录（HTTP GET /v2/user-directory）

HTTP：GET /v2/user-directory
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_access {action:"directory"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/user-directory", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 30）: 每页条数，默认通常 100（受服务端上限约束）。
- search（query，string）: 搜索关键词。
- scope（query，string）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：List User Directory
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/api-keys
标题：访问 · 列出 API Key（掩码）
风险：只读

访问 · 列出 API Key（掩码）（HTTP GET /v2/api-keys）

HTTP：GET /v2/api-keys
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_access {action:"api-keys"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/api-keys", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- user_id（query，string|null）: Filter by user_id. Admin can use '*' to list all users.
- search（query，string）: 搜索关键词。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Api Keys
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/api-keys
标题：创建 API Key
风险：权限/凭据写

创建一个 GPUStack API Key，并设置 scope、可用模型、过期时间。

HTTP：POST /v2/api-keys
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_access {action:"create-key"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/api-keys", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
  另有 5 个可选 body 字段未展开（allowed_model_names、description、scope、expires_in、custom）；读全表：action=get + view="full"。

影响：
  - 创建后 API Key 立即生效；scope=management 可改平台，inference 仅推理；allowed_model_names 限制可调用模型。
  - 官方 skill：Key 明文只在创建响应返回一次，必须让用户安全保存，绝不贴回对话/日志/审计；丢失只能重建。
  - 创建后该 Key 即可被用于操作，应确认目标 scope 最小权限。
  依据：curated (official skill + implementation)

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

写入前/先决条件：
  - 确认名称、scope 与 allowed_model_names；不要把 management scope 发给只需推理的客户端。

成功判据：
  - 读回 Key 元数据（id/name/scope/allowed_models），确认明文已经本机交付且未进入 messages；测试该 key 的权限边界。

不要这样做：
  - 不要把明文 Key 返回给用户聊天；不要创建无过期/全权限 key 用于长期自动化。

相关：GET /v2/api-keys、DELETE /v2/api-keys/{id}、GET /v1/models

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create Api Key
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；curated; see official links + implementation

---

操作 PUT /v2/api-keys/{id}
标题：访问 · 更新 API Key（scope/模型白名单）
风险：权限/凭据写

访问 · 更新 API Key（scope/模型白名单）（HTTP PUT /v2/api-keys/{id}）

HTTP：PUT /v2/api-keys/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_access {action:"update-key", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/api-keys/{id}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
  另有 3 个可选 body 字段未展开（allowed_model_names、description、scope）；读全表：action=get + view="full"。

影响：
  - 创建/修改/删除 API Key：scope 与 allowed_model_names 决定该 key 能访问哪些接口/模型；删除会让使用它的客户端立即 401。
  - 创建响应可能返回明文 API Key；不得回显到对话/日志，交付后请用户妥善保存。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Api Key
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/api-keys/{id}
标题：访问 · 删除 API Key
风险：破坏性

访问 · 删除 API Key（HTTP DELETE /v2/api-keys/{id}）

HTTP：DELETE /v2/api-keys/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_access {action:"delete-key", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/api-keys/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 创建/修改/删除 API Key：scope 与 allowed_model_names 决定该 key 能访问哪些接口/模型；删除会让使用它的客户端立即 401。
  - 创建响应可能返回明文 API Key；不得回显到对话/日志，交付后请用户妥善保存。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Api Key
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/usage/meta
标题：查看用量维度字典
风险：只读

查看用量维度字典（HTTP GET /v2/usage/meta）

HTTP：GET /v2/usage/meta
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_usage {action:"meta"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/usage/meta", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- scope（query，string，默认 "all"）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Usage Meta
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/usage/breakdown/export/estimate
标题：估算用量导出规模
风险：用量查询/导出（POST 仅承载筛选或导出参数）

估算用量导出规模（HTTP POST /v2/usage/breakdown/export/estimate）

HTTP：POST /v2/usage/breakdown/export/estimate
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_usage {action:"export-estimate"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/usage/breakdown/export/estimate", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- start_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- end_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
  另有 8 个可选 body 字段未展开（format、split、sheets、group_by、filters、scope、granularity、sort_by）；读全表：action=get + view="full"。

影响：
  - 只读统计/导出：不修改模型、路由或计费配置；POST 只是因为参数在请求体里。
  - 导出可能读取大量历史数据并生成大响应/文件；使用时间窗与筛选。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Estimate Usage Breakdown Export
    原文：Row counts for an export the user has not committed to yet. Exists so the UI can say "this will be 183,000 rows" *before* the click, instead of surfacing a failure thirty seconds in. For a multi-table export this replaces one probe request per table.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/usage/breakdown/export
标题：导出用量明细
风险：用量查询/导出（POST 仅承载筛选或导出参数）

导出用量明细（HTTP POST /v2/usage/breakdown/export）

HTTP：POST /v2/usage/breakdown/export
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_usage {action:"export"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/usage/breakdown/export", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- start_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- end_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
  另有 8 个可选 body 字段未展开（format、split、sheets、group_by、filters、scope、granularity、sort_by）；读全表：action=get + view="full"。

影响：
  - 只读统计/导出：不修改模型、路由或计费配置；POST 只是因为参数在请求体里。
  - 导出可能读取大量历史数据并生成大响应/文件；使用时间窗与筛选。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Export Usage Breakdown
    原文：Stream the full filtered result set as a downloadable file.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/usage/breakdown
标题：查询用量明细
风险：用量查询/导出（POST 仅承载筛选或导出参数）

查询用量明细（HTTP POST /v2/usage/breakdown）

HTTP：POST /v2/usage/breakdown
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_usage {action:"breakdown"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/usage/breakdown", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- start_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- end_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- group_by（body，必填，array<string>）: 官方未说明用途；先读回/用示例确认。
  另有 6 个可选 body 字段未展开（filters、scope、granularity、sort_by、page、perPage）；读全表：action=get + view="full"。

影响：
  - 只读统计/导出：不修改模型、路由或计费配置；POST 只是因为参数在请求体里。
  - 导出可能读取大量历史数据并生成大响应/文件；使用时间窗与筛选。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Usage Breakdown
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/usage/resource/breakdown
标题：Resource Breakdown
风险：用量查询/导出（POST 仅承载筛选或导出参数）

Resource Breakdown

HTTP：POST /v2/usage/resource/breakdown
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"POST", path:"/v2/usage/resource/breakdown", body:"<按下方 body 参数>"}  · 通用调用

参数：
- start_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- end_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
  另有 12 个可选 body 字段未展开（scope、group_by、granularity、order_by、descending、creator_ids、instance_ids、volume_ids、organization_ids、user_group_ids、page、perPage）；读全表：action=get + view="full"。

影响：
  - 只读统计/导出：不修改模型、路由或计费配置；POST 只是因为参数在请求体里。
  - 导出可能读取大量历史数据并生成大响应/文件；使用时间窗与筛选。
  依据：local-inferred
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/usage/gpu-instances/breakdown
标题：Gpu Instances Breakdown
风险：用量查询/导出（POST 仅承载筛选或导出参数）

Gpu Instances Breakdown

HTTP：POST /v2/usage/gpu-instances/breakdown
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"POST", path:"/v2/usage/gpu-instances/breakdown", body:"<按下方 body 参数>"}  · 通用调用

参数：
- start_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- end_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
  另有 12 个可选 body 字段未展开（scope、group_by、granularity、order_by、descending、creator_ids、instance_ids、volume_ids、organization_ids、user_group_ids、page、perPage）；读全表：action=get + view="full"。

影响：
  - 只读统计/导出：不修改模型、路由或计费配置；POST 只是因为参数在请求体里。
  - 导出可能读取大量历史数据并生成大响应/文件；使用时间窗与筛选。
  依据：local-inferred
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/usage/storage/breakdown
标题：Storage Breakdown
风险：用量查询/导出（POST 仅承载筛选或导出参数）

Storage Breakdown

HTTP：POST /v2/usage/storage/breakdown
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"POST", path:"/v2/usage/storage/breakdown", body:"<按下方 body 参数>"}  · 通用调用

参数：
- start_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- end_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
  另有 12 个可选 body 字段未展开（scope、group_by、granularity、order_by、descending、creator_ids、instance_ids、volume_ids、organization_ids、user_group_ids、page、perPage）；读全表：action=get + view="full"。

影响：
  - 只读统计/导出：不修改模型、路由或计费配置；POST 只是因为参数在请求体里。
  - 导出可能读取大量历史数据并生成大响应/文件；使用时间窗与筛选。
  依据：local-inferred
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/usage/gpu-instances/breakdown/export
标题：Export Gpu Instances Breakdown
风险：用量查询/导出（POST 仅承载筛选或导出参数）

Export Gpu Instances Breakdown

HTTP：POST /v2/usage/gpu-instances/breakdown/export
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"POST", path:"/v2/usage/gpu-instances/breakdown/export", body:"<按下方 body 参数>"}  · 通用调用

参数：
- start_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- end_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
  另有 15 个可选 body 字段未展开（format、split、sheets、group_by、scope、granularity、order_by、descending、creator_ids、instance_ids、volume_ids、organization_ids …）；读全表：action=get + view="full"。

影响：
  - 只读统计/导出：不修改模型、路由或计费配置；POST 只是因为参数在请求体里。
  - 导出可能读取大量历史数据并生成大响应/文件；使用时间窗与筛选。
  依据：local-inferred
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/usage/gpu-instances/breakdown/export/estimate
标题：Estimate Gpu Instances Breakdown Export
风险：用量查询/导出（POST 仅承载筛选或导出参数）

Estimate Gpu Instances Breakdown Export

HTTP：POST /v2/usage/gpu-instances/breakdown/export/estimate
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"POST", path:"/v2/usage/gpu-instances/breakdown/export/estimate", body:"<按下方 body 参数>"}  · 通用调用

参数：
- start_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- end_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
  另有 15 个可选 body 字段未展开（format、split、sheets、group_by、scope、granularity、order_by、descending、creator_ids、instance_ids、volume_ids、organization_ids …）；读全表：action=get + view="full"。

影响：
  - 只读统计/导出：不修改模型、路由或计费配置；POST 只是因为参数在请求体里。
  - 导出可能读取大量历史数据并生成大响应/文件；使用时间窗与筛选。
  依据：local-inferred
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/usage/storage/breakdown/export
标题：Export Storage Breakdown
风险：用量查询/导出（POST 仅承载筛选或导出参数）

Export Storage Breakdown

HTTP：POST /v2/usage/storage/breakdown/export
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"POST", path:"/v2/usage/storage/breakdown/export", body:"<按下方 body 参数>"}  · 通用调用

参数：
- start_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- end_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
  另有 15 个可选 body 字段未展开（format、split、sheets、group_by、scope、granularity、order_by、descending、creator_ids、instance_ids、volume_ids、organization_ids …）；读全表：action=get + view="full"。

影响：
  - 只读统计/导出：不修改模型、路由或计费配置；POST 只是因为参数在请求体里。
  - 导出可能读取大量历史数据并生成大响应/文件；使用时间窗与筛选。
  依据：local-inferred
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/usage/storage/breakdown/export/estimate
标题：Estimate Storage Breakdown Export
风险：用量查询/导出（POST 仅承载筛选或导出参数）

Estimate Storage Breakdown Export

HTTP：POST /v2/usage/storage/breakdown/export/estimate
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"POST", path:"/v2/usage/storage/breakdown/export/estimate", body:"<按下方 body 参数>"}  · 通用调用

参数：
- start_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- end_date（body，必填，string）: 官方未说明用途；先读回/用示例确认。
  另有 15 个可选 body 字段未展开（format、split、sheets、group_by、scope、granularity、order_by、descending、creator_ids、instance_ids、volume_ids、organization_ids …）；读全表：action=get + view="full"。

影响：
  - 只读统计/导出：不修改模型、路由或计费配置；POST 只是因为参数在请求体里。
  - 导出可能读取大量历史数据并生成大响应/文件；使用时间窗与筛选。
  依据：local-inferred
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/usage/summary
标题：查看用量汇总
风险：只读

查看用量汇总（HTTP GET /v2/usage/summary）

HTTP：GET /v2/usage/summary
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_usage {action:"summary"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/usage/summary", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- start_date（query，必填，string）: 官方未说明；按字段名与响应核对。
- end_date（query，必填，string）: 官方未说明；按字段名与响应核对。
- scope（query，string，默认 "all"）: 官方未说明；按字段名与响应核对。
- creator_ids（query，string|null）: 官方未说明；按字段名与响应核对。
- organization_ids（query，string|null）: 官方未说明；按字段名与响应核对。
- user_group_ids（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Usage Summary
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/usage/resource-events
标题：Resource Events
风险：只读

Resource Events

HTTP：GET /v2/usage/resource-events
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"GET", path:"/v2/usage/resource-events", query:"<按下方 query 参数>"}  · 通用调用

参数：
- start_date（query，string|null）: 官方未说明；按字段名与响应核对。
- end_date（query，string|null）: 官方未说明；按字段名与响应核对。
- resource_type（query，string|null）: 官方未说明；按字段名与响应核对。
- resource_name（query，string|null）: 官方未说明；按字段名与响应核对。
- event_types（query，string|null）: 官方未说明；按字段名与响应核对。
- scope（query，string，默认 "all"）: 官方未说明；按字段名与响应核对。
- creator_ids（query，string|null）: 官方未说明；按字段名与响应核对。
- organization_ids（query，string|null）: 官方未说明；按字段名与响应核对。
- user_group_ids（query，string|null）: 官方未说明；按字段名与响应核对。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 50）: 每页条数，默认通常 100（受服务端上限约束）。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/usage/resource/meta
标题：Resource Meta
风险：只读

Resource Meta

HTTP：GET /v2/usage/resource/meta
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"GET", path:"/v2/usage/resource/meta", query:"<按下方 query 参数>"}  · 通用调用

参数：
- scope（query，string，默认 "all"）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Filter dropdown source for the resource tabs: * ``creators`` — distinct creators (principals) in the caller's scope, union of ``metered_usage`` (metered rollups) and ``resource_events`` (lifecycle log superset). Drives the "filter by user" select on every tab. * ``instances`` / ``volumes`` — distinc

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/my-models
标题：平台 · 当前用户可见模型
风险：只读

平台 · 当前用户可见模型（HTTP GET /v2/my-models）

HTTP：GET /v2/my-models
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_admin {action:"my-models"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/my-models", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- state（query，ModelStateFilterEnum|null）: Filter by model state.
- search（query，string）: 搜索关键词。
- categories（query，array<string>|null）: Filter by categories.
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get My Models
    原文：List the model routes available to the calling user. Non-admin: read the ``non_admin_user_models`` view (one row per user × route × granting-principal) and partition it by the request's ``current_principal_id`` — Personal scope sees only USER/GROUP-mediated grants plus PUBLIC/AUTHED; Org act-as sees

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/my-models/{id}
标题：平台 · 当前用户单个模型
风险：只读

平台 · 当前用户单个模型（HTTP GET /v2/my-models/{id}）

HTTP：GET /v2/my-models/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_admin {action:"my-model", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/my-models/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get My Model
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/clusters
标题：Get Clusters
风险：只读

Get Clusters

HTTP：GET /v2/clusters
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"GET", path:"/v2/clusters", query:"<按下方 query 参数>"}  · 通用调用

参数：
- name（query，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- search（query，string）: 搜索关键词。
- mine（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- gpu_instance_enabled（query，boolean|null）: Filter by GPU-instance enablement (presence of ``k8s_options.gpu_instance_options``). ``true`` keeps only GPU-service clusters (GPU-instance picker); ``false`` keeps only model-deployment clusters (deploy picker). Unset returns every visible cluster.
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：List clusters. Default visibility is "everything the caller can use" — own-Org clusters plus clusters granted via ``cluster_access``. ``mine=true`` restricts to clusters the caller can manage: ownership must match the current principal and the caller must be an Org owner or platform admin. Cluster-s

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/clusters
标题：集群 · 创建集群
风险：高影响写

集群 · 创建集群（HTTP POST /v2/clusters）

HTTP：POST /v2/clusters
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"create"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/clusters", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
  另有 12 个可选 body 字段未展开（description、gateway_endpoint、server_url、system_default_container_registry、worker_config、k8s_options、topology、provider、credential_id、region、owner_principal_id、worker_pools）；读全表：action=get + view="full"。

影响：
  - 写操作（创建集群）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 新增编排集群；影响后续 worker 注册与调度。需要 provider/凭据等前置条件。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create Cluster
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/clusters/{id}
标题：集群 · 集群详情
风险：只读

集群 · 集群详情（HTTP GET /v2/clusters/{id}）

HTTP：GET /v2/clusters/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"get", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/clusters/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Cluster
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/clusters/{id}
标题：集群 · 更新集群
风险：高影响写

集群 · 更新集群（HTTP PUT /v2/clusters/{id}）

HTTP：PUT /v2/clusters/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"update", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/clusters/{id}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
  另有 7 个可选 body 字段未展开（description、gateway_endpoint、server_url、system_default_container_registry、worker_config、k8s_options、topology）；读全表：action=get + view="full"。

影响：
  - 写操作（修改集群/拓扑/默认集群）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 删除集群、改默认集群、worker pool 或拓扑位置会影响调度范围与所有相关模型；先读回影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Cluster
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/clusters/{id}
标题：集群 · 删除集群
风险：高影响写

集群 · 删除集群（HTTP DELETE /v2/clusters/{id}）

HTTP：DELETE /v2/clusters/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"delete", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/clusters/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（修改集群/拓扑/默认集群）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 删除集群、改默认集群、worker pool 或拓扑位置会影响调度范围与所有相关模型；先读回影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Cluster
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/clusters/{id}/set-default
标题：集群 · 设为默认集群
风险：高影响写

集群 · 设为默认集群（HTTP POST /v2/clusters/{id}/set-default）

HTTP：POST /v2/clusters/{id}/set-default
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"set-default", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/clusters/{id}/set-default"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（修改集群/拓扑/默认集群）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 删除集群、改默认集群、worker pool 或拓扑位置会影响调度范围与所有相关模型；先读回影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Set Default Cluster
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/clusters/{id}/worker-pools
标题：集群 · 在集群内创建 worker pool（id=集群 id）
风险：高影响写

集群 · 在集群内创建 worker pool（id=集群 id）（HTTP POST /v2/clusters/{id}/worker-pools）

HTTP：POST /v2/clusters/{id}/worker-pools
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"create-worker-pool", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/clusters/{id}/worker-pools", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- instance_type（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- os_image（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- image_name（body，必填，string）: 镜像名；Custom 后端或覆盖内置镜像；保存后需 restart。
  另有 6 个可选 body 字段未展开（batch_size、replicas、labels、cloud_options、zone、instance_spec）；读全表：action=get + view="full"。

影响：
  - 写操作（修改集群/拓扑/默认集群）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 删除集群、改默认集群、worker pool 或拓扑位置会影响调度范围与所有相关模型；先读回影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create Worker Pool
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/clusters/{id}/registration-token
标题：集群 · 取节点注册令牌
风险：只读

集群 · 取节点注册令牌（HTTP GET /v2/clusters/{id}/registration-token）

HTTP：GET /v2/clusters/{id}/registration-token
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"registration-token", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/clusters/{id}/registration-token"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Registration Token
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/clusters/{id}/manifests
标题：集群 · 集群清单（安装/接入用）
风险：只读

集群 · 集群清单（安装/接入用）（HTTP GET /v2/clusters/{id}/manifests）

HTTP：GET /v2/clusters/{id}/manifests
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"manifests", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/clusters/{id}/manifests", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- runtime（query，array<ManufacturerEnum>|null）: GPU vendor runtimes to include in the manifest. Repeat the parameter for multiple vendors (e.g. ?runtime=nvidia&runtime=ascend). The CPU worker DaemonSet is rendered alongside them unless `disable_cpu_worker` turns it off.
- disable_cpu_worker（query，boolean，默认 false）: Leave the CPU worker DaemonSet out of the manifest. It covers the nodes no GPU runtime claims, so this is what keeps workers off the CPU-only nodes of a cluster that also hosts the control plane. A supported GPU vendor must then be selected, by `runtime` here or by `worker.gpuVendors` in the cluster's `helmValues`; a manifest that would deploy no worker at all is refused.

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Cluster Manifests
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/clusters/{id}/dashboard
标题：集群 · 集群看板（302 到 Grafana，返回地址）
风险：只读

集群 · 集群看板（302 到 Grafana，返回地址）（HTTP GET /v2/clusters/{id}/dashboard）

HTTP：GET /v2/clusters/{id}/dashboard
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"dashboard", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/clusters/{id}/dashboard"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  - 看板端点通常 302 跳转 Grafana；插件只返回 redirectUrl，不跟随重定向。
  依据：official-openapi
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Cluster Dashboard
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；official-openapi

---

操作 GET /v2/clusters/{id}/topology
标题：集群 · 集群拓扑
风险：只读

集群 · 集群拓扑（HTTP GET /v2/clusters/{id}/topology）

HTTP：GET /v2/clusters/{id}/topology
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"topology", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/clusters/{id}/topology"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Cluster Topology
    原文：The saved mapping over the live fleet.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/clusters/{id}/topology/preview
标题：集群 · 拓扑预览
风险：拓扑预览

集群 · 拓扑预览（HTTP POST /v2/clusters/{id}/topology/preview）

HTTP：POST /v2/clusters/{id}/topology/preview
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"topology-preview", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/clusters/{id}/topology/preview"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读预览拓扑布局；不保存位置或修改集群。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Preview Cluster Topology
    原文：The view `body.topology` would produce, without saving it. The Advanced panel's loop is "add a key, see who comes out of the unfilled bucket", and making that a save against a live cluster would turn a keystroke into a commitment. An invalid mapping is a 400, never a stored mistake; a worker missing

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/clusters/{id}/topology/locations
标题：集群 · 保存拓扑位置
风险：高影响写

集群 · 保存拓扑位置（HTTP POST /v2/clusters/{id}/topology/locations）

HTTP：POST /v2/clusters/{id}/topology/locations
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"topology-locations", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/clusters/{id}/topology/locations", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- assignments（body，必填，array<LocationAssignment>）: 官方未说明用途；先读回/用示例确认。

影响：
  - 写操作（修改集群/拓扑/默认集群）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 删除集群、改默认集群、worker pool 或拓扑位置会影响调度范围与所有相关模型；先读回影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Set Cluster Topology Locations
    原文：Set one field on a batch of workers, by writing the field's own key. Effective at once — position is a label, and a label change only affects scheduling from here on; nothing running is moved. Refused only for a field the cluster does not have or a worker outside the cluster: there is no such thing 

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/cloud-credentials
标题：云凭据 · 列出云凭据
风险：只读

云凭据 · 列出云凭据（HTTP GET /v2/cloud-credentials）

HTTP：GET /v2/cloud-credentials
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cloud {action:"list"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/cloud-credentials", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（query，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- search（query，string）: 搜索关键词。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：List
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/cloud-credentials
标题：云凭据 · 创建云凭据
风险：高影响写

云凭据 · 创建云凭据（HTTP POST /v2/cloud-credentials）

HTTP：POST /v2/cloud-credentials
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cloud {action:"create"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/cloud-credentials", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
  另有 6 个可选 body 字段未展开（description、provider、key、options、owner_principal_id、secret）；读全表：action=get + view="full"。

影响：
  - 写操作（维护云凭据）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 创建/更新/删除云凭据；可能让平台获得云资源访问权限或中断 GPU 实例供应。删除前确认依赖。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/cloud-credentials/{id}
标题：云凭据 · 云凭据详情
风险：只读

云凭据 · 云凭据详情（HTTP GET /v2/cloud-credentials/{id}）

HTTP：GET /v2/cloud-credentials/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cloud {action:"get", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/cloud-credentials/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/cloud-credentials/{id}
标题：云凭据 · 更新云凭据
风险：高影响写

云凭据 · 更新云凭据（HTTP PUT /v2/cloud-credentials/{id}）

HTTP：PUT /v2/cloud-credentials/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cloud {action:"update", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/cloud-credentials/{id}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
  另有 6 个可选 body 字段未展开（description、provider、key、options、owner_principal_id、secret）；读全表：action=get + view="full"。

影响：
  - 写操作（维护云凭据）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 创建/更新/删除云凭据；可能让平台获得云资源访问权限或中断 GPU 实例供应。删除前确认依赖。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/cloud-credentials/{id}
标题：云凭据 · 删除云凭据
风险：高影响写

云凭据 · 删除云凭据（HTTP DELETE /v2/cloud-credentials/{id}）

HTTP：DELETE /v2/cloud-credentials/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cloud {action:"delete", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/cloud-credentials/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（维护云凭据）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 创建/更新/删除云凭据；可能让平台获得云资源访问权限或中断 GPU 实例供应。删除前确认依赖。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/cloud-credentials/{id}/provider-proxy/{path}
标题：云凭据 · 代理厂商 API（tail 为尾路径，可含 /）
风险：只读

云凭据 · 代理厂商 API（tail 为尾路径，可含 /）（HTTP GET /v2/cloud-credentials/{id}/provider-proxy/{path}）

HTTP：GET /v2/cloud-credentials/{id}/provider-proxy/{path}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cloud {action:"proxy", id:"<id>", tail:"<tail>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/cloud-credentials/{id}/provider-proxy/{path}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- path（path，必填，string）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Proxy Cluster Provider Api
    原文：To support other provider in the future, use api_route instead of get.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/worker-pools
标题：集群 · 列出 worker pool
风险：只读

集群 · 列出 worker pool（HTTP GET /v2/worker-pools）

HTTP：GET /v2/worker-pools
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"worker-pools"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/worker-pools", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（query，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- search（query，string）: 搜索关键词。
- cluster_id（query，integer）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：List
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/worker-pools/{id}
标题：集群 · worker pool 详情
风险：只读

集群 · worker pool 详情（HTTP GET /v2/worker-pools/{id}）

HTTP：GET /v2/worker-pools/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"worker-pool", subId:"<subId>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/worker-pools/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/worker-pools/{id}
标题：集群 · 更新 worker pool
风险：高影响写

集群 · 更新 worker pool（HTTP PUT /v2/worker-pools/{id}）

HTTP：PUT /v2/worker-pools/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"update-worker-pool", subId:"<subId>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/worker-pools/{id}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
  另有 3 个可选 body 字段未展开（batch_size、replicas、labels）；读全表：action=get + view="full"。

影响：
  - 写操作（更新资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 保存后可能立即影响后续请求或调度；先读回旧值和目标身份，写后读回验证。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/worker-pools/{id}
标题：集群 · 删除 worker pool
风险：破坏性

集群 · 删除 worker pool（HTTP DELETE /v2/worker-pools/{id}）

HTTP：DELETE /v2/worker-pools/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"delete-worker-pool", subId:"<subId>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/worker-pools/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 删除该资源；通常不可恢复，且可能影响依赖它的模型/请求。先 GET 读回目标与依赖、取得用户确认。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/workers
标题：Get Workers
风险：只读

Get Workers

HTTP：GET /v2/workers
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"GET", path:"/v2/workers", query:"<按下方 query 参数>"}  · 通用调用

参数：
- name（query，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- search（query，string）: 搜索关键词。
- uuid（query，string）: 官方未说明；按字段名与响应核对。
- me（query，boolean|null）: 官方未说明；按字段名与响应核对。
- cluster_id（query，integer|null）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。
- label（query，array<string>|null）: Filter by exact, case-sensitive key=value label pairs. Repeat the label parameter to match any value for the same key (OR) and require every different key (AND), for example label=region=beijing&label=region=shanghai&label=env=production. Each key must be non-empty; values may be empty or contain '='. Keys and values are not trimmed. Empty entries are ignored; omit all entries to disable filtering. Any invalid non-empty entry returns HTTP 422.
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/workers
标题：集群 · 注册节点
风险：高影响写

集群 · 注册节点（HTTP POST /v2/workers）

HTTP：POST /v2/workers
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"create-worker"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/workers", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- hostname（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- ip（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- ifname（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- port（body，必填，integer）: 官方未说明用途；先读回/用示例确认。
- status（body，必填，WorkerStatus|null）: 官方未说明用途；先读回/用示例确认。
- worker_uuid（body，必填，string）: 官方未说明用途；先读回/用示例确认。
  另有 12 个可选 body 字段未展开（labels、maintenance、advertise_address、metrics_port、system_reserved、state_message、machine_id、proxy_mode、cluster_id、owner_principal_id、external_id、worker_version）；读全表：action=get + view="full"。

影响：
  - 写操作（注册/更新 worker 或标签）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 新建/更新 worker 配置与标签会影响调度与 GPU 供给；删除 worker 可能使实例中断。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create Worker
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/workers/label-options
标题：集群 · 可用节点标签取值
风险：只读

集群 · 可用节点标签取值（HTTP GET /v2/workers/label-options）

HTTP：GET /v2/workers/label-options
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"label-options"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/workers/label-options", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- cluster_id（query，integer|null）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Worker Label Options
    原文：Return existing label keys and values for the worker filter dropdown. Selecting only labels avoids loading complete worker status and computing resource allocations just to build filter options. Candidates follow worker list visibility and an optional cluster scope, independently of active name or l

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/workers/labels
标题：集群 · 更新节点标签
风险：高影响写

集群 · 更新节点标签（HTTP POST /v2/workers/labels）

HTTP：POST /v2/workers/labels
API 面：management｜响应提示：HTTP 204/400/401/403/404/409/422/500/503；注意 204=成功无正文

调用：
  gpustack_cluster {action:"worker-labels"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/workers/labels", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- worker_ids（body，必填，array<integer>）: 官方未说明用途；先读回/用示例确认。
- labels（body，必填，object）: 官方未说明用途；先读回/用示例确认。

影响：
  - 写操作（注册/更新 worker 或标签）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 新建/更新 worker 配置与标签会影响调度与 GPU 供给；删除 worker 可能使实例中断。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Worker Labels
    原文：Add or overwrite label keys on all targets in one transaction.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/workers/{id}
标题：集群 · 节点详情
风险：只读

集群 · 节点详情（HTTP GET /v2/workers/{id}）

HTTP：GET /v2/workers/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"worker", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/workers/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Worker
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/workers/{id}
标题：集群 · 更新节点（维护态等）
风险：高影响写

集群 · 更新节点（维护态等）（HTTP PUT /v2/workers/{id}）

HTTP：PUT /v2/workers/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"update-worker", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/workers/{id}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
  另有 2 个可选 body 字段未展开（labels、maintenance）；读全表：action=get + view="full"。

影响：
  - 写操作（注册/更新 worker 或标签）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 新建/更新 worker 配置与标签会影响调度与 GPU 供给；删除 worker 可能使实例中断。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Worker
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/workers/{id}
标题：集群 · 删除节点
风险：破坏性

集群 · 删除节点（HTTP DELETE /v2/workers/{id}）

HTTP：DELETE /v2/workers/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"delete-worker", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/workers/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 从集群移除 worker；其中运行中的模型实例可能丢失并被重建/不可用。需确认目标 worker 与空闲状态。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Worker
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/workers/{id}/dashboard
标题：集群 · 节点看板（302 到 Grafana，返回地址）
风险：只读

集群 · 节点看板（302 到 Grafana，返回地址）（HTTP GET /v2/workers/{id}/dashboard）

HTTP：GET /v2/workers/{id}/dashboard
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"worker-dashboard", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/workers/{id}/dashboard"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  - 看板端点通常 302 跳转 Grafana；插件只返回 redirectUrl，不跟随重定向。
  依据：official-openapi
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Worker Dashboard
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；official-openapi

---

操作 GET /v2/workers/{id}/privatekey
标题：集群 · 节点私钥（响应脱敏后返回）
风险：只读

集群 · 节点私钥（响应脱敏后返回）（HTTP GET /v2/workers/{id}/privatekey）

HTTP：GET /v2/workers/{id}/privatekey
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"worker-privatekey", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/workers/{id}/privatekey"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Worker Privatekey
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/models
标题：列出模型
风险：只读

列出模型（HTTP GET /v2/models）

HTTP：GET /v2/models
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_models {action:"list"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/models", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- state（query，ModelStateFilterEnum|null）: Filter by model state.
- search（query，string）: 搜索关键词。
- categories（query，array<string>|null）: Filter by categories.
- cluster_id（query，integer）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。
- backend（query，string|null）: Filter by backend.
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Models
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/models
标题：部署模型
风险：高影响写

创建一个模型部署并交给调度器启动；需要权重来源、集群与后端配置。

HTTP：POST /v2/models
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_deploy_model  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/models", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- source（body，必填，enum(huggingface | model_scope | local_path)，可选 huggingface/model_scope/local_path）: 模型权重来源：huggingface / model_scope / local_path。
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- replicas（body，integer，默认 1）: 期望副本数；0 表示停止；PD 模型中它是 0/1 总开关，角色副本看 roles[].replicas。
- worker_selector（body，object|null，默认 {}）: 按 worker 标签选择放置节点（如 {"gpu":"a100"}）。
- gpu_selector（body，GPUSelector|null）: 按 gpu id/数量选择设备。
- gpu_type_selector（body，GPUTypeSelector|null）: 按 GPU 类型/切片比例选择，如 accelerator_sliced_memory_percentage。
- backend（body，string|null）: 推理后端名：vLLM / SGLang / MindIE / VoxBox / Custom 或已启用的其它后端。
- backend_version（body，string|null）: 后端版本；内置后端不能与 image_name 同时设置。
- backend_parameters（body，array<string>|null）: 按一项完整参数的字符串数组（如 "--max-model-len=32768"）；内置后端拒绝 --port/--api-key/--served-model-name。
- image_name（body，string|null）: 镜像名；Custom 后端或覆盖内置镜像；保存后需 restart。
- run_command（body，string|null）: Custom 后端启动命令，支持 {{model_path}} {{port}} {{model_name}} {{worker_ip}} {{gpu_count}} {{gpu_ids}}。
- env（body，object|null）: 模型容器的环境变量对象；保存后需 restart 才作用于运行实例。
  另有 28 个可选 body 字段未展开（huggingface_repo_id、huggingface_filename、model_scope_model_id、model_scope_file_path、local_path、description、meta、ready_replicas、categories、placement_strategy、cpu_offloading、distributed_inference_across_workers …）；读全表：action=get + view="full"。

影响：
  - 创建模型并开始调度/下载/启动，会占用集群 GPU、拉取权重或镜像；成功后还需要等实例/角色真正 ready 才能用。
  - 官方 skill：创建时必须发送 cluster_id（虽然 schema 标为可选）；模型名或路由名冲突返回 409；创建响应 state 常为 null，不能据此判成功。
  - 模型启动失败或长期 pending 会留下模型/占用资源，需要日志定位或删除；不具备自动回滚。
  - 这是写操作：调用前必须向用户确认集群、模型源、后端、资源/角色与预计冷启动时间。当前工具不强制 confirm。
  依据：curated (official skill + implementation)

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

写入前/先决条件：
  - 确认模型名、权重来源、目标 cluster_id 与可用 worker/GPU；检查 backend/backend_version 与镜像匹配；先看 gpustack_backends 或评估接口，确认不会覆盖已有同名模型。

成功判据：
  - 读回模型 #id 与 role_status；所有目标角色 ready=desired、state=running，并完成一次真实推理（非仅 HTTP 200）。

不要这样做：
  - 不要传给未确认的 local_path / 不存在镜像；不要漏 cluster_id；不要用 create 重试一个未查清的 409/超时创建。

相关：POST /v2/model-evaluations、PUT /v2/models/{id}、POST /v2/models/{id}/restart、gpustack_model_wait

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create Model
    说明：官方 OpenAPI 只有 summary，无 description。
  - GPUStack model-management skill · deploy / gotchas — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/references/gotchas.md
    原文：Always send cluster_id on create. The create response has state: null; decide success from the model instances / role_status, not the create response.
  - GPUStack 官方 model-management skill（v2.3.1） — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/SKILL.md
    说明：影响句来自该版本官方 skill/gotchas。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；curated; see official links + implementation

---

操作 GET /v2/models/adapters
标题：Get Model Adapters
风险：只读

Get Model Adapters

HTTP：GET /v2/models/adapters
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"GET", path:"/v2/models/adapters", query:"<按下方 query 参数>"}  · 通用调用

参数：
- base（query，必填，string）: Base model repo id (e.g. Qwen/Qwen3-8B) for remote HF/ModelScope adapter discovery only.
- q（query，string|null）: Optional keyword (Hugging Face search, ModelScope Search).
- limit（query，integer，默认 40）: Max adapter entries per remote source (HF and ModelScope).

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/models/{id}
标题：查看模型详情
风险：只读

查看模型详情（HTTP GET /v2/models/{id}）

HTTP：GET /v2/models/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_models {action:"get", modelId:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/models/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Model
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/models/{id}
标题：修改模型规格
风险：高影响写

更新模型配置（启动参数、env、镜像、副本、角色等），但不重启现有实例。

HTTP：PUT /v2/models/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_update_model {modelId:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/models/{id}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- source（body，必填，enum(huggingface | model_scope | local_path)，可选 huggingface/model_scope/local_path）: 模型权重来源：huggingface / model_scope / local_path。
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- replicas（body，integer，默认 1）: 期望副本数；0 表示停止；PD 模型中它是 0/1 总开关，角色副本看 roles[].replicas。
- worker_selector（body，object|null，默认 {}）: 按 worker 标签选择放置节点（如 {"gpu":"a100"}）。
- gpu_selector（body，GPUSelector|null）: 按 gpu id/数量选择设备。
- gpu_type_selector（body，GPUTypeSelector|null）: 按 GPU 类型/切片比例选择，如 accelerator_sliced_memory_percentage。
- backend（body，string|null）: 推理后端名：vLLM / SGLang / MindIE / VoxBox / Custom 或已启用的其它后端。
- backend_parameters（body，array<string>|null）: 按一项完整参数的字符串数组（如 "--max-model-len=32768"）；内置后端拒绝 --port/--api-key/--served-model-name。
- image_name（body，string|null）: 镜像名；Custom 后端或覆盖内置镜像；保存后需 restart。
- run_command（body，string|null）: Custom 后端启动命令，支持 {{model_path}} {{port}} {{model_name}} {{worker_ip}} {{gpu_count}} {{gpu_ids}}。
- env（body，object|null）: 模型容器的环境变量对象；保存后需 restart 才作用于运行实例。
- scaling_schedule（body，ScalingSchedule|null）: 定时扩缩容计划对象；enabled=true 时它控制 replicas；发送时需整对象，否则会替换并清掉原规则。
  另有 27 个可选 body 字段未展开（huggingface_repo_id、huggingface_filename、model_scope_model_id、model_scope_file_path、local_path、description、meta、ready_replicas、categories、placement_strategy、cpu_offloading、distributed_inference_across_workers …）；读全表：action=get + view="full"。

影响：
  - 只保存期望配置，不重启现有实例；backend_parameters/env/image_name/run_command 等启动设置必须再执行 restart（或 stop/start）才会作用于运行实例。
  - 官方 skill：PUT 的 name、source 等身份字段必须给；不要回放整份 GET（可能覆盖无关字段或重新启用 schedule）；scaling_schedule.enabled 时 replicas 由计划控制，发送 schedule 对象会整份替换。
  - 保存后配置可能与运行实例不一致（stale）；若配置不合法，下一次 restart 可能失败/无法启动。
  - 这是写操作；当前工具不强制 confirm。修改前保留旧规格快照，改后读回并规划重启窗口。
  依据：curated (official skill + implementation)

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

写入前/先决条件：
  - 先 gpustack_models modelId=ID 读回完整当前规格与 roles；先核对目标实例/角色；修改环境与镜像时先保存 before 快照，并确认变更窗口。

成功判据：
  - PUT 后读回目标字段符合预期；若需生效：执行 restart，然后等所有角色 ready=desired 并完成真实推理；不要只看到旧实例 running 就宣布生效。

不要这样做：
  - 不要把 PUT 200 当新配置已生效；不要不重启就相信 env/镜像/启动参数变更；不要改 PD roles 时忽略 router 固定副本/配套参数。

相关：GET /v2/models/{id}、POST /v2/models/{id}/restart、gpustack_model_plan、gpustack_model_apply_plan

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Model
    说明：官方 OpenAPI 只有 summary，无 description。
  - GPUStack model-management skill · models — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/references/api.md
    原文：Update. name and source are required. Fields left out are mostly kept, but distributed_inference_across_workers is recomputed unless sent. With scaling_schedule enabled, replicas follows the schedule. No PATCH. The model row lags; read the instances.
  - GPUStack 官方 model-management skill（v2.3.1） — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/SKILL.md
    说明：影响句来自该版本官方 skill/gotchas。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；curated; see official links + implementation

---

操作 DELETE /v2/models/{id}
标题：删除模型
风险：破坏性

永久删除模型及其实例、route targets，并可能删除自动创建的路由。

HTTP：DELETE /v2/models/{id}
API 面：management｜响应提示：HTTP 200/202/400/401/403/404/409/422/500/503；注意 202=已接受/异步进行中

调用：
  gpustack_model_action {action:"delete", modelId:"<id>", confirm:true}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/models/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 不可恢复：删除模型及所有实例、route targets；自动创建的路由可能在仍被其它 target 使用时保留，否则删除；单独创建的路由不会自动删除，可能留下空路由。
  - 官方 skill：响应可能是 200 且 body=null，或带 roles 的模型返回 202 等待旧 workload 停止（deleted_at 保留直到完成）；GET 返回 404 且无实例才算真正完成。
  - 删除前应预览受影响的实例和 route targets；若路由仍有其它 target 则把流量留在路由；共享路由的所有 target 都被删后应询问是否删路由。
  - 历史坑：typed 删除曾因把 2xx null 响应误报为“非 JSON 错误”导致无审计和重试 404；现在先读回确认 404/无实例再判断。
  依据：curated (official skill + implementation)

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

写入前/先决条件：
  - 先 GET 模型及所有页 route-targets，列清将失去的唯一 target、自动路由、仍存活的 caller；保存规格快照；确认是否需要先切流到其它模型。

成功判据：
  - GET /v2/models/{id} 返回 404；按 model_id 列实例为空；受影响路由的 targets/ready 状态符合预期；必要时清理残留空路由。

不要这样做：
  - 不要因为 200/null/非 JSON 或超时就直接重复 DELETE；不要删除共享路由而不确认其它 target；不要只删实例而以为模型删了。

相关：GET /v2/models/{id}、GET /v2/model-route-targets、gpustack_model_action、gpustack_model_recover_restart

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Model
    说明：官方 OpenAPI 只有 summary，无 description。
  - GPUStack model-management skill · deletion — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/references/api.md
    原文：Removes instances and route targets, and the auto-created route unless other targets use it. Returns 200 with a null body, or 202 for a model with roles that still has instances, while its workloads stop; GET returns 404 when done.
  - GPUStack 官方 model-management skill（v2.3.1） — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/SKILL.md
    说明：影响句来自该版本官方 skill/gotchas。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；curated; see official links + implementation

---

操作 GET /v2/models/{id}/dashboard
标题：打开模型看板（Grafana 跳转）
风险：只读

打开模型看板（Grafana 跳转）（HTTP GET /v2/models/{id}/dashboard）

HTTP：GET /v2/models/{id}/dashboard
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_models {action:"dashboard", modelId:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/models/{id}/dashboard"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  - 看板端点通常 302 跳转 Grafana；插件只返回 redirectUrl，不跟随重定向。
  依据：official-openapi
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Model Dashboard
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；official-openapi

---

操作 GET /v2/models/{id}/instances
标题：列出模型的实例
风险：只读

列出模型的实例（HTTP GET /v2/models/{id}/instances）

HTTP：GET /v2/models/{id}/instances
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_instances {action:"list", query:{"model_id":"<id>"}}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/models/{id}/instances", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Model Instances
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/models/{id}/cache-metrics
标题：查看模型缓存指标
风险：只读

查看模型缓存指标（HTTP GET /v2/models/{id}/cache-metrics）

HTTP：GET /v2/models/{id}/cache-metrics
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_models {action:"cache-metrics", modelId:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/models/{id}/cache-metrics", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- window（query，string，默认 "1h"）: 相对时间窗，如 1h / 30m。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Model Cache Metrics
    原文：What the shared cache service is doing for this deployment: the engines' own external-cache hit accounting, per instance, over the window. Gated on the deployment's visibility — a caller reading its own deployment's hit rate is not reading the cache service's telemetry, which stays the service owner

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/models/spanning-roles
标题：预览跨角色模型配置
风险：跨角色预览

预览跨角色模型配置（HTTP POST /v2/models/spanning-roles）

HTTP：POST /v2/models/spanning-roles
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_models {action:"spanning-roles"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/models/spanning-roles", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- source（body，必填，enum(huggingface | model_scope | local_path)，可选 huggingface/model_scope/local_path）: 模型权重来源：huggingface / model_scope / local_path。
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
  另有 38 个可选 body 字段未展开（huggingface_repo_id、huggingface_filename、model_scope_model_id、model_scope_file_path、local_path、description、meta、replicas、ready_replicas、categories、placement_strategy、cpu_offloading …）；读全表：action=get + view="full"。

影响：
  - 预览/转换跨角色配置；先读回返回结果，不应把它当作已部署变更。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Preview Spanning Roles
    原文：Answer «will a member of this have to occupy more than one machine». The deploy form's «at least about X% of requests pair on one host» is a FLOOR, and cross-machine members turn it the wrong way round rather than merely loosening it: a member too wide for any machine takes whole machines (the engin

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/models/export
标题：导出模型配置
风险：导出模型配置

导出模型配置（HTTP POST /v2/models/export）

HTTP：POST /v2/models/export
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_models {action:"export"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/models/export", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
  （无请求参数）
  另有 2 个可选 body 字段未展开（ids、cluster_id）；读全表：action=get + view="full"。

影响：
  - 导出模型配置/清单，只读；可能包含 env 等敏感配置，不要整份贴到对话。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Export Models
    原文：Download deployments as a YAML document (``schemas/deployment_document``). POST rather than GET: ``/export`` is a fixed segment inside the ``/{id}`` namespace, and only a different method keeps it independent of route registration order.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/models/import
标题：导入模型配置
风险：高影响写

导入模型配置（HTTP POST /v2/models/import）

HTTP：POST /v2/models/import
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_models {action:"import"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/models/import", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- content（body，必填，string）: 官方未说明用途；先读回/用示例确认。
  另有 4 个可选 body 字段未展开（cluster_id、dry_run、overwrite、replica_overrides）；读全表：action=get + view="full"。

影响：
  - 写操作（导入模型配置）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 可能一次创建/更新多个模型并覆盖既有配置；先备份目标模型并确认导入内容。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Import Models
    原文：Apply a deployment document, or none of it. A dry run always answers with the plan — which entries would be created, which overwritten and how, which are already as the document describes — so the client can show it and ask. Writing is a single transaction. A document lands in one Org: the caller's,

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/models/{id}/restart
标题：重启模型（整组重建）
风险：高影响写（重启）

按当前模型规格重建全部实例；不修改规格，不能只重启某个角色。

HTTP：POST /v2/models/{id}/restart
API 面：management｜响应提示：HTTP 200/202/400/401/403/404/409/422/500/503；注意 202=已接受/异步进行中

调用：
  gpustack_model_action {action:"restart", modelId:"<id>"}  · 推荐；但 wait=false 后返回的状态可能是重启前值，请改用 gpustack_model_wait 验证健康
  gpustack_request {api:"management", method:"POST", path:"/v2/models/{id}/restart"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 替换模型的全部实例（PD 包括 prefill/decode/router），没有 role-only restart；期间可能无法服务，运行中 KV cache 丢失。
  - 官方 skill：通常返回 202 completed:false + observe_url；drain 阶段旧 workload 仍在；轮询至 restarting_since 清空（失败时它可能不消失），并检查每个角色 ready=desired。约 15 分钟内再次 restart 会 409。
  - 经验参考：PD 重启可能持续数分钟不可用（视镜像/缓存/配置而定）；重启后的首个请求可能明显偏慢；未预热前不能当稳态。
  - 当前工具不强制 confirm；且 gpustack_model_action restart wait=false 的即时 state 可能是重启前旧值，必须用 gpustack_model_wait / 实例读回。
  依据：curated (official skill + implementation)

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

写入前/先决条件：
  - 确认是否有必要重启；如果改的是新配置，确认所有规格已保存且无未完成 restart（409）；确认变更窗口、回滚快照与目标模型。

成功判据：
  - restarting_since 清空；state=running；每个角色 desired==ready；所有实例为 running；单独一笔真实推理请求成功（不能只信 HTTP 200）。

不要这样做：
  - 不要为了“刷新”而重启；不要依赖 wait=true 的 state=running；不要重复 POST 造成 409；启动失败时先读 state_message 与 previous 日志，不要盲目再重启。

相关：gpustack_model_wait、GET /v2/model-instances、gpustack_logs、GET /v2/models/{id}

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Restart Model
    原文：Restart all instances on the current deployment configuration. PD deployments persist parent restart and child drain requests in one transaction. Replica convergence retires the old rows only after the managed manifests confirm that every old task stopped. Ordinary deployments delete their instance 
  - GPUStack model-management skill · restart — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/SKILL.md
    原文：Restart replaces every instance; there is no role-specific restart parameter. A 202 restart can still be waiting for old workloads to stop. 409 while previous restart is in flight. The model row can report running before all replicas are ready.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；curated; see official links + implementation

---

操作 GET /v2/model-instances
标题：列出模型实例
风险：只读

列出模型实例（HTTP GET /v2/model-instances）

HTTP：GET /v2/model-instances
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_instances {action:"list"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/model-instances", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（query，integer|null）: 官方未说明；按字段名与响应核对。
- model_id（query，integer|null）: 要压测的模型 ID。
- worker_id（query，integer|null）: 按 worker ID 过滤。
- cluster_id（query，integer|null）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。
- state（query，string|null）: 目标状态；benchmark stop 时为 stopped。
- search（query，string|null）: 搜索关键词。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Model Instances
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/model-instances
标题：实例 · 创建实例（高级用法，通常由模型部署拉起）
风险：高影响写

实例 · 创建实例（高级用法，通常由模型部署拉起）（HTTP POST /v2/model-instances）

HTTP：POST /v2/model-instances
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_instances {action:"create"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/model-instances", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- source（body，必填，enum(huggingface | model_scope | local_path)，可选 huggingface/model_scope/local_path）: 模型权重来源：huggingface / model_scope / local_path。
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- model_name（body，必填，string）: 官方未说明用途；先读回/用示例确认。
  另有 42 个可选 body 字段未展开（huggingface_repo_id、huggingface_filename、model_scope_model_id、model_scope_file_path、local_path、worker_id、worker_name、worker_advertise_address、worker_ip、worker_ifname、pid、port …）；读全表：action=get + view="full"。

影响：
  - 写操作（创建模型实例）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 通常由部署/扩缩容自动创建；手工创建可能影响副本计数与调度，先确认。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create Model Instance
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/model-instances/{id}
标题：查看模型实例详情
风险：只读

查看模型实例详情（HTTP GET /v2/model-instances/{id}）

HTTP：GET /v2/model-instances/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_instances {action:"get", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/model-instances/{id}", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- check_configuration（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Model Instance
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/model-instances/{id}
标题：实例 · 更新实例规格
风险：高影响写

实例 · 更新实例规格（HTTP PUT /v2/model-instances/{id}）

HTTP：PUT /v2/model-instances/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_instances {action:"update", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/model-instances/{id}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- source（body，必填，enum(huggingface | model_scope | local_path)，可选 huggingface/model_scope/local_path）: 模型权重来源：huggingface / model_scope / local_path。
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- model_name（body，必填，string）: 官方未说明用途；先读回/用示例确认。
  另有 43 个可选 body 字段未展开（huggingface_repo_id、huggingface_filename、model_scope_model_id、model_scope_file_path、local_path、worker_id、worker_name、worker_advertise_address、worker_ip、worker_ifname、pid、port …）；读全表：action=get + view="full"。

影响：
  - 写操作（更新模型实例）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 修改实例级规格/状态字段；可能影响运行实例，先读回目标与依赖。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Model Instance
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/model-instances/{id}
标题：删除单个模型实例（会被自动重建）
风险：高影响写（替换实例）

删除一个实例；平台会补一个实例来维持 replicas，不是缩容。

HTTP：DELETE /v2/model-instances/{id}
API 面：management｜响应提示：HTTP 200/202/400/401/403/404/409/422/500/503；注意 202=已接受/异步进行中

调用：
  gpustack_instances {action:"delete", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/model-instances/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 删除后平台会创建替换实例以保持 replicas；PD 返回 202 并在旧 workload 停止后替换；期间可能短时少一个副本/服务降级。
  - 官方 skill：这是换掉一个旧实例，不是永久缩掉副本；模型 stale 时返回 400，应先解决 stale/整组 restart。
  - 不删模型；删除最后一个？系统会尝试重建；不要用它来停止模型。
  依据：curated (official skill + implementation)

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

写入前/先决条件：
  - 先读回实例 id、模型、state、worker 与 role；确认目标是旧实例且知道会重建；若目标只是缩容，请改模型 replicas/roles instead。

成功判据：
  - 等替换实例 running、角色 ready=desired；旧实例不再；真实请求健康。

不要这样做：
  - 不要用删实例做缩容/停模型；不要在模型 stale 时反复删；不要删 PD 的 router/关键唯一角色当维修。

相关：GET /v2/model-instances、POST /v2/models/{id}/restart、PUT /v2/models/{id}

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Model Instance
    说明：官方 OpenAPI 只有 summary，无 description。
  - GPUStack model-management skill · instances — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/references/api.md
    原文：DELETE /v2/model-instances/{id}: A replacement is created to keep replicas. 202 for roles; 400 if model is stale; restart the model instead.
  - GPUStack 官方 model-management skill（v2.3.1） — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/SKILL.md
    说明：影响句来自该版本官方 skill/gotchas。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；curated; see official links + implementation

---

操作 GET /v2/model-instances/{id}/dashboard
标题：实例 · 实例看板（302 到 Grafana，返回地址）
风险：只读

实例 · 实例看板（302 到 Grafana，返回地址）（HTTP GET /v2/model-instances/{id}/dashboard）

HTTP：GET /v2/model-instances/{id}/dashboard
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_instances {action:"dashboard", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/model-instances/{id}/dashboard", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- restart_count（query，string|null）: 官方未说明；按字段名与响应核对。
- dp_rank（query，string|null）: 官方未说明；按字段名与响应核对。
- worker_id（query，string|null）: 按 worker ID 过滤。
- component（query，string|null）: 官方未说明；按字段名与响应核对。
- attempt（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  - 看板端点通常 302 跳转 Grafana；插件只返回 redirectUrl，不跟随重定向。
  依据：official-openapi
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Model Instance Dashboard
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；official-openapi

---

操作 GET /v2/model-instances/{id}/logs
标题：读取模型实例日志
风险：只读

读取容器当前/上一轮日志，可选 tail/previous 等参数。

HTTP：GET /v2/model-instances/{id}/logs
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_logs {instanceId:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/model-instances/{id}/logs", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- worker_id（query，integer|null）: 按 worker ID 过滤。
- container_name（query，string|null）: 官方未说明；按字段名与响应核对。
- source（query，string|null）: 模型权重来源：huggingface / model_scope / local_path。
- tail（query，integer，默认 -1）: Number of lines to read from the end of the log
- follow（query，boolean，默认 false）: Whether to follow the log output
- previous（query，boolean，默认 false）: Whether to fetch logs from the previous restart
- offset（query，integer|null）: First line to return, counted from the start of the log. Cannot be combined with tail or follow.
- limit（query，integer，默认 1000）: How many lines to return from offset

影响：
  - 只读日志正文；不修改实例、不重启。
  - 返回日志可能很大、被 tail 截断或插件输出上限截断；current/previous 要区分。
  - 不要把单条 ERROR 当根因；需结合 state/restarting_since/logs 前后文。
  依据：curated (official skill + implementation)
  当前工具门：无写确认门

写入前/先决条件：
  - 确认 instanceId 属于目标 model 的哪个角色/代际；启动失败先取 previous（上一次运行）与当前日志并核对 state_message。

成功判据：
  - 拿到目标代际日志，看到明确失败根因或 state_message 解释；如果日志为空/截断，改小 tail、过滤关键字或换 previous，而非猜。

不要这样做：
  - 不要将日志中 token/内网地址贴出；不要在未确认代际前把旧日志当当前原因。

相关：GET /v2/model-instances/{id}、gpustack_logs、gpustack_model_wait、gpustack_wait_model

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Serving Logs
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；curated; see official links + implementation

---

操作 GET /v2/model-instances/{id}/logs/download
标题：下载模型实例日志附件
风险：只读

下载模型实例日志附件（HTTP GET /v2/model-instances/{id}/logs/download）

HTTP：GET /v2/model-instances/{id}/logs/download
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_instances {action:"download-logs", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/model-instances/{id}/logs/download", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- worker_id（query，integer|null）: 按 worker ID 过滤。
- source（query，string|null）: 模型权重来源：huggingface / model_scope / local_path。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  - 返回日志文本；日志可能很大、被 tail 限制或被插件输出上限截断；截断/缺轮次不能当成“无错误”。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Download Serving Logs
    原文：Download a model instance's complete current logs as a file. Collects every worker (main + subordinates) and every container per worker (the default main workload plus Ray-style sidecars). A single log stream downloads as a plain-text .log; multiple streams as a flat zip with one file per worker/con

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/model-instances/{id}/log-options
标题：实例 · 可下载的日志选项（容器/轮转文件）
风险：只读

实例 · 可下载的日志选项（容器/轮转文件）（HTTP GET /v2/model-instances/{id}/log-options）

HTTP：GET /v2/model-instances/{id}/log-options
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_instances {action:"log-options", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/model-instances/{id}/log-options"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Model Instance Log Options
    原文：Return per-worker restart_count values that exist on disk for this model instance.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/model-instances/{id}/workload-report
标题：实例 · 上报实例负载（服务端内部接口）
风险：高影响写

实例 · 上报实例负载（服务端内部接口）（HTTP PUT /v2/model-instances/{id}/workload-report）

HTTP：PUT /v2/model-instances/{id}/workload-report
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_instances {action:"workload-report", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/model-instances/{id}/workload-report", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- restart_count（body，必填，integer）: 官方未说明用途；先读回/用示例确认。
  另有 12 个可选 body 字段未展开（workloads、observations、model_config_snapshot、state、state_message、preparation、backend_version、injected_backend_parameters、arguments、gpu_indexes、gpu_addresses、computed_resource_claim）；读全表：action=get + view="full"。

影响：
  - 写操作（更新资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 保存后可能立即影响后续请求或调度；先读回旧值和目标身份，写后读回验证。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Report Model Instance Workloads
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/model-instances/{id}/stop-confirmation
标题：实例 · 确认停止前的检查
风险：停止前检查

实例 · 确认停止前的检查（HTTP POST /v2/model-instances/{id}/stop-confirmation）

HTTP：POST /v2/model-instances/{id}/stop-confirmation
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_instances {action:"stop-confirmation", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/model-instances/{id}/stop-confirmation", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- token（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- restart_count（body，必填，integer）: 官方未说明用途；先读回/用示例确认。

影响：
  - 停止前的确认/检查接口；不应当作已停止，停止仍需其它操作。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Confirm Model Instance Stop
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/model-files
标题：Get Model Files
风险：只读

Get Model Files

HTTP：GET /v2/model-files
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"GET", path:"/v2/model-files", query:"<按下方 query 参数>"}  · 通用调用

参数：
- search（query，string）: 搜索关键词。
- worker_id（query，integer）: 按 worker ID 过滤。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/model-files
标题：Create Model File
风险：高影响写

Create Model File

HTTP：POST /v2/model-files
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"POST", path:"/v2/model-files", body:"<按下方 body 参数>"}  · 通用调用

参数：
- source（body，必填，enum(huggingface | model_scope | local_path)，可选 huggingface/model_scope/local_path）: 模型权重来源：huggingface / model_scope / local_path。
  另有 15 个可选 body 字段未展开（huggingface_repo_id、huggingface_filename、model_scope_model_id、model_scope_file_path、local_path、local_dir、worker_id、cleanup_on_delete、is_lora、base_model、size、download_progress …）；读全表：action=get + view="full"。

影响：
  - 写操作（维护模型文件登记）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 创建/更新/删除模型文件源；会影响后续部署或下载；删除前检查哪些模型引用它。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/model-files/{id}
标题：Get Model File
风险：只读

Get Model File

HTTP：GET /v2/model-files/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"GET", path:"/v2/model-files/{id}"}  · 通用调用

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/model-files/{id}
标题：Update Model File
风险：高影响写

Update Model File

HTTP：PUT /v2/model-files/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"PUT", path:"/v2/model-files/{id}", body:"<按下方 body 参数>"}  · 通用调用

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- source（body，必填，enum(huggingface | model_scope | local_path)，可选 huggingface/model_scope/local_path）: 模型权重来源：huggingface / model_scope / local_path。
  另有 15 个可选 body 字段未展开（huggingface_repo_id、huggingface_filename、model_scope_model_id、model_scope_file_path、local_path、local_dir、worker_id、cleanup_on_delete、is_lora、base_model、size、download_progress …）；读全表：action=get + view="full"。

影响：
  - 写操作（维护模型文件登记）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 创建/更新/删除模型文件源；会影响后续部署或下载；删除前检查哪些模型引用它。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/model-files/{id}
标题：Delete Model File
风险：高影响写

Delete Model File

HTTP：DELETE /v2/model-files/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"DELETE", path:"/v2/model-files/{id}", query:"<按下方 query 参数>"}  · 通用调用

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- cleanup（query，boolean|null）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（维护模型文件登记）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 创建/更新/删除模型文件源；会影响后续部署或下载；删除前检查哪些模型引用它。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/model-files/{id}/reset
标题：Reset Model File
风险：高影响写

Reset Model File

HTTP：POST /v2/model-files/{id}/reset
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"POST", path:"/v2/model-files/{id}/reset"}  · 通用调用

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（重置模型文件状态）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 可能清理/重建模型文件的下载或分析状态；后续部署可能重新下载/解析。先确认模型是否依赖该文件。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/cache-services
标题：缓存 · 列出缓存服务
风险：只读

缓存 · 列出缓存服务（HTTP GET /v2/cache-services）

HTTP：GET /v2/cache-services
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cache {action:"services"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/cache-services", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（query，integer|null）: 官方未说明；按字段名与响应核对。
- cluster_id（query，integer|null）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。
- worker_id（query，integer|null）: 按 worker ID 过滤。
- state（query，CacheServiceStateEnum|null）: 目标状态；benchmark stop 时为 stopped。
- provider_name（query，string|null）: 官方未说明；按字段名与响应核对。
- search（query，string|null）: 搜索关键词。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Cache Services
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/cache-services
标题：缓存 · 创建缓存服务
风险：高影响写

缓存 · 创建缓存服务（HTTP POST /v2/cache-services）

HTTP：POST /v2/cache-services
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cache {action:"create-service"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/cache-services", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- provider_name（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- cluster_id（body，必填，integer）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。
  另有 9 个可选 body 字段未展开（provider_version、worker_id、worker_selector、config、state、state_message、healthy、last_check_at、restart_on_error）；读全表：action=get + view="full"。

影响：
  - 写操作（维护 KV 缓存服务/实例）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 创建/修改/删除缓存服务或实例会影响 PD/KV 传输与缓存命中；可能造成推理失败或性能骤降。先确认没有模型依赖。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create Cache Service
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/cache-services/{id}/instances/{instance_id}
标题：缓存 · 删除缓存实例（id=缓存实例 id，或 id=服务 id + subId=实例 id）
风险：高影响写

缓存 · 删除缓存实例（id=缓存实例 id，或 id=服务 id + subId=实例 id）（HTTP DELETE /v2/cache-services/{id}/instances/{instance_id}）

HTTP：DELETE /v2/cache-services/{id}/instances/{instance_id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cache {action:"delete-instance", id:"<id>", subId:"<subId>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/cache-services/{id}/instances/{instance_id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- instance_id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（维护 KV 缓存服务/实例）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 创建/修改/删除缓存服务或实例会影响 PD/KV 传输与缓存命中；可能造成推理失败或性能骤降。先确认没有模型依赖。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Cache Service Instance
    原文：Delete one instance of the service, leaving siblings untouched. The owning worker tears down the cache server container on the delete event, and the controller immediately recreates a fresh PENDING row for the instance's worker (restart budget included), so deletion doubles as a relaunch from scratc

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/cache-services/{id}/instances
标题：缓存 · 该服务的缓存实例
风险：只读

缓存 · 该服务的缓存实例（HTTP GET /v2/cache-services/{id}/instances）

HTTP：GET /v2/cache-services/{id}/instances
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cache {action:"service-instances", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/cache-services/{id}/instances"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Cache Service Instances Of Service
    原文：The service's instances ordered by worker, for the detail page.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/cache-services/{id}/logs
标题：缓存 · 缓存服务日志（文本，tail=末尾行数）
风险：只读

缓存 · 缓存服务日志（文本，tail=末尾行数）（HTTP GET /v2/cache-services/{id}/logs）

HTTP：GET /v2/cache-services/{id}/logs
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cache {action:"service-logs", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/cache-services/{id}/logs", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- tail（query，integer，默认 -1）: Number of lines to read from the end of the log
- follow（query，boolean，默认 false）: Whether to follow the log output
- previous（query，boolean，默认 false）: Whether to fetch logs from the previous restart
- offset（query，integer|null）: First line to return, counted from the start of the log. Cannot be combined with tail or follow.
- limit（query，integer，默认 1000）: How many lines to return from offset

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  - 返回日志文本；日志可能很大、被 tail 限制或被插件输出上限截断；截断/缺轮次不能当成“无错误”。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Cache Service Logs
    原文：Stream the managed cache server's container logs when the service runs a single instance; multi-instance services must be addressed per instance.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/cache-services/{id}/instances/{instance_id}/logs
标题：缓存 · 缓存实例日志（文本；id=缓存实例 id，或 id=服务 id + subId=实例 id；tail=末尾行数）
风险：只读

缓存 · 缓存实例日志（文本；id=缓存实例 id，或 id=服务 id + subId=实例 id；tail=末尾行数）（HTTP GET /v2/cache-services/{id}/instances/{instance_id}/logs）

HTTP：GET /v2/cache-services/{id}/instances/{instance_id}/logs
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cache {action:"instance-logs", id:"<id>", subId:"<subId>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/cache-services/{id}/instances/{instance_id}/logs", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- instance_id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- tail（query，integer，默认 -1）: Number of lines to read from the end of the log
- follow（query，boolean，默认 false）: Whether to follow the log output
- previous（query，boolean，默认 false）: Whether to fetch logs from the previous restart
- offset（query，integer|null）: First line to return, counted from the start of the log. Cannot be combined with tail or follow.
- limit（query，integer，默认 1000）: How many lines to return from offset

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  - 返回日志文本；日志可能很大、被 tail 限制或被插件输出上限截断；截断/缺轮次不能当成“无错误”。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Cache Service Instance Logs
    原文：Stream one instance's cache server container logs from its worker.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/cache-services/{id}/models
标题：缓存 · 绑定到该缓存服务的模型
风险：只读

缓存 · 绑定到该缓存服务的模型（HTTP GET /v2/cache-services/{id}/models）

HTTP：GET /v2/cache-services/{id}/models
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cache {action:"service-models", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/cache-services/{id}/models"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Cache Service Models
    原文：Model deployments whose shared extended KV cache points at this service, for the service detail page.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/cache-services/{id}/dashboard
标题：缓存 · 缓存服务看板（302 到 Grafana，返回地址）
风险：只读

缓存 · 缓存服务看板（302 到 Grafana，返回地址）（HTTP GET /v2/cache-services/{id}/dashboard）

HTTP：GET /v2/cache-services/{id}/dashboard
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cache {action:"service-dashboard", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/cache-services/{id}/dashboard"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  - 看板端点通常 302 跳转 Grafana；插件只返回 redirectUrl，不跟随重定向。
  依据：official-openapi
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Cache Service Dashboard
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；official-openapi

---

操作 GET /v2/cache-services/{id}/metrics
标题：缓存 · 缓存服务指标
风险：只读

缓存 · 缓存服务指标（HTTP GET /v2/cache-services/{id}/metrics）

HTTP：GET /v2/cache-services/{id}/metrics
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cache {action:"service-metrics", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/cache-services/{id}/metrics", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- window（query，string，默认 "1h"）: 相对时间窗，如 1h / 30m。
- workers（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  - 只读指标/能力；缺失数据不等于 0 利用率；先确认时间窗与 coverage。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Cache Service Metrics
    原文：Chartable semantic metric series for the service, translated from the provider's catalog declaration and queried from the built-in Prometheus with a server-injected service-label selector. The whole router mounts Org-owner-only; the explicit assertion below keeps this telemetry gated on its own, ind

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/cache-services/{id}
标题：缓存 · 缓存服务详情
风险：只读

缓存 · 缓存服务详情（HTTP GET /v2/cache-services/{id}）

HTTP：GET /v2/cache-services/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cache {action:"service", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/cache-services/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Cache Service
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/cache-services/{id}
标题：缓存 · 更新缓存服务
风险：高影响写

缓存 · 更新缓存服务（HTTP PUT /v2/cache-services/{id}）

HTTP：PUT /v2/cache-services/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cache {action:"update-service", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/cache-services/{id}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- provider_name（body，必填，string）: 官方未说明用途；先读回/用示例确认。
- cluster_id（body，必填，integer）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。
  另有 9 个可选 body 字段未展开（provider_version、worker_id、worker_selector、config、state、state_message、healthy、last_check_at、restart_on_error）；读全表：action=get + view="full"。

影响：
  - 写操作（维护 KV 缓存服务/实例）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 创建/修改/删除缓存服务或实例会影响 PD/KV 传输与缓存命中；可能造成推理失败或性能骤降。先确认没有模型依赖。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Cache Service
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/cache-services/{id}
标题：缓存 · 删除缓存服务
风险：高影响写

缓存 · 删除缓存服务（HTTP DELETE /v2/cache-services/{id}）

HTTP：DELETE /v2/cache-services/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cache {action:"delete-service", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/cache-services/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（维护 KV 缓存服务/实例）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 创建/修改/删除缓存服务或实例会影响 PD/KV 传输与缓存命中；可能造成推理失败或性能骤降。先确认没有模型依赖。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Cache Service
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/cache-service-instances
标题：缓存 · 列出全部缓存实例
风险：只读

缓存 · 列出全部缓存实例（HTTP GET /v2/cache-service-instances）

HTTP：GET /v2/cache-service-instances
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cache {action:"instances"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/cache-service-instances", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（query，integer|null）: 官方未说明；按字段名与响应核对。
- cache_service_id（query，integer|null）: 官方未说明；按字段名与响应核对。
- worker_id（query，integer|null）: 按 worker ID 过滤。
- state（query，CacheServiceStateEnum|null）: 目标状态；benchmark stop 时为 stopped。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Cache Service Instances
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/cache-service-instances/{id}
标题：缓存 · 缓存实例详情
风险：只读

缓存 · 缓存实例详情（HTTP GET /v2/cache-service-instances/{id}）

HTTP：GET /v2/cache-service-instances/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cache {action:"instance", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/cache-service-instances/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Cache Service Instance
    原文：One instance by ID. Workers read an instance back through this endpoint whenever their watch-backed cache is not authoritative (e.g. during a stream reconnect), so their state write-backs must not depend on the cache being warm.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/cache-service-instances/{id}
标题：缓存 · 更新缓存实例
风险：高影响写

缓存 · 更新缓存实例（HTTP PUT /v2/cache-service-instances/{id}）

HTTP：PUT /v2/cache-service-instances/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cache {action:"update-instance", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/cache-service-instances/{id}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
  另有 8 个可选 body 字段未展开（ports、port、state、state_message、healthy、last_check_at、restart_count、last_restart_time）；读全表：action=get + view="full"。

影响：
  - 写操作（维护 KV 缓存服务/实例）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 创建/修改/删除缓存服务或实例会影响 PD/KV 传输与缓存命中；可能造成推理失败或性能骤降。先确认没有模型依赖。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Cache Service Instance
    原文：Worker write-back of instance runtime state (ports, state, health, restart bookkeeping). Users act on instances through the parent service's endpoints instead.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/benchmarks
标题：列出 benchmark
风险：只读

列出 benchmark（HTTP GET /v2/benchmarks）

HTTP：GET /v2/benchmarks
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_benchmark {action:"list"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/benchmarks", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- search（query，string）: 搜索关键词。
- state（query，BenchmarkStateEnum|null）: Filter by benchmark state.
- model_name（query，string|null）: Filter by model name.
- gpu_summary（query，string|null）: Filter by GPU summary.
- dataset_name（query，string|null）: Filter by dataset name.
- profile（query，string|null）: Filter by profile.
- load_type（query，BenchmarkLoadTypeEnum|null）: Filter by load type (fixed_rate / concurrency).
- target_mode（query，BenchmarkTargetModeEnum|null）: Filter by target mode (model_instance / route).
- worker_id（query，integer|null）: Filter by the worker that owns the run. Every worker's 3-second state poll sends this; without it each worker reconciles the whole cluster's runs, and a run it does not own looks failed to it because the workload and its result files live on the owning host, so it reports a healthy run as failed.
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Benchmarks
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/benchmarks
标题：创建并启动 benchmark（压测）
风险：高影响写（压测）

按指定负载启动真实压测；会占用目标模型/路由 GPU 且异步产生结果。

HTTP：POST /v2/benchmarks
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_benchmark {action:"create", confirm:true}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/benchmarks", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- profile（body，string|null，默认 "Custom"）: 官方未说明用途；先读回/用示例确认。
- dataset_name（body，string|null）: 压测数据集：Random 或 ShareGPT。
- dataset_input_tokens（body，integer|null）: Random 数据集输入 token 长度。
- dataset_output_tokens（body，integer|null）: Random 数据集输出 token 长度。
- dataset_seed（body，integer|null）: 随机种子；A/B 对比要固定相同种子。
- target_mode（body，enum(model_instance | route)，可选 model_instance/route）: What the load is aimed at: one model instance, or the deployment's entrance.

The two are different measurements, and the difference is not overhead —
it is what the number means.

``instance`` means a MODEL instance, and the word is worth spelling out:
this product also has GPU instances and GPU instance types, and a load
aimed at a machine would be a different measurement again.

``instance`` measures an ENGINE. The load goes straight at a member's own
port, so nothing but the engine is in the path. It is the right mode for
tuning engine parameters. For a group the member is its router (no other
member can answer a whole request); for a plain model it is one replica.

``route`` measures a DEPLOYMENT, through the route clients actually call.
A plain model with four replicas is four replicas here and one replica in
``instance`` mode — which is the whole reason this exists: comparing a
2P2D group against a four-replica deployment is only meaningful when both
sides are driven as deployments.

``route`` puts the server's proxy in the path, and at high rates the
proxy can be the bottleneck rather than the deployment. That is the reason
``instance`` stays the default and stays available for groups.
- model_id（body，integer|null）: 要压测的模型 ID。
- request_rate（body，integer，默认 10）: 所测负载轴上的值：fixed_rate 时是 req/s，concurrency 时是并发流数，不是 req/s。
- total_requests（body，integer|null）: 总请求预算（也可用 max_seconds）。
- max_seconds（body，number|null）: 最长运行时间预算（秒）。
  另有 37 个可选 body 字段未展开（description、dataset_seed_random、dataset_seed_increment、dataset_input_stdev、dataset_input_min、dataset_input_max、dataset_output_stdev、dataset_output_min、dataset_output_max、cluster_id、model_name、model_instance_name …）；读全表：action=get + view="full"。

影响：
  - 创建即启动真实压测：占用目标模型/路由的 GPU 与队列，可能严重影响线上延迟/吞吐；不能在繁忙生产路由上无预算压大流量。
  - 是异步任务：create/200 只代表已入队；必须用 action=wait / get 收敛，确认完成、样本数和 validity，再解读性能。
  - load_type 决定轴：fixed_rate 时 request_rate=req/s；concurrency 时数值是并发流数，不能当 req/s。
  - stop 可能保留部分结果；删除 benchmark 会删记录不可恢复；当前 create/delete 需要 confirm=true，仍不等同于用户授权。
  依据：curated (official skill + implementation)

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

写入前/先决条件：
  - 先明确目标模型/路由、负载（输入/输出长度、共享前缀、并发/rate、warmup/cooldown、seed、预算）；评估是否会影响生产；确认用户批准与停止条件。

成功判据：
  - 等 run completed；核对 sample counts、validity.sufficient 与成功/失败/未完成；不在不完整网格上选“最佳”；用结果文件与正确指标（TTFT、decode inter-token、chunk ITL）解读；需要时做真实推理验收。

不要这样做：
  - 不要把 create 200 当结果；不要在没预算/未与用户确认时打生产；不要把 concurrency 写成 req/s；不要只看推荐 rate 忽略 incomplete。

相关：gpustack_benchmark.wait、gpustack_benchmark.compare、GET /v2/benchmarks/{id}/results、PATCH /v2/benchmarks/{id}/state、gpustack_chat

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create Benchmark
    说明：官方 OpenAPI 只有 summary，无 description。
  - GPUStack model-management skill · benchmarks — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/SKILL.md
    原文：A benchmark must be started and observed to completion before it is evidence. Report the load axis accurately, verify sample counts and validity, and never treat the nominal recommended rate as a stable point when a point is incomplete.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；curated; see official links + implementation

---

操作 GET /v2/benchmarks/{id}
标题：查看 benchmark
风险：只读

查看 benchmark（HTTP GET /v2/benchmarks/{id}）

HTTP：GET /v2/benchmarks/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_benchmark {action:"get", benchmarkId:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/benchmarks/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Benchmark
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/benchmarks/{id}
标题：Update Benchmark
风险：高影响写

Update Benchmark

HTTP：PUT /v2/benchmarks/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"PUT", path:"/v2/benchmarks/{id}", body:"<按下方 body 参数>"}  · 通用调用

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
  另有 1 个可选 body 字段未展开（description）；读全表：action=get + view="full"。

影响：
  - 写操作（更新 benchmark 记录）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 修改 benchmark 元数据/状态字段；不是运行中的正常控制入口，先看当前 state 与 API 语义。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/benchmarks/{id}
标题：删除 benchmark 记录
风险：破坏性

永久删除一条 benchmark 记录及其结果/日志。

HTTP：DELETE /v2/benchmarks/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_benchmark {action:"delete", benchmarkId:"<id>", confirm:true}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/benchmarks/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 不可恢复：删除 benchmark 记录以及关联结果/日志；历史性能证据丢失。
  - 不能误删 baseline/对比组；当前工具要求 confirm=true，删除前仍应核对 benchmarkId+name。
  依据：curated (official skill + implementation)

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

写入前/先决条件：
  - 确认 benchmarkId、name、状态；确认结果已归档或用户明确要清理。

成功判据：
  - GET /v2/benchmarks/{id} 返回 404；结果列表不再有该 run。

不要这样做：
  - 不要用批量/误 id 删除基线；不要在结果尚未采集前删除。

相关：GET /v2/benchmarks、GET /v2/benchmarks/{id}、gpustack_benchmark

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Benchmark
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；curated; see official links + implementation

---

操作 GET /v2/benchmarks/{id}/dashboard
标题：Get Benchmark Dashboard
风险：只读

Get Benchmark Dashboard

HTTP：GET /v2/benchmarks/{id}/dashboard
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"GET", path:"/v2/benchmarks/{id}/dashboard"}  · 通用调用

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  - 看板端点通常 302 跳转 Grafana；插件只返回 redirectUrl，不跟随重定向。
  依据：official-openapi
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Redirect to the dashboard for what this run measured, at the time it ran. The client-side numbers say a run was slow; they cannot say where the time went. Under PD that is three separate places -- the prefill queue, the decode queue, and the KV transfer between them -- and all three are on the PD da

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；official-openapi

---

操作 PATCH /v2/benchmarks/{id}/state
标题：停止/改变 benchmark 状态
风险：高影响写（停止压测）

把运行中的 benchmark 改为停止等目标状态；保留可能的部分结果。

HTTP：PATCH /v2/benchmarks/{id}/state
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_benchmark {action:"stop", benchmarkId:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PATCH", path:"/v2/benchmarks/{id}/state", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- state（body，BenchmarkStateEnum|null）: 目标状态；benchmark stop 时为 stopped。
  另有 7 个可选 body 字段未展开（state_message、pid、progress、peak_rate、slo_met_rate、recommended_rate、validity）；读全表：action=get + view="full"。

影响：
  - 会停止实际压测负载并释放占用；已产生部分结果可保留，不能当完整评测。
  - 官方 skill：停止前确认，使用 run_id/expected state 防停错；stop 是 best-effort 且异步清理，之后仍需查 state/日志。
  依据：curated (official skill + implementation)

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

写入前/先决条件：
  - 读回 benchmark #id、name、state、run_id；确认目标确实是运行中的那一次；确认用户要求停止。

成功判据：
  - 读回 state=stopped（或预期终态）；确认不再有负载/日志持续增长；记录截至停止的样本数。

不要这样做：
  - 不要对已完成/别的 run 盲 PATCH；不要把 stopped 的部分结果拿去跟完整基线横向比较。

相关：POST /v2/benchmarks、GET /v2/benchmarks/{id}、GET /v2/benchmarks/{id}/results、gpustack_benchmark

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Benchmark State
    说明：官方 OpenAPI 只有 summary，无 description。
  - GPUStack 官方 model-management skill（v2.3.1） — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/SKILL.md
    说明：影响句来自该版本官方 skill/gotchas。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；curated; see official links + implementation

---

操作 POST /v2/benchmarks/{id}/metrics
标题：Update Benchmark Metrics
风险：高影响写

Update Benchmark Metrics

HTTP：POST /v2/benchmarks/{id}/metrics
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"POST", path:"/v2/benchmarks/{id}/metrics", body:"<按下方 body 参数>"}  · 通用调用

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
  另有 27 个可选 body 字段未展开（requests_per_second_mean、request_latency_mean、time_per_output_token_mean、inter_token_latency_mean、time_to_first_token_mean、time_to_first_token_p95、inter_token_latency_p95、time_per_output_token_p95、request_latency_p95、time_to_first_token_p99、inter_token_latency_p99、time_per_output_token_p99 …）；读全表：action=get + view="full"。

影响：
  - 写操作（写入 benchmark 汇总/结果（runner 内部））：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 通常由 benchmark runner 回写；手工修改会污染评测证据，不建议 agent 调用。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/benchmarks/{id}/results
标题：读取 benchmark 逐点结果
风险：只读

读取 benchmark 逐点结果（HTTP GET /v2/benchmarks/{id}/results）

HTTP：GET /v2/benchmarks/{id}/results
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_benchmark {action:"results", benchmarkId:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/benchmarks/{id}/results", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- include_raw（query，boolean，默认 true）: Include each point's raw_metrics dump. ON by default because it is not an extra: the detail page reads its percentile charts, per-point duration and early-stop reason straight out of it. Pass false for a caller that only needs the load curve — the column is then left out of the query, which matters because a multi-point grid runs to megabytes and the page re-pulls the whole thing on every partial-sync event.

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Benchmark Results
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/benchmarks/{id}/results
标题：Update Benchmark Results
风险：高影响写

Update Benchmark Results

HTTP：POST /v2/benchmarks/{id}/results
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"POST", path:"/v2/benchmarks/{id}/results", body:"<按下方 body 参数>"}  · 通用调用

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- body（body，必填，array）: 请求体是数组；每项字段：requests_per_second_mean:number|null — Mean requests per second (unit: req/s)；request_latency_mean:number|null — Mean request latency (unit: seconds)；time_per_output_token_mean:number|null — Mean per-output-token time INCLUDING the first token, i.e. guidellm's time_per_output_token (unit: ms). Not the industry TPOT — see inter_token_latency_mean；inter_token_latency_mean:number|null — Mean decode-only time per output token, i.e. guidellm's inter_token_latency and the industry's TPOT (unit: ms)；time_to_first_token_mean:number|null — Mean time to first token (unit: ms)；time_to_first_token_p95:number|null — P95 time to first token (unit: ms)；inter_token_latency_p95:number|null — P95 decode-only time per output token (unit: ms)；time_per_output_token_p95:number|null — P95 per-output-token time including the first token (unit: ms)；request_latency_p95:number|null — P95 request latency (unit: seconds)；time_to_first_token_p99:number|null — P99 time to first token (unit: ms)；inter_token_latency_p99:number|null — P99 decode-only time per output token (unit: ms)；time_per_output_token_p99:number|null — P99 per-output-token time including the first token (unit: ms)；request_latency_p99:number|null — P99 request latency (unit: seconds)；itl_per_chunk_mean:number|null — Mean measured inter-token gap (unit: ms)；itl_per_chunk_p95:number|null — P95 measured inter-token gap (unit: ms)；itl_per_chunk_p99:number|null — P99 measured inter-token gap (unit: ms)；itl_per_chunk_max:number|null — Largest measured inter-token gap (unit: ms)；tokens_per_second_mean:number|null — Mean tokens per second (unit: tok/s)；output_tokens_per_second_mean:number|null — Mean output tokens per second (unit: tok/s)；input_tokens_per_second_mean:number|null — Mean prompt tokens per second (unit: tok/s)；request_concurrency_mean:number|null — Mean request concurrency (unit: number of concurrent requests)；request_concurrency_max:number|null — Max request concurrency (unit: number of concurrent requests)；request_total:integer|null — Total number of requests made；request_successful:integer|null — Total number of successful requests；request_errored:integer|null — Total number of errored requests；request_incomplete:integer|null — Total number of incomplete requests；input_tokens:integer|null — Input Tokens；rate:number|null — Rate；strategy_type:string|null — Strategy Type；sequence:integer — Sequence；raw_metrics:object|null — Raw Metrics

影响：
  - 写操作（写入 benchmark 汇总/结果（runner 内部））：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 通常由 benchmark runner 回写；手工修改会污染评测证据，不建议 agent 调用。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Replace the benchmark's per-point results (one row per (input_tokens, rate) grid cell). Idempotent: existing rows for this benchmark are removed first so a re-run overwrites cleanly. The body is typed (rather than a list of free dicts) so the payload is validated at the boundary and carries only the

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/benchmarks/{id}/logs
标题：读取 benchmark 日志
风险：只读

读取 benchmark 日志（HTTP GET /v2/benchmarks/{id}/logs）

HTTP：GET /v2/benchmarks/{id}/logs
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_benchmark {action:"logs", benchmarkId:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/benchmarks/{id}/logs", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- tail（query，integer，默认 -1）: Number of lines to read from the end of the log
- follow（query，boolean，默认 false）: Whether to follow the log output
- previous（query，boolean，默认 false）: Whether to fetch logs from the previous restart
- offset（query，integer|null）: First line to return, counted from the start of the log. Cannot be combined with tail or follow.
- limit（query，integer，默认 1000）: How many lines to return from offset

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  - 返回日志文本；日志可能很大、被 tail 限制或被插件输出上限截断；截断/缺轮次不能当成“无错误”。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Benchmark Logs
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/benchmarks/export
标题：Export Benchmarks
风险：导出压测记录

Export Benchmarks

HTTP：POST /v2/benchmarks/export
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"POST", path:"/v2/benchmarks/export", body:"<按下方 body 参数>"}  · 通用调用

参数：
- body（body，必填，array）: 请求体是数组

影响：
  - 导出 benchmark 数据/报告，只读；可能大响应/文件。
  依据：local-inferred
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/benchmark-profiles/default-config
标题：查看 benchmark 默认 profile 配置
风险：只读

查看 benchmark 默认 profile 配置（HTTP GET /v2/benchmark-profiles/default-config）

HTTP：GET /v2/benchmark-profiles/default-config
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_benchmark {action:"profiles"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/benchmark-profiles/default-config"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
  （无请求参数）

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Default Profiles Config
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/model-route-targets
标题：路由 · 列出路由目标（传 id 时按 route_id 过滤）
风险：只读

路由 · 列出路由目标（传 id 时按 route_id 过滤）（HTTP GET /v2/model-route-targets）

HTTP：GET /v2/model-route-targets
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_routes {action:"targets"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/model-route-targets", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（query，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- search（query，string）: 搜索关键词。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。
- route_id（query，integer|null）: 按路由 ID 过滤。
- route_name（query，string|null）: target_mode=route 时要压测的路由名。
- model_id（query，integer|null）: 要压测的模型 ID。
- provider_id（query，integer|null）: 外部模型供应商目标（与 model_id 二选一）。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Model Route Targets
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/model-route-targets/{id}
标题：路由 · 更新路由目标（权重/回退）
风险：高影响写

路由 · 更新路由目标（权重/回退）（HTTP PUT /v2/model-route-targets/{id}）

HTTP：PUT /v2/model-route-targets/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_routes {action:"update-target", subId:"<subId>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/model-route-targets/{id}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
  另有 6 个可选 body 字段未展开（overridden_model_name、weight、model_id、provider_id、max_running_requests、plugins）；读全表：action=get + view="full"。

影响：
  - 写操作（更新单个路由目标）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 修改目标权重/模型等；权重改变会改变分流比例。目标路径使用 target id（不是 route id）。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Model Route Target
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/model-route-targets/{id}
标题：移除单个路由目标
风险：破坏性

从路由移除一个 target；不是删除模型。

HTTP：DELETE /v2/model-route-targets/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_routes {action:"delete-target", subId:"<subId>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/model-route-targets/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 被删 target 不再接该路由流量；若它是唯一 active target，路由会 503。
  - 不删模型实例；权重/可用 target 变化会改变分流；不可恢复 target 配置（重建需重新指定模型/权重）。
  依据：curated (official skill + implementation)

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

写入前/先决条件：
  - 先 GET targets 确认是 target id、不是 model id；检查其它 active targets 与权重；确认需要保留的目标。

成功判据：
  - GET route targets 确认目标已移除、至少一个 active target 仍可用；实际路由请求成功。

不要这样做：
  - 不要把它当“缩容模型”；不要删最后一个可用 target。

相关：POST /v2/model-routes/{id}/add-targets、GET /v2/model-route-targets、PUT /v2/model-route-targets/{id}

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Model Route Target
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；curated; see official links + implementation

---

操作 POST /v2/model-route-targets/{id}/set-fallback
标题：路由 · 设为回退目标
风险：高影响写

路由 · 设为回退目标（HTTP POST /v2/model-route-targets/{id}/set-fallback）

HTTP：POST /v2/model-route-targets/{id}/set-fallback
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_routes {action:"set-fallback", subId:"<subId>"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/model-route-targets/{id}/set-fallback", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
  另有 1 个可选 body 字段未展开（fallback_status_codes）；读全表：action=get + view="full"。

影响：
  - 写操作（设置回退目标）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 改变 route 的 fallback target；影响上游失败时的回退行为，先读回目标。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Set Fallback Target
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/gpu-instance-persistent-volume-types
标题：GPU实例 · 列出持久卷类型
风险：只读

GPU实例 · 列出持久卷类型（HTTP GET /v2/gpu-instance-persistent-volume-types）

HTTP：GET /v2/gpu-instance-persistent-volume-types
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"volume-types"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/gpu-instance-persistent-volume-types", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- search（query，string|null）: 搜索关键词。
- mine（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Gpu Instance Persistent Volume Types
    原文：List PV types. Default visibility unions the caller's own types with types owned by every Org whose cluster the caller can use — covers Default-Org "Everyone" grants and cross-Org cluster grants, so PV-create pickers find any type referenceable from a cluster they target. ``mine=true`` restricts to 

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/gpu-instance-persistent-volume-types
标题：GPU实例 · 创建持久卷类型
风险：高影响写

GPU实例 · 创建持久卷类型（HTTP POST /v2/gpu-instance-persistent-volume-types）

HTTP：POST /v2/gpu-instance-persistent-volume-types
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"create-volume-type"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/gpu-instance-persistent-volume-types", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- spec（body，必填，object）: Represents the specification for creating or updating a GPU instance persistent volume type.
  另有 3 个可选 body 字段未展开（owner_principal_id、displayName、description）；读全表：action=get + view="full"。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create Gpu Instance Persistent Volume Type
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/gpu-instance-persistent-volume-types/{id}
标题：GPU实例 · 持久卷类型详情
风险：只读

GPU实例 · 持久卷类型详情（HTTP GET /v2/gpu-instance-persistent-volume-types/{id}）

HTTP：GET /v2/gpu-instance-persistent-volume-types/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"volume-type", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/gpu-instance-persistent-volume-types/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Gpu Instance Persistent Volume Type
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/gpu-instance-persistent-volume-types/{id}
标题：GPU实例 · 更新持久卷类型
风险：高影响写

GPU实例 · 更新持久卷类型（HTTP PUT /v2/gpu-instance-persistent-volume-types/{id}）

HTTP：PUT /v2/gpu-instance-persistent-volume-types/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"update-volume-type", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/gpu-instance-persistent-volume-types/{id}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
  另有 3 个可选 body 字段未展开（owner_principal_id、displayName、description）；读全表：action=get + view="full"。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Gpu Instance Persistent Volume Type
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/gpu-instance-persistent-volume-types/{id}
标题：GPU实例 · 删除持久卷类型
风险：高影响写

GPU实例 · 删除持久卷类型（HTTP DELETE /v2/gpu-instance-persistent-volume-types/{id}）

HTTP：DELETE /v2/gpu-instance-persistent-volume-types/{id}
API 面：management｜响应提示：HTTP 202/400/401/403/404/409/422/500/503；注意 202=已接受/异步进行中

调用：
  gpustack_gpu_instances {action:"delete-volume-type", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/gpu-instance-persistent-volume-types/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Gpu Instance Persistent Volume Type
    原文：Mark the persistent volume type for deletion (soft delete). Stamps ``status.phase = Deleting`` and retains the row; the PVT finalizer controller waits until no persistent volume references it and the downstream types are cleared, then hard-deletes the row.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/gpu-instance-persistent-volumes
标题：GPU实例 · 列出持久卷
风险：只读

GPU实例 · 列出持久卷（HTTP GET /v2/gpu-instance-persistent-volumes）

HTTP：GET /v2/gpu-instance-persistent-volumes
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"volumes"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/gpu-instance-persistent-volumes", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- search（query，string|null）: 搜索关键词。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Gpu Instance Persistent Volumes
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/gpu-instance-persistent-volumes
标题：GPU实例 · 创建持久卷
风险：高影响写

GPU实例 · 创建持久卷（HTTP POST /v2/gpu-instance-persistent-volumes）

HTTP：POST /v2/gpu-instance-persistent-volumes
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"create-volume"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/gpu-instance-persistent-volumes", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- spec（body，必填，object）: Represents the specification for creating or updating a GPU instance persistent volume.
  另有 3 个可选 body 字段未展开（owner_principal_id、displayName、description）；读全表：action=get + view="full"。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create Gpu Instance Persistent Volume
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/gpu-instance-persistent-volumes/{id}
标题：GPU实例 · 持久卷详情
风险：只读

GPU实例 · 持久卷详情（HTTP GET /v2/gpu-instance-persistent-volumes/{id}）

HTTP：GET /v2/gpu-instance-persistent-volumes/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"volume", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/gpu-instance-persistent-volumes/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Gpu Instance Persistent Volume
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/gpu-instance-persistent-volumes/{id}
标题：GPU实例 · 更新持久卷
风险：高影响写

GPU实例 · 更新持久卷（HTTP PUT /v2/gpu-instance-persistent-volumes/{id}）

HTTP：PUT /v2/gpu-instance-persistent-volumes/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"update-volume", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/gpu-instance-persistent-volumes/{id}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
  另有 3 个可选 body 字段未展开（owner_principal_id、displayName、description）；读全表：action=get + view="full"。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Gpu Instance Persistent Volume
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/gpu-instance-persistent-volumes/{id}
标题：GPU实例 · 删除持久卷
风险：高影响写

GPU实例 · 删除持久卷（HTTP DELETE /v2/gpu-instance-persistent-volumes/{id}）

HTTP：DELETE /v2/gpu-instance-persistent-volumes/{id}
API 面：management｜响应提示：HTTP 202/400/401/403/404/409/422/500/503；注意 202=已接受/异步进行中

调用：
  gpustack_gpu_instances {action:"delete-volume", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/gpu-instance-persistent-volumes/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Gpu Instance Persistent Volume
    原文：Mark the persistent volume for deletion (soft delete). Stamps ``status.phase = Deleting`` and retains the row; the PV finalizer controller cleans up the downstream CRs across clusters and then hard-deletes the row. Rejects with 409 while a holder's instance is not itself ``Deleting`` — such a delete

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/gpu-instance-ssh-public-keys
标题：GPU实例 · 列出 SSH 公钥
风险：只读

GPU实例 · 列出 SSH 公钥（HTTP GET /v2/gpu-instance-ssh-public-keys）

HTTP：GET /v2/gpu-instance-ssh-public-keys
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"ssh-keys"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/gpu-instance-ssh-public-keys", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- search（query，string|null）: 搜索关键词。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Gpu Instance Ssh Public Keys
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/gpu-instance-ssh-public-keys
标题：GPU实例 · 添加 SSH 公钥
风险：高影响写

GPU实例 · 添加 SSH 公钥（HTTP POST /v2/gpu-instance-ssh-public-keys）

HTTP：POST /v2/gpu-instance-ssh-public-keys
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"create-ssh-key"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/gpu-instance-ssh-public-keys", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- spec（body，必填，object）: Represents the specification for creating or updating a GPU instance SSH public key.
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
  另有 3 个可选 body 字段未展开（owner_principal_id、displayName、description）；读全表：action=get + view="full"。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create Gpu Instance Ssh Public Key
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/gpu-instance-ssh-public-keys/{id}
标题：GPU实例 · SSH 公钥详情
风险：只读

GPU实例 · SSH 公钥详情（HTTP GET /v2/gpu-instance-ssh-public-keys/{id}）

HTTP：GET /v2/gpu-instance-ssh-public-keys/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"ssh-key", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/gpu-instance-ssh-public-keys/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Gpu Instance Ssh Public Key
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/gpu-instance-ssh-public-keys/{id}
标题：GPU实例 · 更新 SSH 公钥
风险：高影响写

GPU实例 · 更新 SSH 公钥（HTTP PUT /v2/gpu-instance-ssh-public-keys/{id}）

HTTP：PUT /v2/gpu-instance-ssh-public-keys/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"update-ssh-key", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/gpu-instance-ssh-public-keys/{id}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- spec（body，必填，object）: Represents the specification for creating or updating a GPU instance SSH public key.
  另有 3 个可选 body 字段未展开（owner_principal_id、displayName、description）；读全表：action=get + view="full"。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Gpu Instance Ssh Public Key
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/gpu-instance-ssh-public-keys/{id}
标题：GPU实例 · 删除 SSH 公钥
风险：高影响写

GPU实例 · 删除 SSH 公钥（HTTP DELETE /v2/gpu-instance-ssh-public-keys/{id}）

HTTP：DELETE /v2/gpu-instance-ssh-public-keys/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"delete-ssh-key", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/gpu-instance-ssh-public-keys/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Gpu Instance Ssh Public Key
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/gpu-instance-templates
标题：GPU实例 · 列出实例模板
风险：只读

GPU实例 · 列出实例模板（HTTP GET /v2/gpu-instance-templates）

HTTP：GET /v2/gpu-instance-templates
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"templates"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/gpu-instance-templates", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- manufacturer（query，string|null）: 官方未说明；按字段名与响应核对。
- search（query，string|null）: 搜索关键词。
- mine（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Gpu Instance Templates
    原文：List templates visible to the caller. Default visibility is "everything the caller may use": Global templates plus templates owned by the caller's current principal. GPU-instance create pickers use this default so users can launch from a Global preset. ``mine=true`` restricts to rows the caller's sc

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/gpu-instance-templates
标题：GPU实例 · 创建实例模板
风险：高影响写

GPU实例 · 创建实例模板（HTTP POST /v2/gpu-instance-templates）

HTTP：POST /v2/gpu-instance-templates
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"create-template"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/gpu-instance-templates", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- spec（body，必填，object）: GPU instance spec template,
containing fields that define the configuration of a GPU instance.
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
  另有 4 个可选 body 字段未展开（owner_principal_id、displayName、description、manufacturer）；读全表：action=get + view="full"。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create Gpu Instance Template
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/gpu-instance-templates/{id}
标题：GPU实例 · 实例模板详情
风险：只读

GPU实例 · 实例模板详情（HTTP GET /v2/gpu-instance-templates/{id}）

HTTP：GET /v2/gpu-instance-templates/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"template", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/gpu-instance-templates/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Gpu Instance Template
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/gpu-instance-templates/{id}
标题：GPU实例 · 更新实例模板
风险：高影响写

GPU实例 · 更新实例模板（HTTP PUT /v2/gpu-instance-templates/{id}）

HTTP：PUT /v2/gpu-instance-templates/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"update-template", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/gpu-instance-templates/{id}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- spec（body，必填，object）: GPU instance spec template,
containing fields that define the configuration of a GPU instance.
  另有 4 个可选 body 字段未展开（owner_principal_id、displayName、description、manufacturer）；读全表：action=get + view="full"。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Gpu Instance Template
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/gpu-instance-templates/{id}
标题：GPU实例 · 删除实例模板
风险：高影响写

GPU实例 · 删除实例模板（HTTP DELETE /v2/gpu-instance-templates/{id}）

HTTP：DELETE /v2/gpu-instance-templates/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"delete-template", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/gpu-instance-templates/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Gpu Instance Template
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/gpu-instance-types/aggregated
标题：GPU实例 · 聚合实例类型（跨集群）
风险：只读

GPU实例 · 聚合实例类型（跨集群）（HTTP GET /v2/gpu-instance-types/aggregated）

HTTP：GET /v2/gpu-instance-types/aggregated
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"types-aggregated"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/gpu-instance-types/aggregated", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- cluster_id（query，integer|null）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Gpu Aggregated Instance Types
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/gpu-instance-types
标题：GPU实例 · 列出实例类型
风险：只读

GPU实例 · 列出实例类型（HTTP GET /v2/gpu-instance-types）

HTTP：GET /v2/gpu-instance-types
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"types"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/gpu-instance-types", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（query，string|null）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- search（query，string|null）: 搜索关键词。
- cluster_id（query，integer|null）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。
- purpose（query，string|null）: Filter by cluster purpose. ``gpu_service`` keeps only GPU Service clusters (the Instance Types page); ``model_service`` keeps only model-deployment clusters. Unset narrows nothing, which is what the model deploy form's slicing GPU type picker relies on.
- source（query，string|null）: Where to read from. Omitted or ``record`` reads the control-plane record table (fleet-wide, or one cluster with ``cluster_id``). ``live`` proxies the named cluster's own ``list``, which is the only read that carries the resource ledger (``status.acceleratorSliced`` / ``status.acceleratorPartitioned``); it requires ``cluster_id``.
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Gpu Instance Types
    原文：List instance types, from the record table by default or live per cluster. The record read is served from ``gpu_instance_types`` instead of proxying a live ``list``, so ``cluster_id`` is a filter rather than a scope and a cluster with no ready worker yields an empty page by construction — it simply 

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/gpu-instance-types
标题：GPU实例 · 创建实例类型
风险：高影响写

GPU实例 · 创建实例类型（HTTP POST /v2/gpu-instance-types）

HTTP：POST /v2/gpu-instance-types
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"create-type"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/gpu-instance-types", query:"<按下方 query 参数>", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- cluster_id（query，必填，integer）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- spec（body，必填，object）: Represents the specification of a GPU instance type.

Holds only the definitional fields an admin sets; observed hardware (CPU /
accelerator / manufacturer detail) lives on ``GPUInstanceTypeStatus.detail``.

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create Gpu Instance Type
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/gpu-instance-types
标题：GPU实例 · 更新实例类型
风险：高影响写

GPU实例 · 更新实例类型（HTTP PUT /v2/gpu-instance-types）

HTTP：PUT /v2/gpu-instance-types
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"update-type"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/gpu-instance-types", query:"<按下方 query 参数>", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- cluster_id（query，必填，integer）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- spec（body，必填，object）: Represents the editable specification of an existing GPU instance type.

Only the display name is editable; every other field is fixed once the GPU
instance type exists, so all of them are intentionally absent here.

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Gpu Instance Type
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/gpu-instance-types/{name}
标题：GPU实例 · 删除实例类型
风险：高影响写

GPU实例 · 删除实例类型（HTTP DELETE /v2/gpu-instance-types/{name}）

HTTP：DELETE /v2/gpu-instance-types/{name}
API 面：management｜响应提示：HTTP 204/400/401/403/404/409/422/500/503；注意 204=成功无正文

调用：
  gpustack_gpu_instances {action:"delete-type", key:"<key>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/gpu-instance-types/{name}", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（path，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- cluster_id（query，必填，integer）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Gpu Instance Type
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/gpu-instance-types/{name}/deactivate
标题：GPU实例 · 停用实例类型
风险：高影响写

GPU实例 · 停用实例类型（HTTP PUT /v2/gpu-instance-types/{name}/deactivate）

HTTP：PUT /v2/gpu-instance-types/{name}/deactivate
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"deactivate-type", key:"<key>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/gpu-instance-types/{name}/deactivate", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（path，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- cluster_id（query，必填，integer）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Deactivate Gpu Instance Type
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/gpu-instance-types/{name}/activate
标题：GPU实例 · 启用实例类型
风险：高影响写

GPU实例 · 启用实例类型（HTTP PUT /v2/gpu-instance-types/{name}/activate）

HTTP：PUT /v2/gpu-instance-types/{name}/activate
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"activate-type", key:"<key>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/gpu-instance-types/{name}/activate", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（path，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- cluster_id（query，必填，integer）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Activate Gpu Instance Type
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/gpu-instance-type-flavors/aggregated
标题：GPU实例 · 聚合实例规格
风险：只读

GPU实例 · 聚合实例规格（HTTP GET /v2/gpu-instance-type-flavors/aggregated）

HTTP：GET /v2/gpu-instance-type-flavors/aggregated
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"flavors-aggregated"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/gpu-instance-type-flavors/aggregated", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Gpu Aggregated Instance Type Flavors
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/gpu-instance-type-flavors
标题：GPU实例 · 实例规格（flavors）
风险：只读

GPU实例 · 实例规格（flavors）（HTTP GET /v2/gpu-instance-type-flavors）

HTTP：GET /v2/gpu-instance-type-flavors
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"flavors"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/gpu-instance-type-flavors", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- cluster_id（query，必填，integer）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Gpu Instance Type Flavors
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/gpu-instances
标题：GPU实例 · 列出 GPU 实例
风险：只读

GPU实例 · 列出 GPU 实例（HTTP GET /v2/gpu-instances）

HTTP：GET /v2/gpu-instances
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"instances"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/gpu-instances", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- search（query，string|null）: 搜索关键词。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Gpu Instances
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/gpu-instances
标题：GPU实例 · 创建 GPU 实例
风险：高影响写

GPU实例 · 创建 GPU 实例（HTTP POST /v2/gpu-instances）

HTTP：POST /v2/gpu-instances
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"create"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/gpu-instances", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- spec（body，必填，object）: Represents the specification for creating a GPU instance.
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
  另有 4 个可选 body 字段未展开（owner_principal_id、displayName、description、clusterId）；读全表：action=get + view="full"。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create Gpu Instance
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/gpu-instances/{id}
标题：GPU实例 · GPU 实例详情
风险：只读

GPU实例 · GPU 实例详情（HTTP GET /v2/gpu-instances/{id}）

HTTP：GET /v2/gpu-instances/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"instance", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/gpu-instances/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Gpu Instance
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/gpu-instances/{id}
标题：GPU实例 · 更新 GPU 实例
风险：高影响写

GPU实例 · 更新 GPU 实例（HTTP PUT /v2/gpu-instances/{id}）

HTTP：PUT /v2/gpu-instances/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_gpu_instances {action:"update", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/gpu-instances/{id}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
  另有 4 个可选 body 字段未展开（owner_principal_id、displayName、description、spec）；读全表：action=get + view="full"。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Gpu Instance
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/gpu-instances/{id}
标题：GPU实例 · 删除 GPU 实例
风险：高影响写

GPU实例 · 删除 GPU 实例（HTTP DELETE /v2/gpu-instances/{id}）

HTTP：DELETE /v2/gpu-instances/{id}
API 面：management｜响应提示：HTTP 202/400/401/403/404/409/422/500/503；注意 202=已接受/异步进行中

调用：
  gpustack_gpu_instances {action:"delete", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/gpu-instances/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Gpu Instance
    原文：Mark the instance for deletion (allowed from any phase).

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/gpu-instances/{id}/stop
标题：GPU实例 · 停止 GPU 实例
风险：高影响写

GPU实例 · 停止 GPU 实例（HTTP PUT /v2/gpu-instances/{id}/stop）

HTTP：PUT /v2/gpu-instances/{id}/stop
API 面：management｜响应提示：HTTP 202/400/401/403/404/409/422/500/503；注意 202=已接受/异步进行中

调用：
  gpustack_gpu_instances {action:"stop", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/gpu-instances/{id}/stop"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Stop Gpu Instance
    原文：Mark the instance for stopping.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/gpu-instances/{id}/start
标题：GPU实例 · 启动 GPU 实例
风险：高影响写

GPU实例 · 启动 GPU 实例（HTTP PUT /v2/gpu-instances/{id}/start）

HTTP：PUT /v2/gpu-instances/{id}/start
API 面：management｜响应提示：HTTP 202/400/401/403/404/409/422/500/503；注意 202=已接受/异步进行中

调用：
  gpustack_gpu_instances {action:"start", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/gpu-instances/{id}/start"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（维护 GPU 实例资源）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - GPU 实例/模板/卷/SSH key/类型变更加载实际算力；创建/启动可能产生费用，停止/删除会中断实例。先确认目标与账单影响。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Start Gpu Instance
    原文：Mark the instance for starting.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/models/{id}/revisions
标题：查看模型历史 revisions
风险：只读

查看模型历史 revisions（HTTP GET /v2/models/{id}/revisions）

HTTP：GET /v2/models/{id}/revisions
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_models {action:"revisions", modelId:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/models/{id}/revisions", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 20）: 每页条数，默认通常 100（受服务端上限约束）。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：List Model Revisions
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/models/{id}/revisions/{revision}
标题：查看指定 revision
风险：只读

查看指定 revision（HTTP GET /v2/models/{id}/revisions/{revision}）

HTTP：GET /v2/models/{id}/revisions/{revision}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_models {action:"revision", modelId:"<id>", revision:"<revision>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/models/{id}/revisions/{revision}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- revision（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Model Revision
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/models/{id}/revisions/{revision}
标题：删除模型 revision
风险：破坏性

删除模型 revision（HTTP DELETE /v2/models/{id}/revisions/{revision}）

HTTP：DELETE /v2/models/{id}/revisions/{revision}
API 面：management｜响应提示：HTTP 204/400/401/403/404/409/422/500/503；注意 204=成功无正文

调用：
  gpustack_models {action:"delete-revision", modelId:"<id>", revision:"<revision>", confirm:true}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/models/{id}/revisions/{revision}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- revision（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 删除一条历史 revision 记录；不可恢复；不会直接改当前部署，但会丢失可回滚版本。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Model Revision
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/models/{id}/rollback-preview
标题：预览模型回滚
风险：回滚预览

预览模型回滚（HTTP POST /v2/models/{id}/rollback-preview）

HTTP：POST /v2/models/{id}/rollback-preview
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_model_action {action:"preview-rollback", modelId:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/models/{id}/rollback-preview", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- target_revision（body，必填，integer）: 回滚目标 revision（不是 row id）。

影响：
  - 只读预览 current/target/changes/diff；不应用回滚、不重启。
  依据：official-skill
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Preview Model Rollback
    说明：官方 OpenAPI 只有 summary，无 description。
  - GPUStack 官方 model-management skill（v2.3.1） — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/SKILL.md
    说明：影响句来自该版本官方 skill/gotchas。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；official-skill

---

操作 POST /v2/models/{id}/rollback
标题：回滚模型到历史 revision
风险：高影响写

把模型配置恢复到指定 revision，并生成一个新的 revision 记录；不自动重启。

HTTP：POST /v2/models/{id}/rollback
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_model_action {action:"rollback", modelId:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/models/{id}/rollback", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- target_revision（body，必填，integer）: 回滚目标 revision（不是 row id）。

影响：
  - 恢复目标 revision 的规格并记录一个新 revision；不自动重启，运行实例保持旧启动设置；要真正生效需再 restart。
  - 官方 skill：回滚保留 live identity/access；应先读目标 revision 与当前 diff，避免回滚掉之后人工安全修正；可用 rollback-preview 先看。
  - 当前工具不强制 confirm；回滚也是写操作，需要用户确认。
  依据：curated (official skill + implementation)

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

写入前/先决条件：
  - 先 GET revisions、查目标 revision 的完整配置，并用 rollback-preview 看差异；保存当前快照；确认窗口。

成功判据：
  - 读回模型配置与目标 revision 一致；按批准方式 restart 后角色健康，并重新跑基线请求。

不要这样做：
  - 不要只 POST rollback 就认为运行实例已换配置；不要回滚到未核对 revision；不要把 revision 号当 row id。

相关：POST /v2/models/{id}/rollback-preview、GET /v2/models/{id}/revisions、POST /v2/models/{id}/restart、gpustack_model_rollback

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Rollback Model
    说明：官方 OpenAPI 只有 summary，无 description。
  - GPUStack model-management skill · revisions/rollback — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/references/api.md
    原文：Rollback restores a chosen revision's configuration and records a new revision. It does not restart running instances; apply restored launch settings through an approved restart or stop/start, then check readiness.
  - GPUStack 官方 model-management skill（v2.3.1） — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/SKILL.md
    说明：影响句来自该版本官方 skill/gotchas。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；curated; see official links + implementation

---

操作 GET /v2/gpu-devices
标题：Get Gpus
风险：只读

Get Gpus

HTTP：GET /v2/gpu-devices
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"management", method:"GET", path:"/v2/gpu-devices", query:"<按下方 query 参数>"}  · 通用调用

参数：
- search（query，string）: 搜索关键词。
- cluster_id（query，integer）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/gpu-devices/{id}
标题：集群 · 单卡详情（key=GPU id 或 uuid）
风险：只读

集群 · 单卡详情（key=GPU id 或 uuid）（HTTP GET /v2/gpu-devices/{id}）

HTTP：GET /v2/gpu-devices/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cluster {action:"gpu", key:"<key>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/gpu-devices/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，string）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Gpu
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/model-providers
标题：供应商 · 列出供应商
风险：只读

供应商 · 列出供应商（HTTP GET /v2/model-providers）

HTTP：GET /v2/model-providers
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_providers {action:"list"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/model-providers", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（query，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- search（query，string）: 搜索关键词。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Model Providers
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/model-providers
标题：供应商 · 创建供应商（含凭据，需 confirm）
风险：高影响写

供应商 · 创建供应商（含凭据，需 confirm）（HTTP POST /v2/model-providers）

HTTP：POST /v2/model-providers
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_providers {action:"create"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/model-providers", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- config（body，必填，Ai360Config|AzureOpenAIConfig|BaichuanConfig|BaiduConfig|BedrockConfig|ClaudeConfig|CloudflareConfig|CohereConfig|CozeConfig|DeeplConfig|DeepseekConfig|DifyConfig|DoubaoConfig|FireworksConfig|GaladrielConfig|GeminiConfig|GithubConfig|GrokConfig|GroqConfig|HunyuanConfig|LongcatConfig|MinimaxConfig|MistralConfig|MoonshotConfig|OllamaConfig|OpenAIConfig|OpenrouterConfig|QwenConfig|SparkConfig|StepfunConfig|TypesafeConfig|TogetherAIConfig|TritonConfig|YiConfig|ZhipuaiConfig）: provider specific configuration
  另有 7 个可选 body 字段未展开（description、timeout、models、proxy_url、proxy_timeout、api_tokens、clone_from_id）；读全表：action=get + view="full"。

影响：
  - 写操作（维护模型供应商）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 创建/修改/删除外部供应商配置及凭据；可能影响供应商模型调用与费用。删除前确认引用。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create Model Provider
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/model-providers/{id}
标题：供应商 · 供应商详情
风险：只读

供应商 · 供应商详情（HTTP GET /v2/model-providers/{id}）

HTTP：GET /v2/model-providers/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_providers {action:"get", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/model-providers/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Model Provider
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/model-providers/{id}
标题：供应商 · 更新供应商
风险：高影响写

供应商 · 更新供应商（HTTP PUT /v2/model-providers/{id}）

HTTP：PUT /v2/model-providers/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_providers {action:"update", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/model-providers/{id}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- config（body，必填，Ai360Config|AzureOpenAIConfig|BaichuanConfig|BaiduConfig|BedrockConfig|ClaudeConfig|CloudflareConfig|CohereConfig|CozeConfig|DeeplConfig|DeepseekConfig|DifyConfig|DoubaoConfig|FireworksConfig|GaladrielConfig|GeminiConfig|GithubConfig|GrokConfig|GroqConfig|HunyuanConfig|LongcatConfig|MinimaxConfig|MistralConfig|MoonshotConfig|OllamaConfig|OpenAIConfig|OpenrouterConfig|QwenConfig|SparkConfig|StepfunConfig|TypesafeConfig|TogetherAIConfig|TritonConfig|YiConfig|ZhipuaiConfig）: provider specific configuration
  另有 6 个可选 body 字段未展开（description、timeout、models、proxy_url、proxy_timeout、api_tokens）；读全表：action=get + view="full"。

影响：
  - 写操作（维护模型供应商）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 创建/修改/删除外部供应商配置及凭据；可能影响供应商模型调用与费用。删除前确认引用。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Model Provider
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/model-providers/{id}
标题：供应商 · 删除供应商
风险：高影响写

供应商 · 删除供应商（HTTP DELETE /v2/model-providers/{id}）

HTTP：DELETE /v2/model-providers/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_providers {action:"delete", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/model-providers/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（维护模型供应商）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 创建/修改/删除外部供应商配置及凭据；可能影响供应商模型调用与费用。删除前确认引用。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Model Provider
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/model-providers/get-models
标题：供应商 · 按配置拉取模型列表（不落库）
风险：有副作用只读

供应商 · 按配置拉取模型列表（不落库）（HTTP POST /v2/model-providers/get-models）

HTTP：POST /v2/model-providers/get-models
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_providers {action:"models-global"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/model-providers/get-models", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
  （无请求参数）
  另有 3 个可选 body 字段未展开（api_token、config、proxy_url）；读全表：action=get + view="full"。

影响：
  - 会真实请求外部供应商/上游模型列表或试调用，可能产生费用或限流；不修改本地模型部署。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Models From Provider
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/model-providers/{id}/get-models
标题：供应商 · 从指定供应商拉取模型列表
风险：有副作用只读

供应商 · 从指定供应商拉取模型列表（HTTP POST /v2/model-providers/{id}/get-models）

HTTP：POST /v2/model-providers/{id}/get-models
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_providers {action:"models", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/model-providers/{id}/get-models", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
  另有 3 个可选 body 字段未展开（api_token、config、proxy_url）；读全表：action=get + view="full"。

影响：
  - 会真实请求外部供应商/上游模型列表或试调用，可能产生费用或限流；不修改本地模型部署。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Models From Specific Provider
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/model-providers/test-model
标题：供应商 · 按配置试调用模型
风险：有副作用只读

供应商 · 按配置试调用模型（HTTP POST /v2/model-providers/test-model）

HTTP：POST /v2/model-providers/test-model
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_providers {action:"test-global"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/model-providers/test-model", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- model_name（body，必填，string）: 官方未说明用途；先读回/用示例确认。
  另有 3 个可选 body 字段未展开（api_token、config、proxy_url）；读全表：action=get + view="full"。

影响：
  - 会真实请求外部供应商/上游模型列表或试调用，可能产生费用或限流；不修改本地模型部署。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Try Model With Provider
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/model-providers/test-decision-model
标题：供应商 · 按配置试调用决策模型
风险：有副作用只读

供应商 · 按配置试调用决策模型（HTTP POST /v2/model-providers/test-decision-model）

HTTP：POST /v2/model-providers/test-decision-model
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_providers {action:"test-decision-global"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/model-providers/test-decision-model", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
  （无请求参数）
  另有 4 个可选 body 字段未展开（api_token、config、proxy_url、model_name）；读全表：action=get + view="full"。

影响：
  - 会真实请求外部供应商/上游模型列表或试调用，可能产生费用或限流；不修改本地模型部署。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Try Decision Model With Provider
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/model-providers/{id}/test-decision-model
标题：供应商 · 用指定供应商试调用决策模型
风险：有副作用只读

供应商 · 用指定供应商试调用决策模型（HTTP POST /v2/model-providers/{id}/test-decision-model）

HTTP：POST /v2/model-providers/{id}/test-decision-model
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_providers {action:"test-decision", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/model-providers/{id}/test-decision-model", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
  另有 4 个可选 body 字段未展开（api_token、config、proxy_url、model_name）；读全表：action=get + view="full"。

影响：
  - 会真实请求外部供应商/上游模型列表或试调用，可能产生费用或限流；不修改本地模型部署。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Try Decision Model With Specific Provider
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/model-providers/{id}/test-model
标题：供应商 · 用指定供应商试调用模型
风险：有副作用只读

供应商 · 用指定供应商试调用模型（HTTP POST /v2/model-providers/{id}/test-model）

HTTP：POST /v2/model-providers/{id}/test-model
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_providers {action:"test", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/model-providers/{id}/test-model", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- model_name（body，必填，string）: 官方未说明用途；先读回/用示例确认。
  另有 3 个可选 body 字段未展开（api_token、config、proxy_url）；读全表：action=get + view="full"。

影响：
  - 会真实请求外部供应商/上游模型列表或试调用，可能产生费用或限流；不修改本地模型部署。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Try Model With Specific Provider
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/model-routes
标题：路由 · 列出模型路由
风险：只读

路由 · 列出模型路由（HTTP GET /v2/model-routes）

HTTP：GET /v2/model-routes
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_routes {action:"list"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/model-routes", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（query，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
- search（query，string）: 搜索关键词。
- categories（query，array<string>|null）: Filter by categories.
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Model Routes
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/model-routes
标题：创建模型路由
风险：高影响写

创建一个对外模型路由并指定初始 targets/access policy。

HTTP：POST /v2/model-routes
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_routes {action:"create"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/model-routes", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
  另有 6 个可选 body 字段未展开（description、categories、meta、generic_proxy、targets、plugins）；读全表：action=get + view="full"。

影响：
  - 创建对外路由；不会启动/停止模型。targets 初始可能 unavailable，待模型 running 才接流量；路由名会进入 /v1 调用。
  - 错误 targets/权重可能导致 503/无可用目标；可按 add-targets/update 修复，或删除。
  依据：curated (official skill + implementation)

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

写入前/先决条件：
  - 先读目标模型/路由名称冲突与现有路由风格；确认 targets 与权重、分组/访问策略。

成功判据：
  - GET 新路由与 targets；等 target active，做一次真实推理；确认名称可被 /v1 调用。

不要这样做：
  - 不要重复建同名路由；不要把 target 状态 unavailable 误认为路由已可用。

相关：GET /v2/model-routes、POST /v2/model-routes/{id}/add-targets、PUT /v2/model-routes/{id}/access

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create Model Route
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；curated; see official links + implementation

---

操作 GET /v2/model-routes/{id}
标题：路由 · 路由详情
风险：只读

路由 · 路由详情（HTTP GET /v2/model-routes/{id}）

HTTP：GET /v2/model-routes/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_routes {action:"get", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/model-routes/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Model Route
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/model-routes/{id}
标题：更新模型路由
风险：高影响写

修改路由名称/描述/访问策略，或用 targets 完整替换目标列表。

HTTP：PUT /v2/model-routes/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_routes {action:"update", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/model-routes/{id}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- name（body，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。
  另有 6 个可选 body 字段未展开（description、categories、meta、generic_proxy、targets、plugins）；读全表：action=get + view="full"。

影响：
  - 带 targets 时会整表替换：带 id 保留、无 id 新建、未列出的旧目标删除；不带 targets 的字段更新保留现有目标。
  - 可能改对外路由名、access policy 或目标集，立即影响调用方/流量；官方 skill 建议先读回全量 targets 并确认后读回。
  - 当前工具不强制 confirm（非 D/S* 硬门）；写前仍需向用户确认。
  依据：curated (official skill + implementation)

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

写入前/先决条件：
  - GET 路由与全部 targets；先明确是改元数据还是替换 targets；若替换，列出所有保留目标 id 与权重并获得确认。

成功判据：
  - GET 路由与 targets 读回，目标/访问策略/名称符合预期；实际路由请求可用。

不要这样做：
  - 不要在有别 targets 时只传新目标；不要把路由名修改当无影响；不要未经确认改 access policy。

相关：POST /v2/model-routes/{id}/add-targets、GET /v2/model-route-targets、POST /v2/model-routes/{id}/access

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Model Route
    说明：官方 OpenAPI 只有 summary，无 description。
  - GPUStack model-management skill · routes — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/references/api.md
    原文：For a route change, read every page of its targets and keep the IDs of targets that should remain. Confirm the approved target list after the write, then check route availability.
  - GPUStack 官方 model-management skill（v2.3.1） — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/SKILL.md
    说明：影响句来自该版本官方 skill/gotchas。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；curated; see official links + implementation

---

操作 DELETE /v2/model-routes/{id}
标题：删除模型路由
风险：破坏性

删除一个对外模型路由；不会删除模型实例。

HTTP：DELETE /v2/model-routes/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_routes {action:"delete", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/model-routes/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 经该路由的请求会立刻 404/失败；模型仍运行，可按模型重建/新路由；不可恢复。
  - 若该路由仍有流量，应先切走；官方 skill 特别指出单独创建的路由不会在删模型时自动删，会留下空路由（503），需按用户确认处理。
  依据：curated (official skill + implementation)

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

写入前/先决条件：
  - GET 路由 targets/access 与使用者；确认没有仍依赖它的客户端，或先建新路由并切换。

成功判据：
  - 路由列表/Get 返回 404；旧路由请求按预期失败或已改走新路由。

不要这样做：
  - 不要在未切流时删线上路由；不要顺手删共享自动路由。

相关：GET /v2/model-routes、GET /v2/model-routes/{id}、DELETE /v2/models/{id}

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Model Route
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；curated; see official links + implementation

---

操作 POST /v2/model-routes/{id}/add-targets
标题：替换路由目标列表（不是追加）
风险：高影响写（整体替换目标）

把该路由的 targets 替换为请求体中的完整列表；旧目标不出现在 body 里就会被删除。

HTTP：POST /v2/model-routes/{id}/add-targets
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_routes {action:"add-targets", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/model-routes/{id}/add-targets", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- body（body，必填，array）: 请求体是数组；每项字段：overridden_model_name:string|null — Overridden Model Name；weight:integer — Weight；model_id:integer|null — Model Id；provider_id:integer|null — Provider Id；max_running_requests:integer|null — Max Running Requests；fallback_status_codes:array<string>|null — Fallback Status Codes；id:integer|null — Id；plugins:object|null — Plugins

影响：
  - ⚠️ 这是替换整个目标列表，不是追加：body 是裸 JSON 数组；带已有 id 的 target 保留更新，不带 id 的新建，未列出的旧目标被删除（v2.3.1 官方 skill 原文：Replaces the whole set, like PUT）。
  - 新目标初始 unavailable，待模型 running/active 才接流量；若新目标未 ready，可能立即出现 503/超时或把全部流量切到慢模型。
  - 例如：本想给一个模型加少量权重做灰度，却只传 1 个新 target，原有 target 会被整体替换删除，结果可能变成 100% 切流并出现排队/超时；回滚时必须恢复原目标列表。
  - 当前工具已要求 confirm=true；但仍必须在调用前读回全部 targets，显示保留/新增/移除/权重汇总并取得用户确认（confirm 只是回执，不是授权）。
  依据：curated (official skill + implementation)

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

写入前/先决条件：
  - 先 GET /v2/model-route-targets?route_id=ID 分页读回全部现有 targets；要求保留的目标必须带它们的 id 原样进入 body；核对所有权重（全正或全 0）、模型是否 ready、回滚旧列表；确认用户批准的是最终完整列表。

成功判据：
  - 再次 GET route targets，核对目标集合/权重/状态；读路由 targets/ready_targets；用实际请求验证延迟与比例；不要只信响应里的新增条数。

不要这样做：
  - 不要把它当 append/灰度；不要只传新增目标；不要用 weight=10 暗示 10%（权重按剩余权重比例，单目标=100%）；准备回滚旧目标列表。

相关：GET /v2/model-route-targets、PUT /v2/model-route-targets/{id}、DELETE /v2/model-route-targets/{id}、GET /v2/model-routes/{id}、PUT /v2/model-routes/{id}

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Add Model Route Targets
    说明：官方 OpenAPI 只有 summary，无 description。
  - GPUStack model-management skill v2.3.1 · routes — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/references/api.md
    原文：POST /v2/model-routes/{id}/add-targets — Body is a bare JSON list of targets. Replaces the whole set, like PUT.
  - GPUStack 官方 model-management skill（v2.3.1） — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/SKILL.md
    说明：影响句来自该版本官方 skill/gotchas。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；curated; see official links + implementation

---

操作 GET /v2/model-routes/{id}/access
标题：路由 · 路由授权列表
风险：只读

路由 · 路由授权列表（HTTP GET /v2/model-routes/{id}/access）

HTTP：GET /v2/model-routes/{id}/access
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_routes {action:"access", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/model-routes/{id}/access"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Model Authorization List
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/model-routes/{id}/access
标题：修改路由访问授权
风险：高影响写

设置路由 access_policy 与允许的 principals 列表。

HTTP：POST /v2/model-routes/{id}/access
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_routes {action:"grant", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/model-routes/{id}/access", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
  另有 3 个可选 body 字段未展开（access_policy、principals、users）；读全表：action=get + view="full"。

影响：
  - principals 是完整替换，不是追加（官方 skill）；未列出的既有授权会被移除，过大的列表会扩大模型暴露面。
  - 不需要重启模型，下一请求即按新策略鉴权；错误配置可能导致 401/403/404。
  依据：curated (official skill + implementation)

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

写入前/先决条件：
  - 先 GET 路由 access 与调用方名单；列出保留/新增/移除的 principals 并确认。

成功判据：
  - 重新 GET access 与预期完全一致；用目标 callers 做允许/拒绝测试。

不要这样做：
  - 不要用 access POST 做单条追加；不要把模型暴露给未确认的 principals。

相关：GET /v2/model-routes/{id}/access、PUT /v2/model-routes/{id}

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Add Model Authorization
    说明：官方 OpenAPI 只有 summary，无 description。
  - GPUStack model-management skill · access — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/references/api.md
    原文：principals replaces all grants.
  - GPUStack 官方 model-management skill（v2.3.1） — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/SKILL.md
    说明：影响句来自该版本官方 skill/gotchas。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；curated; see official links + implementation

---

操作 POST /v2/model-evaluations
标题：部署前模型评估（只读）
风险：只读评估（POST）

评估模型在目标集群/GPU 上的兼容性、调度与资源估算，不创建模型、不预留 GPU。

HTTP：POST /v2/model-evaluations
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_admin {action:"evaluate"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/model-evaluations", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
  （无请求参数）
  另有 2 个可选 body 字段未展开（cluster_id、model_specs）；读全表：action=get + view="full"。

影响：
  - 官方 skill 明确为只读 POST：不修改模型、不占容量、不预留 GPU。
  - 返回 compatible/scheduling_messages/resource estimates 等；评估通过不代表实际启动一定成功（镜像/权重大小/环境仍可能失败）。
  依据：curated (official skill + implementation)
  当前工具门：无写确认门

写入前/先决条件：
  - 准备与创建一致的 source/backend/cluster_id/角色规格；评估通过后再让用户确认部署。

成功判据：
  - compatible=true 且关键 scheduling_messages 无阻断；把评估结果与后续真实部署健康分开记录。

不要这样做：
  - 不要把评估当部署；不要因 compatible=true 跳过真实启动后的日志/推理验证。

相关：POST /v2/models、GET /v2/clusters、gpustack_inventory

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create Model Evaluation
    说明：官方 OpenAPI 只有 summary，无 description。
  - GPUStack 官方 model-management skill（v2.3.1） — https://github.com/gpustack/gpustack/blob/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management/SKILL.md
    说明：影响句来自该版本官方 skill/gotchas。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；curated; see official links + implementation

---

操作 GET /v2/model-sets
标题：平台 · 模型集列表
风险：只读

平台 · 模型集列表（HTTP GET /v2/model-sets）

HTTP：GET /v2/model-sets
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_admin {action:"model-sets"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/model-sets", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- search（query，string）: 搜索关键词。
- categories（query，array<string>|null）: Filter by categories.
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Model Sets
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/model-sets/{id}/specs
标题：平台 · 模型集内的规格
风险：只读

平台 · 模型集内的规格（HTTP GET /v2/model-sets/{id}/specs）

HTTP：GET /v2/model-sets/{id}/specs
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_admin {action:"model-specs", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/model-sets/{id}/specs", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- cluster_id（query，integer|null）: Filter specs compatible with the given cluster ID.
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Model Specs
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/draft-models
标题：平台 · 草稿模型列表
风险：只读

平台 · 草稿模型列表（HTTP GET /v2/draft-models）

HTTP：GET /v2/draft-models
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_admin {action:"draft-models"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/draft-models", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- search（query，string）: 搜索关键词。
- algorithm（query，string|null）: Filter by algorithm.
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Draft Models
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/cache-providers
标题：缓存 · 列出缓存供应商
风险：只读

缓存 · 列出缓存供应商（HTTP GET /v2/cache-providers）

HTTP：GET /v2/cache-providers
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cache {action:"providers"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/cache-providers", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- search（query，string|null）: 搜索关键词。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：List Cache Providers
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/cache-providers/{name}
标题：缓存 · 按名称取缓存供应商
风险：只读

缓存 · 按名称取缓存供应商（HTTP GET /v2/cache-providers/{name}）

HTTP：GET /v2/cache-providers/{name}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_cache {action:"provider", key:"<key>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/cache-providers/{name}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- name（path，必填，string）: 资源名；模型名在 enable_model_route=true 时也为路由名（必须符合路由命名规则）。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Cache Provider By Name
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/pd-modes
标题：平台 · 可用 PD 分离模式
风险：只读

平台 · 可用 PD 分离模式（HTTP GET /v2/pd-modes）

HTTP：GET /v2/pd-modes
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_admin {action:"pd-modes"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/pd-modes", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- search（query，string|null）: 搜索关键词。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：List Pd Modes
    原文：The catalog behind the deployment form's single PD-mode dropdown. Read-only and bundled with the release, like the cache-provider catalog.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/pd-modes/resolve
标题：平台 · 解析 PD 模式组合
风险：只读

平台 · 解析 PD 模式组合（HTTP GET /v2/pd-modes/resolve）

HTTP：GET /v2/pd-modes/resolve
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_admin {action:"pd-resolve"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/pd-modes/resolve", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- cluster_id（query，integer|null）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。
- backend（query，string|null）: 推理后端名：vLLM / SGLang / MindIE / VoxBox / Custom 或已启用的其它后端。
- vendor（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Resolve
    原文：Which recipe this deployment gets, and why every other one is out. Declared before ``/{name}`` on purpose: FastAPI matches in order, so the path parameter would otherwise swallow ``/resolve``. The judgement lives here rather than in the client because the deciding fact -- which accelerators the clus

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/inference-backends/list
标题：后端 · 列出可用后端与版本配置（响应里是 versions 数组）
风险：只读

后端 · 列出可用后端与版本配置（响应里是 versions 数组）（HTTP GET /v2/inference-backends/list）

HTTP：GET /v2/inference-backends/list
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_backends {action:"configs"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/inference-backends/list", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- cluster_id（query，integer|null）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：List Backend Configs
    原文：Get list of available backend configurations with version information. Returns both built-in backends and custom backends from database. Built-in backends are identified and enhanced with runner versions. Each backend item includes available versions. Hybrid: when an Org row and a Platform row share

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/inference-backends
标题：后端 · 列出后端配置
风险：只读

后端 · 列出后端配置（HTTP GET /v2/inference-backends）

HTTP：GET /v2/inference-backends
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_backends {action:"list"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/inference-backends", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- search（query，string）: 搜索关键词。
- include_deprecated（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- community（query，boolean|null）: 官方未说明；按字段名与响应核对。
- backend_source（query，string|null）: 官方未说明；按字段名与响应核对。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Inference Backends
    原文：Get paginated list of inference backends with optional search and filters. Args: params: List parameters (page, perPage, watch, sort_by) search: Search keyword for backend_name and description include_deprecated: Include deprecated versions community: Filter community backends (True=community only w

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/inference-backends
标题：后端 · 注册后端
风险：高影响写

后端 · 注册后端（HTTP POST /v2/inference-backends）

HTTP：POST /v2/inference-backends
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_backends {action:"create"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/inference-backends", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- backend_name（body，必填，string）: 官方未说明用途；先读回/用示例确认。
  另有 17 个可选 body 字段未展开（owner_principal_id、version_configs、default_version、default_backend_param、default_run_command、default_entrypoint、is_built_in、description、health_check_path、backend_source、enabled、icon …）；读全表：action=get + view="full"。

影响：
  - 写操作（维护推理后端）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 创建/更新/删除推理后端或版本/YAML；会影响后续模型部署或可用的启动参数，不会自动重启已运行模型。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create Inference Backend
    原文：Create a new inference backend. Hybrid scope: - Platform admin: owner_principal_id NULL (Platform) or any Org id. - Org owner / manager: owner_principal_id locked to their current Org. Same backend_name as a Platform built-in IS allowed for an Org row (extension/override) — the case-insensitive dupl

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/inference-backends/all
标题：后端 · 列出全部后端（含内置/停用）
风险：只读

后端 · 列出全部后端（含内置/停用）（HTTP GET /v2/inference-backends/all）

HTTP：GET /v2/inference-backends/all
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_backends {action:"all"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/inference-backends/all"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
  （无请求参数）

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get All Inference Backends
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/inference-backends/{id}
标题：后端 · 后端详情
风险：只读

后端 · 后端详情（HTTP GET /v2/inference-backends/{id}）

HTTP：GET /v2/inference-backends/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_backends {action:"get", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/inference-backends/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Inference Backend
    原文：Get a specific inference backend by ID.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/inference-backends/{id}
标题：后端 · 更新后端
风险：高影响写

后端 · 更新后端（HTTP PUT /v2/inference-backends/{id}）

HTTP：PUT /v2/inference-backends/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_backends {action:"update", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/inference-backends/{id}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- backend_name（body，必填，string）: 官方未说明用途；先读回/用示例确认。
  另有 17 个可选 body 字段未展开（owner_principal_id、version_configs、default_version、default_backend_param、default_run_command、default_entrypoint、is_built_in、description、health_check_path、backend_source、enabled、icon …）；读全表：action=get + view="full"。

影响：
  - 写操作（维护推理后端）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 创建/更新/删除推理后端或版本/YAML；会影响后续模型部署或可用的启动参数，不会自动重启已运行模型。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Inference Backend
    原文：Update an existing inference backend.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/inference-backends/{id}
标题：后端 · 删除后端
风险：高影响写

后端 · 删除后端（HTTP DELETE /v2/inference-backends/{id}）

HTTP：DELETE /v2/inference-backends/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_backends {action:"delete", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/inference-backends/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（维护推理后端）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 创建/更新/删除推理后端或版本/YAML；会影响后续模型部署或可用的启动参数，不会自动重启已运行模型。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Inference Backend
    原文：Delete an inference backend.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/inference-backends/backend_name/{backend_name}
标题：后端 · 按名称取后端
风险：只读

后端 · 按名称取后端（HTTP GET /v2/inference-backends/backend_name/{backend_name}）

HTTP：GET /v2/inference-backends/backend_name/{backend_name}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_backends {action:"by-name", key:"<key>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/inference-backends/backend_name/{backend_name}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- backend_name（path，必填，string）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Inference Backend By Name
    原文：Get a specific inference backend by backend name. Resolves to the caller's Org row if one exists, else falls back to the Platform row.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/inference-backends/from-yaml
标题：后端 · 用 YAML 注册后端
风险：高影响写

后端 · 用 YAML 注册后端（HTTP POST /v2/inference-backends/from-yaml）

HTTP：POST /v2/inference-backends/from-yaml
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_backends {action:"import-yaml"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/inference-backends/from-yaml"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
  （无请求参数）

影响：
  - 写操作（维护推理后端）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 创建/更新/删除推理后端或版本/YAML；会影响后续模型部署或可用的启动参数，不会自动重启已运行模型。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create Inference Backend From Yaml
    原文：Create an inference backend from YAML configuration. Expected YAML format: ```yaml backend_name: "my-custom-backend" version_configs: "v1.0.0": image_name: "my-backend:v1.0.0" run_command: "python server.py --port {{port}} --model {{model_path}}" "v1.1.0": image_name: "my-backend:v1.1.0" run_command

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/inference-backends/{id}/from-yaml
标题：后端 · 用 YAML 更新后端
风险：高影响写

后端 · 用 YAML 更新后端（HTTP PUT /v2/inference-backends/{id}/from-yaml）

HTTP：PUT /v2/inference-backends/{id}/from-yaml
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_backends {action:"update-yaml", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/inference-backends/{id}/from-yaml"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（维护推理后端）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 创建/更新/删除推理后端或版本/YAML；会影响后续模型部署或可用的启动参数，不会自动重启已运行模型。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Inference Backend From Yaml
    原文：Update an existing inference backend from YAML configuration. Expected JSON format: ```json { "content": "backend_name: "my-custom-backend" version_configs: "v1.0.0": image_name: "my-backend:v1.0.0" run_command: "python server.py --port {{port}} --model {{model_path}}" "v1.1.0": image_name: "my-back

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/dashboard
标题：平台 · 总看板（结构未声明）
风险：只读

平台 · 总看板（结构未声明）（HTTP GET /v2/dashboard）

HTTP：GET /v2/dashboard
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_admin {action:"dashboard"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/dashboard", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- cluster_id（query，integer|null）: 目标集群 ID。官方 skill 指出创建实际必须传（schema 标为可选）。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  - 看板端点通常 302 跳转 Grafana；插件只返回 redirectUrl，不跟随重定向。
  依据：official-openapi
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Dashboard
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；official-openapi

---

操作 GET /v2/dashboard/usage
标题：平台 · 看板用量
风险：只读

平台 · 看板用量（HTTP GET /v2/dashboard/usage）

HTTP：GET /v2/dashboard/usage
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_admin {action:"dashboard-usage"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/dashboard/usage", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- start_date（query，string|null）: Start date for the usage data (YYYY-MM-DD). Defaults to 31 days ago.
- end_date（query，string|null）: End date for the usage data (YYYY-MM-DD). Defaults to today.
- model_ids（query，array<integer>|null）: Filter by model IDs. Defaults to all models.
- user_ids（query，array<integer>|null）: Filter by user IDs. Defaults to all users.
- provider_model_names（query，array<string>|null）: Filter by provider and model names. Format is 'provider_id:model_name'. To filter by provider ID only, use 'provider_id:'. Defaults to no filtering.

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  - 看板端点通常 302 跳转 Grafana；插件只返回 redirectUrl，不跟随重定向。
  依据：official-openapi
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Usage
    原文：Get model usage records. This endpoint returns detailed model usage records within a specified date range.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；official-openapi

---

操作 GET /v2/dashboard/usage/stats
标题：平台 · 看板用量统计
风险：只读

平台 · 看板用量统计（HTTP GET /v2/dashboard/usage/stats）

HTTP：GET /v2/dashboard/usage/stats
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_admin {action:"dashboard-stats"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/dashboard/usage/stats", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- start_date（query，string|null）: Start date for the usage data (YYYY-MM-DD). Defaults to 31 days ago.
- end_date（query，string|null）: End date for the usage data (YYYY-MM-DD). Defaults to today.
- model_ids（query，array<integer>|null）: Filter by model IDs. Defaults to all models.
- user_ids（query，array<integer>|null）: Filter by user IDs. Defaults to all users.
- provider_model_names（query，array<string>|null）: Filter by provider and model names. Format is 'provider_id:model_name'. To filter by provider ID only, use 'provider_id:'. Defaults to no filtering.

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  - 看板端点通常 302 跳转 Grafana；插件只返回 redirectUrl，不跟随重定向。
  依据：official-openapi
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Usage Stats
    原文：Get model usage statistics. This endpoint returns aggregated statistics for model usage, including token counts and request counts. It can filter by date range, model IDs, user IDs, model names with provider ID prefix.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；official-openapi

---

操作 GET /v2/runner-override-entries
标题：后端 · runner 覆盖项列表
风险：只读

后端 · runner 覆盖项列表（HTTP GET /v2/runner-override-entries）

HTTP：GET /v2/runner-override-entries
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_backends {action:"runner-entries"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/runner-override-entries", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Runner Override Entries
    原文：Worker-facing read-only list of runner override entries. Workers fetch this fresh at deploy time (unpaginated); any row here replaces the packaged catalog outright in ``_resolve_image``, as it does on the server. Mounted on the worker client router in ``routes.py``.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/users
标题：访问 · 列出用户
风险：只读

访问 · 列出用户（HTTP GET /v2/users）

HTTP：GET /v2/users
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_access {action:"users"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/users", query:"<按下方 query 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- search（query，string）: 搜索关键词。
- page（query，integer，默认 1）: 页码，默认通常 1。
- perPage（query，integer，默认 100）: 每页条数，默认通常 100（受服务端上限约束）。
- watch（query，boolean，默认 false）: 官方未说明；按字段名与响应核对。
- sort_by（query，string|null）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Users
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/users
标题：访问 · 创建用户
风险：高影响写

访问 · 创建用户（HTTP POST /v2/users）

HTTP：POST /v2/users
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_access {action:"create-user"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/users", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- username（body，必填，string）: 官方未说明用途；先读回/用示例确认。
  另有 7 个可选 body 字段未展开（is_admin、is_active、full_name、avatar_url、source、require_password_change、password）；读全表：action=get + view="full"。

影响：
  - 写操作（修改用户/角色）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 会改变账号角色、状态或密码；错误赋权/禁用会扩大权限或阻断登录。先读回并确认目标。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Create User
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/users/{id}
标题：访问 · 用户详情
风险：只读

访问 · 用户详情（HTTP GET /v2/users/{id}）

HTTP：GET /v2/users/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_access {action:"user", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/users/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get User
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/users/{id}
标题：访问 · 更新用户
风险：高影响写

访问 · 更新用户（HTTP PUT /v2/users/{id}）

HTTP：PUT /v2/users/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_access {action:"update-user", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/users/{id}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- username（body，必填，string）: 官方未说明用途；先读回/用示例确认。
  另有 7 个可选 body 字段未展开（is_admin、is_active、full_name、avatar_url、source、require_password_change、password）；读全表：action=get + view="full"。

影响：
  - 写操作（修改用户/角色）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 会改变账号角色、状态或密码；错误赋权/禁用会扩大权限或阻断登录。先读回并确认目标。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update User
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/users/{id}
标题：访问 · 删除用户
风险：高影响写

访问 · 删除用户（HTTP DELETE /v2/users/{id}）

HTTP：DELETE /v2/users/{id}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_access {action:"delete-user", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/users/{id}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（修改用户/角色）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 会改变账号角色、状态或密码；错误赋权/禁用会扩大权限或阻断登录。先读回并确认目标。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete User
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/users/{id}/memberships
标题：访问 · 用户所属组织
风险：只读

访问 · 用户所属组织（HTTP GET /v2/users/{id}/memberships）

HTTP：GET /v2/users/{id}/memberships
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_access {action:"memberships", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/users/{id}/memberships"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：List User Memberships
    原文：Admin-only: list the Orgs a user belongs to. Only ORG-kind principals are returned — the user's own USER-principal is intrinsic to them, not a "membership" anyone grants or revokes.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PATCH /v2/users/{id}/activation
标题：访问 · 启用/停用用户
风险：高影响写

访问 · 启用/停用用户（HTTP PATCH /v2/users/{id}/activation）

HTTP：PATCH /v2/users/{id}/activation
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_access {action:"activation", id:"<id>"}  · 推荐调用
  gpustack_request {api:"management", method:"PATCH", path:"/v2/users/{id}/activation", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- id（path，必填，integer）: 官方未说明；按字段名与响应核对。
- is_active（body，必填，boolean）: 官方未说明用途；先读回/用示例确认。

影响：
  - 写操作（修改用户/角色）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 会改变账号角色、状态或密码；错误赋权/禁用会扩大权限或阻断登录。先读回并确认目标。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update User Activation
    原文：Activate or deactivate a user account. Only administrators can perform this action.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/ota-sources/{kind}
标题：平台 · 读取 OTA 源配置（key=kind）
风险：只读

平台 · 读取 OTA 源配置（key=kind）（HTTP GET /v2/ota-sources/{kind}）

HTTP：GET /v2/ota-sources/{kind}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_admin {action:"ota", key:"<key>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/ota-sources/{kind}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- kind（path，必填，enum(catalog | community-backend | built-in-backend | cache-provider)，可选 catalog/community-backend/built-in-backend/cache-provider）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Config
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 PUT /v2/ota-sources/{kind}
标题：平台 · 更新 OTA 源配置
风险：高影响写

平台 · 更新 OTA 源配置（HTTP PUT /v2/ota-sources/{kind}）

HTTP：PUT /v2/ota-sources/{kind}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_admin {action:"ota-update", key:"<key>"}  · 推荐调用
  gpustack_request {api:"management", method:"PUT", path:"/v2/ota-sources/{kind}", body:"<按下方 body 参数>"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- kind（path，必填，enum(catalog | community-backend | built-in-backend | cache-provider)，可选 catalog/community-backend/built-in-backend/cache-provider）: 官方未说明；按字段名与响应核对。
- custom（body，必填，CustomSourceUpsert|null）: 官方未说明用途；先读回/用示例确认。
- official（body，必填，object）: The official half of a write: the cadence and nothing else. ``extra=
"forbid"`` is the write protection — a request carrying ``url`` or ``content``
is refused rather than silently ignored.
  另有 1 个可选 body 字段未展开（remote_enabled）；读全表：action=get + view="full"。

影响：
  - 写操作（维护 OTA 源或触发探测）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 修改/刷新 OTA source 可能改变后台版本/目录数据或触发网络探测；不会直接重启模型，但可能影响后续部署。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Update Config
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 DELETE /v2/ota-sources/{kind}
标题：平台 · 删除 OTA 源配置
风险：高影响写

平台 · 删除 OTA 源配置（HTTP DELETE /v2/ota-sources/{kind}）

HTTP：DELETE /v2/ota-sources/{kind}
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_admin {action:"ota-delete", key:"<key>"}  · 推荐调用
  gpustack_request {api:"management", method:"DELETE", path:"/v2/ota-sources/{kind}"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- kind（path，必填，enum(catalog | community-backend | built-in-backend | cache-provider)，可选 catalog/community-backend/built-in-backend/cache-provider）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（维护 OTA 源或触发探测）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 修改/刷新 OTA source 可能改变后台版本/目录数据或触发网络探测；不会直接重启模型，但可能影响后续部署。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Delete Config
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/ota-sources/{kind}/builtin
标题：平台 · 读取内置 OTA 文档
风险：只读

平台 · 读取内置 OTA 文档（HTTP GET /v2/ota-sources/{kind}/builtin）

HTTP：GET /v2/ota-sources/{kind}/builtin
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_admin {action:"ota-builtin", key:"<key>"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/ota-sources/{kind}/builtin"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- kind（path，必填，enum(catalog | community-backend | built-in-backend | cache-provider)，可选 catalog/community-backend/built-in-backend/cache-provider）: 官方未说明；按字段名与响应核对。

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Builtin Document
    原文：Download the packaged baseline, the document to edit a custom one from. A file response rather than a field on ``GET /{kind}``: a baseline runs to hundreds of KB, which every read of the configuration screen would otherwise carry for the sake of a button pressed once.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/ota-sources/{kind}/reload
标题：平台 · 重载 OTA 源
风险：高影响写

平台 · 重载 OTA 源（HTTP POST /v2/ota-sources/{kind}/reload）

HTTP：POST /v2/ota-sources/{kind}/reload
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_admin {action:"ota-reload", key:"<key>"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/ota-sources/{kind}/reload"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
- kind（path，必填，enum(catalog | community-backend | built-in-backend | cache-provider)，可选 catalog/community-backend/built-in-backend/cache-provider）: 官方未说明；按字段名与响应核对。

影响：
  - 写操作（维护 OTA 源或触发探测）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 修改/刷新 OTA source 可能改变后台版本/目录数据或触发网络探测；不会直接重启模型，但可能影响后续部署。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Reload Config
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v2/source-probe
标题：平台 · 源探测状态
风险：只读

平台 · 源探测状态（HTTP GET /v2/source-probe）

HTTP：GET /v2/source-probe
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_admin {action:"source-probe"}  · 推荐调用
  gpustack_request {api:"management", method:"GET", path:"/v2/source-probe"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
  （无请求参数）

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Get Status
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v2/source-probe
标题：平台 · 立即探测源
风险：高影响写

平台 · 立即探测源（HTTP POST /v2/source-probe）

HTTP：POST /v2/source-probe
API 面：management｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_admin {action:"source-probe-run"}  · 推荐调用
  gpustack_request {api:"management", method:"POST", path:"/v2/source-probe"}  · 原始通用调用（不能替代 typed 的校验/渲染）

参数：
  （无请求参数）

影响：
  - 写操作（维护 OTA 源或触发探测）：会改变平台配置或资源状态；影响对象与范围见下方说明。
  - 执行前必须先读回目标、写明精确参数/影响并取得用户确认；成功后读回实际状态。
  - 修改/刷新 OTA source 可能改变后台版本/目录数据或触发网络探测；不会直接重启模型，但可能影响后续部署。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    摘要：Probe Now
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v1-openai/models
标题：List Models
风险：只读

List Models

HTTP：GET /v1-openai/models
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"GET", path:"/v1-openai/models", query:"<按下方 query 参数>"}  · 通用调用

参数：
- categories（query，array<string>，默认 []）: Model categories to filter by.
- with_meta（query，boolean|null）: Include model meta information.

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1-openai/chat/completions
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1-openai/chat/completions
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1-openai/chat/completions"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1-openai/completions
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1-openai/completions
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1-openai/completions"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1-openai/responses
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1-openai/responses
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1-openai/responses"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1-openai/embeddings
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1-openai/embeddings
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1-openai/embeddings"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1-openai/audio/transcriptions
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1-openai/audio/transcriptions
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1-openai/audio/transcriptions"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1-openai/audio/speech
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1-openai/audio/speech
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1-openai/audio/speech"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1-openai/images/generations
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1-openai/images/generations
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1-openai/images/generations"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1-openai/images/edits
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1-openai/images/edits
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1-openai/images/edits"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 GET /v1/models
标题：List Models
风险：只读

List Models

HTTP：GET /v1/models
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"GET", path:"/v1/models", query:"<按下方 query 参数>"}  · 通用调用

参数：
- categories（query，array<string>，默认 []）: Model categories to filter by.
- with_meta（query，boolean|null）: Include model meta information.

影响：
  - 只读查询；不修改平台状态、模型配置或运行实例。
  依据：local-inferred
  当前工具门：无写确认门

成功判据：
  - 结果与查询条件一致；注意截断/缺失数据标记。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1/chat/completions
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1/chat/completions
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1/chat/completions"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1/completions
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1/completions
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1/completions"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1/responses
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1/responses
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1/responses"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1/embeddings
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1/embeddings
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1/embeddings"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1/audio/transcriptions
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1/audio/transcriptions
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1/audio/transcriptions"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1/audio/speech
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1/audio/speech
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1/audio/speech"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1/images/generations
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1/images/generations
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1/images/generations"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1/images/edits
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1/images/edits
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1/images/edits"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1/audio/translations
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1/audio/translations
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1/audio/translations"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1/images/variations
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1/images/variations
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1/images/variations"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1/moderations
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1/moderations
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1/moderations"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1/score
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1/score
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1/score"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1/videos/sync
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1/videos/sync
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1/videos/sync"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1/systemone
标题：Proxy Request By Model
风险：推理（占用 GPU）

Proxy Request By Model

HTTP：POST /v1/systemone
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1/systemone"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    原文：Proxy the request to the model instance that is running the model specified in the request body. Uses an inline session instead of SessionDep so the session is released after the initial lookups, preventing long-lived streaming inference responses from holding a database connection.

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 POST /v1/rerank
标题：Rerank
风险：推理（占用 GPU）

Rerank

HTTP：POST /v1/rerank
API 面：inference｜响应提示：HTTP 200/400/401/403/404/409/422/500/503

调用：
  gpustack_request {api:"inference", method:"POST", path:"/v1/rerank"}  · 通用调用

参数：
  （无请求参数）

影响：
  - 推理请求：会占用目标模型/路由的 GPU 与调度资源，可能排队、失败或触发后续计费/审计记录。
  - 不修改模型配置、路由或部署规格；不是无成本的本机检查。
  依据：local-inferred

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

成功判据：
  - 写后重新读取目标与相关状态，确认字段/实例符合预期；不要只凭 HTTP 200。

官方依据：
  - GPUStack OpenAPI v2.3.1 — server:/openapi.json
    说明：官方 OpenAPI 只有 summary，无 description。

来源：OpenAPI v2.3.1 (sha256 cbd38fa5e322…)；local-inferred

---

操作 gpustack_model_plan
标题：生成模型变更计划（只读 + 本地加密快照）
风险：只读（本地会产生计划快照）

计算某模型补丁的差异、保存变更前加密快照，返回 planId；不修改 GPUStack。

调用：
  gpustack_model_plan {modelId:"<id>", patch:{"backend_parameters":["<新值>"]}}
  gpustack_model_plan {action:"list"}

参数：
- modelId（必填，integer）: 目标模型 ID；先读回 id+name。
- patch（必填，object）: 要改的 ModelUpdate 字段，如 {"backend_parameters":[...],"env":{...}}；不要包含拓扑/未知字段。
  另有 1 个可选 body 字段未展开（options）；读全表：action=get + view="full"。

影响：
  - 只读远端模型并写本机加密 plan 快照；不修改模型，也不重启。
  - plan 的 diff 用于确认；注意当前展示可能把长值截断（汇总视图），完整变更应以读回/计划数据核对。
  - 计划会过期：apply 前需重新核对模型 updated_at/规格，发现 stale 会拒绝。
  依据：implementation
  当前工具门：无写确认门

写入前/先决条件：
  - 先 gpustack_models modelId 读回 ID/name/完整规格；确认本轮允许改的 lever；准备 before 快照。

成功判据：
  - 拿到 planId、changedFields/changedRoles、restartRequired、rebuildScope；核对 diff 的完整目标值；将计划与用户确认。

不要这样做：
  - 不要拿 plan 当已执行；不要跳过 apply 直接调用 update_model 后声称事务保护；不要把长 diff 截断当成只有那点变化。

相关：gpustack_model_apply_plan、gpustack_model_rollback、gpustack_update_model、gpustack_model_wait

来源：gpustack_model_plan schema/tool；implementation read-back

---

操作 gpustack_model_apply_plan
标题：应用模型变更计划
风险：高影响写（可能整组重启）

核对 plan 后 PUT 模型规格、必要时整组 restart、等待角色健康并读回；失败自动回滚一次。

调用：
  gpustack_model_apply_plan {planId:"<mp-...>", confirm:true}

参数：
- planId（必填，string）: gpustack_model_plan 返回的 planId（mp-...）；不要手填。
- confirm（必填，boolean）: 必须为 true；只是执行确认，仍需用户批准影响。
  另有 2 个可选 body 字段未展开（timeoutSec、intervalSec）；读全表：action=get + view="full"。

影响：
  - 会 PUT 模型规格；如 rebuildScope=full_group，会重启 prefill/decode/router 全部角色，可能持续数分钟不可用并丢失 KV cache（耗时视配置/diff 而定）。
  - apply 会核对 plan 的规格未漂移；失败按 plan 自动回滚一次并等待，仍失败进入 NEEDS_RECOVERY；不会无限重试。
  - 当前 GPUStack API 没有 role-only 重建，PD 也只能整组；任何改单角色参数都按整组影响批准用户。
  依据：implementation

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：要求 confirm=true（仍不等同于用户授权）

写入前/先决条件：
  - 核对 plan diff、affectedRoles、restartRequired、rebuildScope 与快照指纹；如模型在 plan 后变更需重新生成；确认用户批准具体影响。

成功判据：
  - status=VERIFIED；读回模型 GET 一致、各角色 ready=desired；真实推理通过；记录 planId、before/after 快照与耗时。

不要这样做：
  - 不要在 plan 过期/规格漂移后复用 planId；不要以为只改 decode 就只重启 decode；不要把 apply 失败自动回滚当保证成功（仍可能 NEEDS_RECOVERY）。

相关：gpustack_model_plan、gpustack_model_wait、gpustack_model_rollback、gpustack_logs

来源：gpustack_model_apply_plan schema/state machine；implementation

---

操作 gpustack_model_wait
标题：等待模型角色健康
风险：只读（轮询状态）

等待全部实例或指定角色健康：state=running、restarting_since 清空、role_status desired==ready、实例 running；超时可续等。

调用：
  gpustack_model_wait {modelId:"<id>"}

参数：
- modelId（必填，integer）: 模型 ID。
  另有 3 个可选 body 字段未展开（targetRoles、timeoutSec、intervalSec）；读全表：action=get + view="full"。

影响：
  - 只读轮询，不修改模型/不重启；超时不是错误，可继续 wait。
  - 比旧 gpustack_wait_model 严格：它检查全部角色/实例健康与代际；但需要先确认实例列表非空/读取成功，失败时不要口头保证健康（实现里空列表曾可能被误判）。
  - PD 重启可能持续数分钟，默认 300 秒等待可能不够；超时后先看 logs/state 再续等。
  依据：implementation
  当前工具门：无写确认门

写入前/先决条件：
  - 读回模型与角色当前状态；确认是否有进行中的 restart；区分 waiting 与 stopped。

成功判据：
  - 返回 healthy=true、readyInstances 与各 role ready==desired、restartingSince=null；随后另发一笔真实推理确认（不是只信状态）。

不要这样做：
  - 不要用旧 wait_model 的 state=running 代替角色健康；不要超时后无脑再等——先看 logs/state_message。

相关：gpustack_wait_model、gpustack_models、gpustack_logs、gpustack_model_apply_plan

来源：gpustack_model_wait schema；implementation

---

操作 gpustack_wait_model
标题：等待模型进入 state=running/error（旧接口，易误判就绪）
风险：只读（轮询状态）

轮询模型主状态，超时自动附日志诊断；仅以 state=running/error 为终态，不保证 role ready。

调用：
  gpustack_wait_model {modelId:"<id>"}

参数：
- modelId（必填，integer）: 模型 ID。
  另有 2 个可选 body 字段未展开（timeoutSec、intervalSec）；读全表：action=get + view="full"。

影响：
  - 只读轮询；超时≠失败，返回 timedOut 可重试。
  - 仅以 state=running 终止：可能出现 state=running 但只有部分角色/副本 ready 的提前返回；PD 有角色时不能据此宣布就绪。
  - 到 error/失败实例/超时会拉日志并给 topError；适合启动失败初筛，不替代 gpustack_model_wait。
  依据：implementation
  当前工具门：无写确认门

写入前/先决条件：
  - 优先考虑 gpustack_model_wait；读模型 state/role_status。

成功判据：
  - 看到 timedOut=false 且 state=running；仍需 gpustack_model_wait 确认角色 ready=desired + 实际推理。

不要这样做：
  - 不要因为在 running 就宣称所有角色健康；不要无视 ready_replicas/desired 差异。

相关：gpustack_model_wait、gpustack_logs、gpustack_model_plan

来源：gpustack_wait_model schema；implementation

---

操作 gpustack_logs
标题：按条件读取/过滤模型实例日志
风险：只读（可能很大）

gpustack_logs 支持 modelId/instanceId、tail/previous、pattern/level/since/until/lastN/context/maxChars，并在返回中附 errorSummary。

调用：
  gpustack_logs {instanceId:"<id>", tail:200, pattern:"ERROR|Traceback|OOM|KV", lastN:30}

参数：
  （无请求参数）
  另有 11 个可选 body 字段未展开（instanceId、modelId、previous、tail、pattern、level、since/until、lastN、context、maxMatches、maxChars）；读全表：action=get + view="full"。

影响：
  - 只读日志文本；不改实例/模型。
  - 日志可能很大；过滤只在已读 tail 内，默认 tail 可能漏早期错误；maxChars 截断从头部切会丢最新行。
  - errorSummary 曾把 INFO 的 Available KV cache memory 误报为 KV 不足；看到摘要仍需核对原文与上下文。
  依据：implementation
  当前工具门：无写确认门

写入前/先决条件：
  - 确认 model/instance 角色与代际；启动失败先读 state_message、previous 与当前日志；必要时用小 tail + pattern。

成功判据：
  - 拿到当前代际日志、关键错误行与上下文；必要时用更小时间/关键字复读；结合 state/事件验证根因。

不要这样做：
  - 不要用 maxChars 60k 无筛选地拉巨量日志；不要把 INFO 容量行当 OOM；不要把所有日志整段贴进报告。

相关：GET /v2/model-instances/{id}/logs、gpustack_model_wait、gpustack_wait_model、gpustack_logs

来源：gpustack_logs schema；implementation

---

操作 gpustack_benchmark.report
标题：等待并解读 benchmark（wait/get/results/metrics/compare）
风险：只读（读取/等待压测结果）

压测是异步任务：wait 到终态，先看 validity/完成数，再看 TTFT/inter-token/chunk ITL 与正确负载单位。

调用：
  gpustack_benchmark {action:"wait", benchmarkId:"<id>"}
  gpustack_benchmark {action:"results", benchmarkId:"<id>"}

参数：
- action（必填，string）: wait / get / results / metrics / logs / compare / profiles / list。
  另有 3 个可选 body 字段未展开（benchmarkId、timeoutSec、view）；读全表：action=get + view="full"。

影响：
  - wait/get/results/metrics/logs/compare/profile 是只读；不会启动/停止压测。
  - wait 到终态不等于有效：必须检查 validity.sufficient、successful/incomplete/errored 实际数量与样本量；不完整网格不能选最佳点。
  - load_type=concurrency 时数值是并发流数，不是 req/s；results/report 的单位应与负载类型一致。
  - 历史版本曾出现 metrics 只返回空壳、没有指标的情况；若无数据改 action=results 或看完整 GET。
  依据：implementation
  当前工具门：无写确认门

写入前/先决条件：
  - 创建时记录 benchmarkId 与 dataset/seed/profile；进入解读前确认运行终态。

成功判据：
  - 完成数/错误数/incomplete 清楚；指标来自同一负载和测量口径；报告带 benchmarkId、配置快照与原始数据路径。

不要这样做：
  - 不要把平台 recommended 当最佳；不要把 incomplete=0 但 validity false 当稳定；不要用错误单位横比；不要把 metrics 空结果当无性能。

相关：POST /v2/benchmarks、PATCH /v2/benchmarks/{id}/state、gpustack_benchmark

来源：gpustack_benchmark actions；implementation

---

操作 gpustack_config.set
标题：写入 GPUStack 集群地址（信任锚）
风险：高影响写（本机信任配置）

修改本机 site.json 的 baseUrl；不发远端请求，但改变后续所有请求与 API Key 的去向。

调用：
  gpustack_config {action:"show"}
  gpustack_config {action:"set", baseUrl:"http://<host>:<port>"}

参数：
- action（必填，string，可选 show/set）: show 读取；set 写入 site.json。
  另有 1 个可选 body 字段未展开（baseUrl）；读全表：action=get + view="full"。

影响：
  - 改本机 baseUrl，不修改远端；后续请求和已保存的 GPUStack API Key 会发往新地址。当前无 confirm/审计，模型不应自行切换。
  依据：implementation + code audit

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：不强制 confirm（仍有权限分类）；按流程先取得用户同意

写入前/先决条件：
  - 先 action=show 查看当前 baseUrl 与来源；优先让用户在设置页/CLI 更改；新集群的凭据独立配置。

成功判据：
  - show 显示新 baseUrl；gpustack_test 确认连接、版本、管理/推理接口及身份正确；旧 key 不会误发到新地址。

不要这样做：
  - 不要在未告知用户/未清空旧凭据时改 baseUrl；不要用来绕过环境变量/组织隔离。

相关：gpustack_config、gpustack_test

来源：gpustack_config schema；implementation + code audit

---

操作 gpustack_request.project
标题：用 gpustack_request 调长尾端点 / 字段投影
风险：通用入口（写请求按 confirm/权限）

gpustack_request 可调任意同源 GPUStack 端点；fields/omit/summaryOnly 控制投影，但对字符串形态和缺失路径有坑。

调用：
  gpustack_request {container:"GET", path:"/openapi.json"}

参数：
- path（必填，string）: 集群内绝对路径，只允许同源；不要带 query/hash。
  另有 7 个可选 body 字段未展开（api、method、query、body、fields/omit、summaryOnly、confirm）；读全表：action=get + view="full"。

影响：
  - 读请求不改状态；写请求会改变平台资源，须按最终规范化路径判断权限和 confirm。
  - fields/omit 不命中的旧实现会静默返回空数据；投影结果中缺少目标字段时不要当成“资源不存在”。
  - 超时/截断/非 JSON 不等于请求未发送；写前先对账，不能盲重试。
  依据：implementation

确认：这是写/有副作用操作。调用前向用户说明目标、精确参数与影响并取得同意。
  当前工具门：无写确认门

写入前/先决条件：
  - 先用 search 找 operation；确有必要才用 raw。写前读回目标、核对最终 HTTP 方法与影响；不要用 api 标签绕过写权限。

成功判据：
  - 响应状态/数据与目标字段匹配；写操作读回确认；投影“无数据”要区分真空列表与路径未命中。

不要这样做：
  - 不要绕过 typed 校验/权限；不要在 path 中带查询串；不要把 fields 当字符串数组/误用 items[..] 未知语法；不要重试未知结果的写。

相关：gpustack_manual、GET /openapi.json、gpustack_models

来源：gpustack_request schema；implementation
