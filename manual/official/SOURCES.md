# 官方资料与许可

本目录保存编写 GPUStack 操作手册时使用的官方资料，**版本固定为 GPUStack v2.3.1**，与 GPUStack v2.3.1 的 API 口径一致；没有混入 GPUStack 2.3.2 / main 的新增字段或流程。

| 资料 | 上游 | 版本 / 定位 | 许可 |
|---|---|---|---|
| `../source/openapi-v2.3.1.json` | 集群 `/openapi.json` 的本地快照（v2.3.1） | 203 paths / 271 operations / 451 schemas；sha256 canonical `cbd38fa5e322af3cb2d724738f7e0119ef3b44be3f1207822fb946301b3820de` | GPUStack 项目 Apache-2.0；见 `LICENSE-APACHE-2.0.txt` |
| `gpustack-model-management/SKILL.md`、`references/api.md`、`references/gotchas.md` | https://github.com/gpustack/gpustack/tree/00a18479434a120974f29930171e77f82e1d99f2/skills/gpustack-model-management | 官方 Agent skill 的 v2.3.1 对应提交 `00a18479434a120974f29930171e77f82e1d99f2`；不是 main 的 2.4 版本 | Apache-2.0；见 `LICENSE-APACHE-2.0.txt` |

## 使用边界

- OpenAPI 提供**契约**（方法、路径、参数、schema）；官方 skill 提供 v2.3.1 **流程与副作用/坑点**；二者都不足的地方（例如冷启动耗时、路由目标整体替换的误操作风险）在操作卡里明确标为“经验参考/本地推断”，不冒充官方。
- 官网 `docs.gpustack.ai/2.3/` 作为使用文档入口，不逐段复制（避免文档漂移与版权负担）。
- 官方 skill 的 `references/api.md` 里对 `POST /v2/model-routes/{id}/add-targets` 写明 **“Body is a bare JSON list of targets. Replaces the whole set, like PUT.”**；`restart` 写明 replaces every instance，无 role-only restart；`DELETE /v2/models/{id}` 可能返回 **200 + null**。这些是本手册最高优先级的操作影响来源。
- 重新生成操作卡：`node scripts/build-manual.mjs`（从 OpenAPI + `manual/overrides.json` + `lib/manual/impact.js` 生成 `manual/reference.md` 与 `manual/catalog.json`）。

## 更新资料时

1. 先确认实际 GPUStack 版本与 `/openapi.json`，更新 `lib/manual/catalog.js` 的 `TARGET_VERSION`、`OPENAPI_SHA256`、`SKILL_COMMIT`；
2. 同步替换本目录三个来源与许可文件；不要只改其一；
3. 跑 `node scripts/build-manual.mjs` 与 `node tests/run.mjs`；覆盖测试会阻止缺卡。
