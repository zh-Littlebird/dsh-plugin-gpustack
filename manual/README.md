# GPUStack 操作手册

面向人和模型的 GPUStack v2.3.1 操作说明。模型侧入口：

```json
{"action":"index"}
{"action":"search","query":"重启模型 影响"}
{"action":"get","id":"POST /v2/models/{id}/restart"}
{"action":"get","id":"POST /v2/model-routes/{id}/add-targets","view":"full"}
{"action":"sources"}
```

- 工具：`gpustack_manual`；DSH 原生 skill：`gpustack-manual`（先读 `SKILL.md`）。
- 内容：**271 个 OpenAPI 操作 + 8 个工作流卡**，每卡有参数、影响、先决条件、成功判据、禁区与官方依据。
- 生成物：`reference.md`（完整人类版）、`catalog.json`（完整数据）。不要手改这两个文件；改 `overrides.json` / `impact.js` 后运行 `node scripts/build-manual.mjs`。
- 来源与许可：见 [`official/SOURCES.md`](./official/SOURCES.md)。固定 v2.3.1，不混用 main/2.4。
- 人工维护：`SKILL.md`（模型入口）、`overrides.json`（策划卡片与 workflow）、`lib/manual/*`（代码）。

安全提醒：卡片写的是**影响**，不是授权。执行任何写之前仍需先读回目标并向用户确认；`confirm=true` 只是工具的门，不是用户同意。

