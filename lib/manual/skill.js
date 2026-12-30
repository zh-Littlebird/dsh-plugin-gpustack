/**
 * Native DSH skill for the GPUStack operations manual.
 *
 * The profile's skill catalog only receives name + description; the full
 * playbook loads on demand through DSH's `skill` tool. Detailed operation cards
 * stay in gpustack_manual and the bundled resource directory.
 */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const MANUAL_ROOT = fileURLToPath(new URL('../../manual/', import.meta.url))

function definition() {
  return {
    name: 'gpustack-manual',
    description:
      'Use before any GPUStack operation: look up exact parameters and effects, restart/route/delete safety, PD readiness, benchmark and log caveats, official v2.3.1 sources. 做 GPUStack 部署、调参、路由、压测或排错前先读。',
    source: 'runtime',
    provider: 'dsh-plugin-gpustack',
    content: readFileSync(fileURLToPath(new URL('../../manual/SKILL.md', import.meta.url)), 'utf8'),
    resourceBase: { kind: 'directory', path: MANUAL_ROOT },
    invocation: { modelInvocable: true, userInvocable: true },
  }
}

export function registerManualSkill(skills) {
  if (!skills || typeof skills.register !== 'function') return undefined
  return skills.register(definition())
}

export function attachManualSkill(ctx) {
  if (ctx && typeof ctx.inject === 'function') {
    ctx.inject(['skills'], (scope) => registerManualSkill(scope.skills))
    return
  }
  registerManualSkill(ctx?.skills)
}

