/** Release metadata tests: manifest, engines, and runtime version stay aligned. */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PLUGIN_VERSION } from '../lib/config.js'

const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))

assert.equal(manifest.name, 'dsh-plugin-gpustack')
assert.equal(manifest.version, '1.4.1')
assert.equal(PLUGIN_VERSION, manifest.version, 'runtime PLUGIN_VERSION must match package.json')
assert.equal(manifest.engines?.dsh, '^0.4.0-rc.1')
assert.equal(manifest.engines?.node, '^24.22.3 || >=26.13.1')
assert.equal(manifest.peerDependencies?.['@deepseek-ai/cordis'], '>=4.3.0 <5.0.0')

console.log('package metadata tests passed')
