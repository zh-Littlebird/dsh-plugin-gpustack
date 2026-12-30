/** `gpustack_manual`: read the GPUStack operation manual on demand. */

import { defineTool } from '../tool.js'
import { S } from '../schema.js'
import { GpuStackError } from '../errors.js'
import { getCatalog, renderCard, renderIndex, resolveOperation, searchOperations, summarizeCard } from './catalog.js'

const OUTPUT_SCHEMA = S.object({
  action: S.string({ required: true }),
  count: S.integer({ required: true }),
  text: S.string({ required: true }),
  card: S.any(),
  results: S.array(S.any(), { required: true }),
})

function renderSources() {
  const catalog = getCatalog()
  const lines = [
    `GPUStack 操作手册来源 · manual v${catalog.manualVersion} · 目标 ${catalog.targetVersion}`,
    `OpenAPI sha256：${catalog.openapiSha256}`,
    `官方 model-management skill commit：${catalog.skillCommit}`,
    '',
    '口径：契约（方法/路径/字段/枚举）来自官方 OpenAPI；效果描述优先官方 v2.3.1 skill/gotchas，其次官方文档，并显式标注经验参考/本地推断。官方没有说明的字段/行为不冒充官方。',
    '',
  ]
  for (const source of catalog.sources) {
    lines.push(`- ${source.title}`, `  ${source.url}`, ...(source.note ? [`  ${source.note}`] : []), ...(source.license ? [`  许可：${source.license}`] : []))
  }
  lines.push('', '注意：上游 main 已演进到 2.4，官方 main skill 含 v2.3.1 没有的路径/前置条件头；本手册固定 v2.3.1 口径，未混用。')
  return lines.join('\n')
}

function invalid(message, hint) {
  return new GpuStackError('INVALID_ARGS', hint ? `${message} 提示：${hint}` : message, { hint })
}

export function registerManualTool(ctx, deps) {
  ctx.tools.register(
    defineTool({
      name: 'gpustack_manual',
      description:
        'GPUStack 操作手册：先 search，再 get 一张操作卡，查看该操作的参数、影响、确认要求、成功判据与官方依据；覆盖全部 271 个 OpenAPI 操作及任务工作流。' +
        'index 看目录，sources 看官方版本与许可。做任何写操作前先 get；读操作也建议先确认口径。',
      parameters: S.object(
        {
          action: S.string({
            description: 'index（目录）/ search（查操作）/ get（读一张卡）/ sources（官方来源与许可）。',
            enum: ['index', 'search', 'get', 'sources'],
            required: true,
          }),
          query: S.string({ description: 'search：关键词，如 "重启模型 影响"、"路由 targets"、"压测"、"PD 角色"。' }),
          id: S.string({ description: 'get：操作 id 或别名，如 "POST /v2/models/{id}/restart"、"gpustack_model_plan"。' }),
          domain: S.string({ description: '可选：限定域，如 models、routes、benchmarks、workflow、instances。' }),
          limit: S.integer({ description: 'search：最多返回几项，默认 8，最大 20。' }),
          view: S.string({ description: 'get：brief（默认，关键参数）/ full（全部字段）。', enum: ['brief', 'full'] }),
        },
        { additionalProperties: false },
      ),
      output: {
        schema: OUTPUT_SCHEMA,
        render: (_args, value) => [{ type: 'text', text: value.text }],
      },
      async execute(args) {
        const action = args.action
        if (action === 'index') {
          return { action, count: getCatalog().operations.length, text: renderIndex(), results: [] }
        }
        if (action === 'sources') {
          return { action, count: getCatalog().sources.length, text: renderSources(), results: [] }
        }
        if (action === 'search') {
          if (typeof args.query !== 'string' || args.query.trim().length === 0) {
            throw invalid('参数不合法：search 需要 query', '例如 {"action":"search","query":"重启模型 影响"}')
          }
          const result = searchOperations(args.query, { limit: args.limit, domain: args.domain })
          if (result.matches.length === 0) {
            return {
              action,
              count: 0,
              results: [],
              text: `没有找到与 ${JSON.stringify(result.query)} 匹配的操作。\n可先 action="index" 看操作域，或换更短的词（重启、模型的参数、路由、压测、日志、PD）。`,
            }
          }
          const lines = [`搜索 “${result.query}”：找到 ${result.total} 个操作，显示 ${result.matches.length} 个（按相关度）。`]
          result.matches.forEach((m, i) => {
            lines.push('', `${i + 1}) ${m.id} · ${m.title} [${m.risk}]`, `   ${m.summary}`, `   先看影响：${m.impact}`)
          })
          lines.push('', '选一个后：gpustack_manual {action:"get", id:"<上面的 id>"}')
          return { action, count: result.total, results: result.matches, text: lines.join('\n') }
        }
        if (action === 'get') {
          if (typeof args.id !== 'string' || args.id.trim().length === 0) {
            throw invalid('参数不合法：get 需要 id', '先 action="search" 找到操作 id。')
          }
          const card = resolveOperation(args.id)
          if (card === undefined) {
            const fallback = searchOperations(args.id, { limit: 5 })
            const suggestions =
              fallback.matches.length > 0
                ? `相近操作：${fallback.matches.map((m) => m.id).join('、')}`
                : '先用 action="search" 或 action="index" 找到正确 id。'
            throw invalid(`未知操作 id：${args.id}`, suggestions)
          }
          return { action, count: 1, card: summarizeCard(card), results: [], text: renderCard(card, { view: args.view ?? 'brief' }) }
        }
        throw invalid(`未知 action：${String(action)}`, '可选 index、search、get、sources。')
      },
    }),
  )
}
