const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const { readFileSync } = require('node:fs')
const path = require('node:path')
const binary = process.env.MRS_CORE_BINARY || path.resolve(__dirname, '..', 'build-ninja', process.platform === 'win32' ? 'mrs_core.exe' : 'mrs_core')
function call(input) {
  const result = spawnSync(binary, [], { input: input.trim() + '\n', encoding: 'utf8', maxBuffer: 1_000_000, windowsHide: true })
  if (result.error) throw result.error
  return { code: result.status, text: result.stdout.trim(), data: JSON.parse(result.stdout.trim()) }
}
for (const [file, count, fault] of [
  ['phase03-one.json', 1, 'none'],
  ['phase03-three.json', 3, 'disconnect'],
  ['phase02-six.json', 6, 'none'],
  ['phase03-six-stale.json', 6, 'stale'],
  ['phase03-reconnect.json', 6, 'reconnect']
]) {
  const input = readFileSync(path.resolve(__dirname, '..', '..', 'scenarios', file), 'utf8')
  const first = call(input), second = call(input)
  assert.equal(first.code, 0)
  assert.equal(first.text, second.text)
  assert.equal(first.data.schemaVersion, 1)
  assert.equal(first.data.mode, 'simulation')
  assert.equal(first.data.robotCount, count)
  assert.equal(first.data.simTimeNs, 1_100_000_000)
  assert(first.data.timeline.every(step => step.robots.length === count))
  assert.deepEqual([...new Set(first.data.timeline[0].robots.map(r => r.id))].length, count)
  assert(first.data.timeline.every(step => step.robots.every(r => r.simTimeNs === step.simTimeNs)))
  assert(first.data.timeline.at(-1).robots.every(r => r.source === 'simulation' && !r.kssVersion && !r.modelId && Object.values(r.capabilities).every(v => v === null)))
  assert(first.data.timeline.at(-1).robots.every(r => r.network.version === 1 && !r.network.profinet.configured && !r.network.tcp.configured && r.network.profinet.role === null && r.network.tcp.host === null))
  const last = first.data.timeline.at(-1).robots.at(-1)
  assert.equal(last.quality, fault === 'stale' ? 'stale' : fault === 'disconnect' ? 'disconnected' : 'good')
  if (fault === 'reconnect') assert.equal(last.state, 'idle')
  console.log('PASS', count, fault, 'deterministic JSON, virtual time, unique IDs, unknown capabilities, expected quality')
}
for (const input of ['{', '{"schemaVersion":1,"command":"move"}', '{"schemaVersion":2,"command":"health"}',
  '{"schemaVersion":1,"command":"scenario","robotCount":25,"fault":"none"}',
  '{"schemaVersion":1,"command":"scenario","robotCount":7,"fault":"none"}',
  '{"schemaVersion":1,"command":"scenario","robotCount":6,"fault":"motion"}',
  '{"schemaVersion":1,"command":"health","extra":true}', 'x'.repeat(5000)]) {
  const response = call(input)
  assert.equal(response.code, 3)
  assert.equal(response.data.error, 'unsupported_request')
}
console.log('PASS malformed, unsupported, wrong version, invalid count/fault, extra field, oversized input rejected')
