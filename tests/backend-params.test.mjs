/** Unit tests: backend-parameter normalization (token split -> one per line). */

import assert from 'node:assert/strict'
import { buildModelSpec } from '../lib/spec.js'
import {
  backendParametersWithNewline,
  countBackendParameterEntries,
  describeBackendParameters,
  isBackendParameterFlag,
  normalizeBackendParameters,
} from '../lib/backend-params.js'
import { expectCode } from './helpers.mjs'

// --- flag detection ---------------------------------------------------------

assert.equal(isBackendParameterFlag('--quantization'), true)
assert.equal(isBackendParameterFlag('-f'), true)
assert.equal(isBackendParameterFlag('-1'), false)
assert.equal(isBackendParameterFlag('ascend'), false)

// --- folding ----------------------------------------------------------------

assert.deepEqual(
  normalizeBackendParameters([
    '--quantization',
    'ascend',
    '--data-parallel-size',
    '1',
    '--tensor-parallel-size',
    '2',
    '--enable-expert-parallel',
  ]),
  ['--quantization ascend', '--data-parallel-size 1', '--tensor-parallel-size 2', '--enable-expert-parallel'],
)

// Idempotent: input that is already one parameter per entry is untouched.
const lines = [
  '--quantization ascend',
  '--max-model-len 1048576',
  '--enable-auto-tool-choice',
  '--compilation-config {"cudagraph_mode":"FULL_DECODE_ONLY"}',
]
assert.deepEqual(normalizeBackendParameters(lines), lines)
assert.deepEqual(normalizeBackendParameters(normalizeBackendParameters(['--a', '1', '--b'])), ['--a 1', '--b'])

// "=" form and pre-quoted values are preserved verbatim.
assert.deepEqual(normalizeBackendParameters(['--max-model-len=16384', '--runner', 'pooling']), [
  '--max-model-len=16384',
  '--runner pooling',
])
assert.deepEqual(normalizeBackendParameters([`--engram-config '{"cpu_offload":true}'`]), [
  `--engram-config '{"cpu_offload":true}'`,
])

// Negative numbers stay values; blank entries are dropped.
assert.deepEqual(normalizeBackendParameters(['--seed', '-1', '', '   ']), ['--seed -1'])
assert.deepEqual(normalizeBackendParameters([]), [])

// --- argument errors --------------------------------------------------------

await expectCode(Promise.resolve().then(() => normalizeBackendParameters('--a 1')), 'INVALID_ARGS')
await expectCode(Promise.resolve().then(() => normalizeBackendParameters([1])), 'INVALID_ARGS')
await expectCode(Promise.resolve().then(() => normalizeBackendParameters(['ascend', '--quantization'])), 'INVALID_ARGS')

// --- counting / notes -------------------------------------------------------

assert.equal(countBackendParameterEntries(['--a', '1', '', '--b']), 3)
assert.deepEqual(backendParametersWithNewline(['--chat-template', '{% for m in messages %}\n{{ m }}']), [
  '{% for m in messages %}⏎{{ m }}',
])
assert.match(describeBackendParameters(['--a', '1'], ['--a 1']) ?? '', /合并/)
assert.equal(describeBackendParameters(['--a 1'], ['--a 1']), null)
assert.match(describeBackendParameters(null, ['--chat-template {%\nx %}']) ?? '', /换行/)

// --- buildModelSpec folds the top level and PD roles -------------------------

const spec = buildModelSpec({
  name: 'demo',
  source: 'huggingface',
  huggingfaceRepoId: 'a/b',
  backendParameters: ['--quantization', 'ascend', '--max-model-len', '1048576'],
  extra: {
    roles: [
      { name: 'prefill', backend_parameters: ['--max-model-len', '1048576', '--tensor-parallel-size 8'] },
      { name: 'router' },
    ],
  },
})
assert.deepEqual(spec.backend_parameters, ['--quantization ascend', '--max-model-len 1048576'])
assert.deepEqual(spec.roles[0].backend_parameters, ['--max-model-len 1048576', '--tensor-parallel-size 8'])
assert.equal(spec.roles[1].name, 'router')
assert.equal(spec.roles[1].backend_parameters, undefined)

console.log('backend-params tests passed')
