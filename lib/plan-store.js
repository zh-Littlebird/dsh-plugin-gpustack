/**
 * Encrypted local store for model configuration plans and snapshots.
 *
 * A plan contains the complete pre-change spec, including env values. Those
 * values are therefore encrypted at rest with AES-256-GCM under a per-profile
 * key (mode best-effort 0600). Only non-secret plan metadata is echoed by the
 * tools; env diffs always use "***".
 */

import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { GpuStackError } from './errors.js'
import { atomicWriteFile, ensureDir } from './fs-util.js'

const KEY_BYTES = 32
const PLAN_ID = /^mp-[a-z0-9-]{6,80}$/

export class PlanStore {
  /** @param {{dataDir: string, debug?: (message: string) => void}} options */
  constructor(options) {
    this.dir = join(options.dataDir, 'model-plans')
    this.keyFile = join(this.dir, '.key')
    this.debug = options.debug ?? (() => {})
  }

  #checkId(planId) {
    if (typeof planId !== 'string' || !PLAN_ID.test(planId)) {
      throw new GpuStackError('INVALID_ARGS', 'planId 格式不合法', {
        hint: 'planId 形如 mp-xxxx；先用 gpustack_model_plan action=list 查真实值。',
      })
    }
    return planId
  }

  async #key(create) {
    let text
    try {
      text = await readFile(this.keyFile, 'utf8')
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error
      if (!create) return null
      await ensureDir(this.dir, 0o700)
      const key = randomBytes(KEY_BYTES)
      await atomicWriteFile(this.keyFile, `${key.toString('base64')}\n`, 0o600)
      return key
    }
    const key = Buffer.from(text.trim(), 'base64')
    if (key.length !== KEY_BYTES) {
      throw new GpuStackError('PLAN_STORE_INVALID', '模型计划库主密钥格式无效', {
        hint: `恢复 ${this.keyFile}，或删除该计划库后重新生成计划。`,
      })
    }
    return key
  }

  #encrypt(key, planId, text) {
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key, iv, { authTagLength: 16 })
    cipher.setAAD(Buffer.from(planId, 'utf8'))
    const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
    return { iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: data.toString('base64') }
  }

  #decrypt(key, planId, entry) {
    try {
      const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(entry.iv, 'base64'), { authTagLength: 16 })
      decipher.setAAD(Buffer.from(planId, 'utf8'))
      decipher.setAuthTag(Buffer.from(entry.tag, 'base64'))
      return Buffer.concat([decipher.update(Buffer.from(entry.data, 'base64')), decipher.final()]).toString('utf8')
    } catch (error) {
      throw new GpuStackError('PLAN_STORE_INVALID', `模型计划 ${planId} 解密失败`, {
        hint: '计划库密钥不匹配或文件损坏；请重新生成计划，不要继续应用未知快照。',
        cause: error,
      })
    }
  }

  /** Persist one plan atomically. */
  async save(plan) {
    const planId = this.#checkId(plan?.planId)
    await ensureDir(this.dir, 0o700)
    const key = await this.#key(true)
    const encrypted = this.#encrypt(key, planId, JSON.stringify(plan))
    const document = { version: 1, planId, encrypted }
    await atomicWriteFile(join(this.dir, `${planId}.json.enc`), `${JSON.stringify(document)}\n`, 0o600)
    return plan
  }

  /** Read and decrypt one plan; a missing or tampered plan is a hard error. */
  async get(planId) {
    const id = this.#checkId(planId)
    let text
    try {
      text = await readFile(join(this.dir, `${id}.json.enc`), 'utf8')
    } catch (error) {
      if (error?.code === 'ENOENT') {
        throw new GpuStackError('PLAN_NOT_FOUND', `找不到模型计划：${id}`, {
          hint: '用 gpustack_model_plan action=list 查看本机保存的 planId；计划不会跨数据目录共享。',
        })
      }
      throw error
    }
    let document
    try {
      document = JSON.parse(text)
    } catch (error) {
      throw new GpuStackError('PLAN_STORE_INVALID', `模型计划文件格式无效：${id}`, {
        hint: '不要重放未知计划；重新生成计划。',
        cause: error,
      })
    }
    if (document?.version !== 1 || document?.planId !== id || typeof document?.encrypted?.data !== 'string') {
      throw new GpuStackError('PLAN_STORE_INVALID', `模型计划文件头无效：${id}`, { hint: '重新生成计划。' })
    }
    const key = await this.#key(false)
    if (key === null) {
      throw new GpuStackError('PLAN_STORE_INVALID', '模型计划库缺少主密钥', {
        hint: `恢复 ${this.keyFile} 后重试；没有主密钥无法安全恢复旧 env/规格。`,
      })
    }
    let plan
    try {
      plan = JSON.parse(this.#decrypt(key, id, document.encrypted))
    } catch (error) {
      if (error instanceof GpuStackError) throw error
      throw new GpuStackError('PLAN_STORE_INVALID', `模型计划 ${id} 内容无效`, {
        hint: '重新生成计划；不要用损坏的快照回滚。',
        cause: error,
      })
    }
    if (plan?.planId !== id || typeof plan?.modelId !== 'number') {
      throw new GpuStackError('PLAN_STORE_INVALID', `模型计划 ${id} 内容与索引不一致`, { hint: '重新生成计划。' })
    }
    return plan
  }

  /** Merge state-machine fields and persist. */
  async update(planId, patch) {
    const current = await this.get(planId)
    const next = { ...current, ...patch, updatedAt: new Date().toISOString() }
    await this.save(next)
    return next
  }

  /** Lightweight newest-first listing without exposing candidate/spec values. */
  async list(limit = 20) {
    let names
    try {
      names = await readdir(this.dir)
    } catch (error) {
      if (error?.code === 'ENOENT') return []
      throw error
    }
    const ids = names.filter((name) => name.endsWith('.json.enc')).map((name) => name.slice(0, -9))
    const plans = []
    for (const id of ids) {
      try {
        const plan = await this.get(id)
        plans.push({
          planId: plan.planId,
          modelId: plan.modelId,
          modelName: plan.modelName,
          status: plan.status,
          createdAt: plan.createdAt,
          updatedAt: plan.updatedAt,
          changedFields: plan.changedFields,
          changedRoles: plan.changedRoles,
          restartRequired: plan.restartRequired,
          rebuildScope: plan.rebuildScope,
        })
      } catch (error) {
        this.debug(`plan store skipped unreadable ${id}: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
    return plans.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, Math.max(1, limit))
  }
}

