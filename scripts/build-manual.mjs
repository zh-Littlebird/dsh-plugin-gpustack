#!/usr/bin/env node
/**
 * Build the human-readable GPUStack operations manual from the pinned OpenAPI +
 * curated v2.3.1 guidance, and verify complete operation coverage.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { getCatalog, renderCard, renderIndex } from '../lib/manual/catalog.js'

const manualRoot = fileURLToPath(new URL('../manual/', import.meta.url))
const openapi = JSON.parse(readFileSync(join(manualRoot, 'source', 'openapi-v2.3.1.json'), 'utf8'))
const catalog = getCatalog()
const expected = []
for (const [path, methods] of Object.entries(openapi.paths)) {
  for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
    const op = methods[method]
    if (op && typeof op === 'object' && op.operationId) expected.push(`${method.toUpperCase()} ${path}`)
  }
}
const apiCards = catalog.operations.filter((card) => card.kind === 'api')
const documentIds = new Set(apiCards.map((card) => card.id))
const missing = expected.filter((id) => !documentIds.has(id))
const extra = [...documentIds].filter((id) => !expected.includes(id))
const bad = []
for (const card of catalog.operations) {
  if (!card.id || !card.title || !card.summary) bad.push(`${card.id}: missing id/title/summary`)
  if (!Array.isArray(card.params)) bad.push(`${card.id}: params must be array`)
  if (!Array.isArray(card.impact) || card.impact.length === 0) bad.push(`${card.id}: empty impact`)
  if (!Array.isArray(card.calls) || card.calls.length === 0) bad.push(`${card.id}: missing calls`)
  if (!card.risk) bad.push(`${card.id}: missing risk`)
}
if (missing.length || extra.length || bad.length) {
  console.error('manual build failed')
  if (missing.length) console.error('OpenAPI operations without cards:', missing)
  if (extra.length) console.error('API cards without operations:', extra)
  for (const line of bad) console.error(line)
  process.exit(1)
}

mkdirSync(manualRoot, { recursive: true })
const lines = [
  '# GPUStack 操作手册（完整参考）',
  '',
  '> 本文件由 `scripts/build-manual.mjs` 从 `manual/source/openapi-v2.3.1.json`、`manual/overrides.json`、`lib/manual/impact.js` 生成。',
  '> 与模型侧 `gpustack_manual` 共用同一目录；不要手改本文件。',
  '',
  renderIndex(catalog),
  '',
  '## 官方来源与许可',
  '',
  ...catalog.sources.map((s) => `- **${s.title}** — ${s.url}${s.note ? `。${s.note}` : ''}${s.license ? `（${s.license}）` : ''}`),
  '',
  '## 操作卡',
  '',
]
for (const card of catalog.operations) lines.push('---', '', renderCard(card, { view: 'brief' }), '')
writeFileSync(join(manualRoot, 'reference.md'), lines.join('\n'))
writeFileSync(
  join(manualRoot, 'catalog.json'),
  `${JSON.stringify(
    {
      schemaVersion: catalog.schemaVersion,
      plugin: catalog.plugin,
      manualVersion: catalog.manualVersion,
      targetVersion: catalog.targetVersion,
      openapiSha256: catalog.openapiSha256,
      skillCommit: catalog.skillCommit,
      generatedAt: catalog.generatedAt,
      domains: catalog.domains,
      sources: catalog.sources,
      operations: catalog.operations,
    },
    null,
    2,
  )}\n`,
)
console.log(`built manual/reference.md + manual/catalog.json: ${catalog.operations.length} cards (${expected.length}/${expected.length} OpenAPI operations covered, ${catalog.operations.filter((c) => c.kind === 'workflow').length} workflows)`)

