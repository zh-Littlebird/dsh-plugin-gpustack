/**
 * `gpustack_chat`: OpenAI-compatible inference against a GPUStack model.
 *
 * Two families of endpoints share the tool because they share the same
 * authorization and the same acceptance-check purpose:
 * - JSON modes (chat / completions / responses / embeddings / rerank / score /
 *   image generation) send a JSON body;
 * - file modes (transcriptions, image edits) send multipart, and speech returns
 *   binary audio, which is written into the plugin data directory.
 */

import { join } from 'node:path'
import { defineTool } from '../tool.js'
import { S } from '../schema.js'
import { GpuStackError } from '../errors.js'
import { requireScope } from '../permissions.js'
import { renderJson, truncateText } from './common.js'
import { NULLABLE_INTEGER, NULLABLE_STRING, USAGE_TOKENS_SCHEMA } from './schemas.js'

const MESSAGE_SCHEMA = S.object(
  {
    role: S.string({ required: true, description: 'system / user / assistant', enum: ['system', 'user', 'assistant'] }),
    content: S.string({ required: true, description: '消息文本。' }),
  },
  { additionalProperties: false },
)

/** Non-chat modes, their endpoint, and how the request body travels. */
const MODES = {
  completions: { path: '/v1/completions', kind: 'json', summary: '文本补全' },
  responses: { path: '/v1/responses', kind: 'json', summary: 'Responses API' },
  embeddings: { path: '/v1/embeddings', kind: 'json', summary: '向量嵌入' },
  rerank: { path: '/v1/rerank', kind: 'json', summary: '重排' },
  score: { path: '/v1/score', kind: 'json', summary: '打分（body 透传）' },
  'image-generate': { path: '/v1/images/generations', kind: 'json', summary: '文生图' },
  'image-edit': { path: '/v1/images/edits', kind: 'multipart', field: 'image', summary: '图像编辑（需本地文件）' },
  transcribe: { path: '/v1/audio/transcriptions', kind: 'multipart', field: 'file', summary: '语音转写（需本地文件）' },
  translations: { path: '/v1/audio/translations', kind: 'multipart', field: 'file', summary: '语音翻译（需本地文件）' },
  moderations: { path: '/v1/moderations', kind: 'json', summary: '内容审核' },
  videos: { path: '/v1/videos/sync', kind: 'json', summary: '视频生成（同步）' },
  systemone: { path: '/v1/systemone', kind: 'json', summary: 'GPUStack 扩展推理端点（body 透传）' },
  speech: { path: '/v1/audio/speech', kind: 'binary', summary: '语音合成（落盘为音频文件）' },
}

const MIME = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  webm: 'audio/webm',
  ogg: 'audio/ogg',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
}

function mimeOf(path) {
  const extension = path.toLowerCase().split('.').pop() ?? ''
  return MIME[extension] ?? 'application/octet-stream'
}

const OUTPUT_SCHEMA = S.object(
  {
    mode: S.string({ required: true }),
    model: S.string({ required: true }),
    content: S.string({ required: true }),
    reasoningContent: NULLABLE_STRING,
    finishReason: NULLABLE_STRING,
    usage: USAGE_TOKENS_SCHEMA,
    data: S.any({ description: '非 chat 模式的 JSON 响应（脱敏后）。' }),
    text: NULLABLE_STRING,
    filePath: NULLABLE_STRING,
    bytes: NULLABLE_INTEGER,
    contentType: NULLABLE_STRING,
    status: NULLABLE_INTEGER,
    durationMs: S.integer({ required: true }),
    requestId: NULLABLE_STRING,
    hint: NULLABLE_STRING,
  },
  { additionalProperties: false },
)

function textOfContent(content) {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part
        if (part !== null && typeof part === 'object' && typeof part.text === 'string') return part.text
        return ''
      })
      .join('')
  }
  return ''
}

function usageOf(usage) {
  if (usage === null || typeof usage !== 'object') return null
  return {
    promptTokens: typeof usage.prompt_tokens === 'number' ? usage.prompt_tokens : null,
    completionTokens: typeof usage.completion_tokens === 'number' ? usage.completion_tokens : null,
    totalTokens: typeof usage.total_tokens === 'number' ? usage.total_tokens : null,
    cachedTokens:
      typeof usage.prompt_tokens_details?.cached_tokens === 'number' ? usage.prompt_tokens_details.cached_tokens : null,
  }
}

const EMPTY_USAGE = { promptTokens: null, completionTokens: null, totalTokens: null, cachedTokens: null }

function render(value) {
  if (value.mode !== 'chat') {
    const lines = [`推理模式 ${value.mode} · 模型 ${value.model}`]
    if (value.filePath !== null) {
      const size = typeof value.bytes === 'number' ? `${value.bytes} 字节` : '大小未知'
      lines.push(`  已保存：${value.filePath}（${size}${value.contentType ? `，${value.contentType}` : ''}）`)
    }
    if (value.text !== null) lines.push('响应文本：', truncateText(value.text, 8_000))
    else if (value.data !== null) lines.push('响应：', renderJson(value.data, 6_000))
    lines.push(`耗时: ${value.durationMs} ms`)
    if (value.hint !== null) lines.push('', value.hint)
    return [{ type: 'text', text: lines.join('\n') }]
  }
  const lines = [`模型 ${value.model} 的推理结果：`]
  if (value.finishReason !== null) lines.push(`  finish_reason: ${value.finishReason}`)
  if (value.usage.totalTokens !== null) {
    lines.push(
      `  用量: prompt=${value.usage.promptTokens ?? '?'} completion=${value.usage.completionTokens ?? '?'} total=${value.usage.totalTokens}`,
    )
  }
  lines.push('', truncateText(value.content, 8_000))
  if (value.reasoningContent !== null && value.reasoningContent.length > 0) {
    lines.push('', '（推理过程）', truncateText(value.reasoningContent, 2_000))
  }
  lines.push('', `耗时: ${value.durationMs} ms`)
  if (value.hint !== null) lines.push('', value.hint)
  return [{ type: 'text', text: lines.join('\n') }]
}

function promptText(args) {
  if (typeof args.prompt === 'string' && args.prompt.length > 0) return args.prompt
  if (Array.isArray(args.messages) && args.messages.length > 0) {
    return args.messages.map((message) => `${message.role}: ${message.content}`).join('\n')
  }
  return ''
}

/** Build the JSON body for one non-chat JSON mode. */
function jsonBody(mode, args) {
  const prompt = promptText(args)
  const maxTokens = typeof args.maxTokens === 'number' ? Math.max(1, Math.floor(args.maxTokens)) : 256
  switch (mode) {
    case 'completions':
      if (prompt.length === 0) throw new GpuStackError('INVALID_ARGS', 'completions 模式需要 prompt')
      return { model: args.model, prompt, max_tokens: maxTokens, stream: false }
    case 'responses':
      if (prompt.length === 0) throw new GpuStackError('INVALID_ARGS', 'responses 模式需要 prompt 或 messages')
      return { model: args.model, input: prompt, max_output_tokens: maxTokens }
    case 'embeddings':
      if (prompt.length === 0) throw new GpuStackError('INVALID_ARGS', 'embeddings 模式需要 prompt（输入文本）')
      return { model: args.model, input: prompt }
    case 'rerank': {
      if (prompt.length === 0) throw new GpuStackError('INVALID_ARGS', 'rerank 模式需要 prompt（查询文本）')
      const documents = Array.isArray(args.documents) ? args.documents : []
      if (documents.length === 0) throw new GpuStackError('INVALID_ARGS', 'rerank 模式需要非空 documents 数组')
      return { model: args.model, query: prompt, documents }
    }
    case 'score':
      return { ...(args.extra !== undefined && args.extra !== null ? args.extra : {}), model: args.model }
    case 'image-generate': {
      if (prompt.length === 0) throw new GpuStackError('INVALID_ARGS', 'image-generate 模式需要 prompt')
      const body = { model: args.model, prompt }
      if (args.size !== undefined) body.size = args.size
      if (typeof args.n === 'number') body.n = Math.max(1, Math.floor(args.n))
      return body
    }
    case 'moderations':
      if (prompt.length === 0) throw new GpuStackError('INVALID_ARGS', 'moderations 模式需要 prompt（待审核文本）')
      return { model: args.model, input: prompt }
    case 'videos':
      if (prompt.length === 0) throw new GpuStackError('INVALID_ARGS', 'videos 模式需要 prompt')
      return { model: args.model, prompt }
    case 'systemone':
      return { ...(args.extra !== undefined && args.extra !== null ? args.extra : {}), model: args.model }
    default:
      throw new GpuStackError('INVALID_ARGS', `未知推理模式：${mode}`)
  }
}

/** Register the chat tool. */
export function registerChatTool(ctx, deps) {
  ctx.tools.register(
    defineTool({
      name: 'gpustack_chat',
      description:
        '用 OpenAI 兼容接口跑一次真实推理，作为部署后的验收手段（默认 mode=chat → POST /v1/chat/completions）。' +
        'model 必须是 /v1/models 里的路由名（effective_name）或模型名，实例名、worker 名一律不行。' +
        '给 prompt（单轮）或 messages（多轮）；默认 maxTokens=256、非流式。' +
        'mode 还支持 completions / responses / embeddings / rerank / score / image-generate / moderations / videos / systemone（JSON），' +
        'image-edit / transcribe / translations（multipart，需 filePath 指向本机文件），speech（返回音频并落盘到插件数据目录）。' +
        '该调用受「推理调用」权限开关控制（关闭后仍可做只读运维）。' +
        '404/model not found 先查 gpustack_models 与 /v1/models；401/403 查 Key 的 scope、allowed_model_names 与模型 access_policy。',
      parameters: S.object(
        {
          model: S.string({ required: true, description: '模型名或路由名（/v1/models 返回的 id）。' }),
          mode: S.string({
            description: '推理模式，默认 chat。',
            enum: ['chat', ...Object.keys(MODES)],
          }),
          prompt: S.string({ description: '单轮输入；与 messages 二选一（rerank 模式下是查询文本）。' }),
          messages: S.array(MESSAGE_SCHEMA, { description: '多轮消息数组；与 prompt 二选一。' }),
          maxTokens: S.integer({ description: '最大生成 token 数，默认 256。' }),
          temperature: S.number({ description: '采样温度，如 0.2。' }),
          topP: S.number({ description: 'top_p。' }),
          documents: S.array(S.string(), { description: 'rerank 模式的候选文档数组。' }),
          filePath: S.string({ description: 'image-edit / transcribe 的本地文件绝对路径（multipart 上传）。' }),
          language: S.string({ description: 'transcribe 的语言提示，如 zh。' }),
          voice: S.string({ description: 'speech 的音色，如 alloy。' }),
          size: S.string({ description: 'image-generate 的尺寸，如 1024x1024。' }),
          n: S.integer({ description: 'image-generate 的生成张数。' }),
          extra: S.any({ description: '额外请求体字段（对象），如 score 模式的自定义结构。' }),
          timeoutMs: S.integer({ description: '请求超时（毫秒），默认用插件配置。' }),
        },
        { additionalProperties: false },
      ),
      output: {
        schema: OUTPUT_SCHEMA,
        render: (_args, value) => render(value),
      },
      async execute(args, exec) {
        const mode = args.mode ?? 'chat'
        const { settings, transport, client } = await deps.context()
        requireScope(settings, 'inference')

        if (mode !== 'chat') {
          const spec = MODES[mode]
          if (spec === undefined) {
            throw new GpuStackError('INVALID_ARGS', `未知推理模式：${mode}`, {
              hint: `可用模式：chat、${Object.keys(MODES).join('、')}。`,
            })
          }
          const base = {
            mode,
            model: args.model,
            content: '',
            reasoningContent: null,
            finishReason: null,
            usage: EMPTY_USAGE,
            data: null,
            text: null,
            filePath: null,
            bytes: null,
            contentType: null,
            status: null,
            durationMs: 0,
            requestId: null,
            hint: null,
          }

          if (spec.kind === 'binary') {
            if (typeof args.prompt !== 'string' || args.prompt.length === 0) {
              throw new GpuStackError('INVALID_ARGS', 'speech 模式需要 prompt（要合成的文本）')
            }
            const result = await transport.download(
              {
                api: 'inference',
                method: 'POST',
                path: spec.path,
                body: { model: args.model, input: args.prompt, voice: args.voice ?? 'alloy' },
                signal: exec.signal,
                timeoutMs: args.timeoutMs,
              },
              {
                dir: join(settings.dataDir, 'downloads'),
                fileName: `speech-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.mp3`,
                maxBytes: settings.config.maxResponseBytes,
              },
            )
            deps.record('gpustack_chat', { api: 'inference', method: 'POST', path: spec.path, ok: true, binary: true })
            return {
              ...base,
              filePath: result.filePath,
              bytes: result.bytes,
              contentType: result.contentType || null,
              status: result.status,
              durationMs: result.durationMs,
              hint: '音频已落盘；如果需要特定采样率/格式，用 gpustack_request 或客户端直连。',
            }
          }

          if (spec.kind === 'multipart') {
            if (typeof args.filePath !== 'string' || args.filePath.trim().length === 0) {
              throw new GpuStackError('INVALID_ARGS', `${mode} 模式需要 filePath（本地文件绝对路径）`, {
                hint: '例如 {"mode":"transcribe","model":"whisper","filePath":"C:/audio/a.wav"}。',
              })
            }
            const fields = { model: args.model }
            if (mode === 'image-edit') {
              if (typeof args.prompt !== 'string' || args.prompt.length === 0) {
                throw new GpuStackError('INVALID_ARGS', 'image-edit 模式需要 prompt')
              }
              fields.prompt = args.prompt
              if (args.size !== undefined) fields.size = String(args.size)
              if (typeof args.n === 'number') fields.n = String(Math.max(1, Math.floor(args.n)))
            } else if (args.language !== undefined) {
              fields.language = String(args.language)
            }
            const filePath = args.filePath.trim()
            const response = await transport.request({
              api: 'inference',
              method: 'POST',
              path: spec.path,
              form: {
                fields,
                files: [{ field: spec.field, path: filePath, filename: filePath.split(/[\\/]/).pop(), contentType: mimeOf(filePath) }],
              },
              allowText: true,
              allowTruncated: true,
              includeText: true,
              signal: exec.signal,
              timeoutMs: args.timeoutMs,
            })
            deps.record('gpustack_chat', { api: 'inference', method: 'POST', path: spec.path, ok: true, multipart: true })
            return {
              ...base,
              data: response.json,
              text: response.json === null ? (response.text ?? '') : null,
              status: response.status,
              durationMs: response.durationMs,
              requestId: response.requestId,
            }
          }

          const body = jsonBody(mode, args)
          if (args.temperature !== undefined && spec.kind === 'json') body.temperature = args.temperature
          if (args.topP !== undefined) body.top_p = args.topP
          const response = await client.request({
            api: 'inference',
            method: 'POST',
            path: spec.path,
            body,
            allowText: true,
            allowTruncated: true,
            includeText: true,
            signal: exec.signal,
            timeoutMs: args.timeoutMs,
          })
          deps.record('gpustack_chat', { api: 'inference', method: 'POST', path: spec.path, ok: true })
          const payload = response.json
          const content =
            payload !== null && typeof payload === 'object'
              ? typeof payload.output_text === 'string'
                ? payload.output_text
                : typeof payload.text === 'string'
                  ? payload.text
                  : ''
              : ''
          return {
            ...base,
            data: payload,
            text: payload === null ? (response.text ?? '') : null,
            status: response.status,
            durationMs: response.durationMs,
            requestId: response.requestId,
            usage: usageOf(payload?.usage) ?? EMPTY_USAGE,
            content,
            hint:
              mode === 'embeddings'
                ? '向量数组可能很长，已截断输出；需要完整向量请用 gpustack_request 并注意 maxBytes。'
                : null,
          }
        }

        const messages =
          args.messages !== undefined
            ? args.messages.map((message) => ({ role: message.role, content: message.content }))
            : args.prompt !== undefined
              ? [{ role: 'user', content: args.prompt }]
              : null
        if (messages === null || messages.length === 0) {
          throw new GpuStackError('INVALID_ARGS', '需要 prompt 或非空 messages', {
            hint: '单轮用 {"model":"<name>","prompt":"ping"}；多轮用 messages。',
          })
        }
        const body = {
          model: args.model,
          messages,
          max_tokens: typeof args.maxTokens === 'number' ? Math.max(1, Math.floor(args.maxTokens)) : 256,
          stream: false,
        }
        if (args.temperature !== undefined) body.temperature = args.temperature
        if (args.topP !== undefined) body.top_p = args.topP

        const result = await client.chat(body, { signal: exec.signal, timeoutMs: args.timeoutMs })
        const payload = result.json ?? {}

        if (payload !== null && typeof payload === 'object' && typeof payload.error === 'object' && payload.error !== null) {
          throw new GpuStackError('INFERENCE_ERROR', `推理失败：${payload.error.message ?? '未知错误'}`, {
            hint: '上游错误被原样透出；同时核对 Key 的模型授权与实例日志。',
          })
        }

        const choice = Array.isArray(payload.choices) ? payload.choices[0] : null
        const message = choice !== null && typeof choice === 'object' ? choice.message ?? {} : {}
        const content = textOfContent(message.content)
        const reasoning =
          typeof message.reasoning_content === 'string'
            ? message.reasoning_content
            : typeof message.reasoning === 'string'
              ? message.reasoning
              : null
        const usage = usageOf(payload.usage) ?? EMPTY_USAGE

        deps.record('gpustack_chat', {
          api: 'inference',
          method: 'POST',
          path: '/v1/chat/completions',
          status: result.status,
          ok: true,
          durationMs: result.durationMs,
        })

        return {
          mode: 'chat',
          model: typeof payload.model === 'string' ? payload.model : args.model,
          content,
          reasoningContent: reasoning,
          finishReason: typeof choice?.finish_reason === 'string' ? choice.finish_reason : null,
          usage,
          data: null,
          text: null,
          filePath: null,
          bytes: null,
          contentType: null,
          status: result.status,
          durationMs: result.durationMs,
          requestId: result.requestId,
          hint:
            content.length === 0
              ? '返回内容为空：检查模型输出参数与实例日志；思考模型可能只产出 reasoning_content。'
              : null,
        }
      },
    }),
  )
}
