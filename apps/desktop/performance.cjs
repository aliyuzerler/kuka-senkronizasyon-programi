// Phase 16 host measurements. 12/24 equivalents are independent six-robot sessions, never one robot group.
const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { runCoordination } = require('./coordination.cjs')
const { runResilience } = require('./resilience.cjs')

const root = path.resolve(__dirname, '..', '..')
const prefix = path.join(root, '.pixi', 'envs', 'default')
const python = path.join(prefix, process.platform === 'win32' ? 'python.exe' : 'bin/python')
const physicsScript = path.join(root, 'core', 'physics', 'step_benchmark.py')
const PHYSICS_SHA256 = '5a352903cae32b8923cfa539335764f9b84ca9db603245ffef87849b341c1887'
const REPETITIONS_PER_SAMPLE = 50

function validate(request) {
  if (!request || typeof request !== 'object' || Array.isArray(request) ||
      Object.keys(request).sort().join(',') !== 'command,iterations,robotCount,schemaVersion,sessionCount' ||
      request.schemaVersion !== 1 || request.command !== 'benchmark_virtual' ||
      ![1, 3, 6].includes(request.robotCount) || ![1, 2, 4].includes(request.sessionCount) ||
      ![100, 200, 500].includes(request.iterations) ||
      (request.sessionCount > 1 && request.robotCount !== 6)) throw new Error('Performance request rejected')
  return request
}

function summarize(values) {
  if (!Array.isArray(values) || values.length === 0 || values.some(value => !Number.isFinite(value) || value < 0)) {
    throw new Error('Invalid latency samples')
  }
  const ordered = [...values].sort((a, b) => a - b)
  const rank = percent => ordered[Math.ceil(ordered.length * percent / 100) - 1]
  return { count: ordered.length, p50: rank(50), p95: rank(95), p99: rank(99), max: ordered.at(-1) }
}

function benchmarkCore(input) {
  const request = validate(input)
  const coordinate = { schemaVersion: 1, command: 'coordinate_virtual', robotCount: request.robotCount, scenario: 'normal' }
  const resilience = { schemaVersion: 1, command: 'run_virtual_resilience', robotCount: request.robotCount,
    scenario: 'link_loss', operatorAction: 'none' }
  for (let warmup = 0; warmup < 20; warmup++) {
    runCoordination(coordinate); runResilience(resilience)
  }
  const rssSamples = [{ iteration: 0, rssBytes: process.memoryUsage().rss, heapUsedBytes: process.memoryUsage().heapUsed }]
  const cpuStart = process.cpuUsage()
  const wallStart = process.hrtime.bigint()
  const latencyNs = []
  let eventCount = 0
  const period = Math.max(1, Math.floor(request.iterations / 10))
  for (let iteration = 0; iteration < request.iterations; iteration++) {
    const before = process.hrtime.bigint()
    for (let repeat = 0; repeat < REPETITIONS_PER_SAMPLE; repeat++) {
      for (let session = 0; session < request.sessionCount; session++) {
        eventCount += runCoordination(coordinate).timeline.length
        eventCount += runResilience(resilience).timeline.length
      }
    }
    latencyNs.push(Number(process.hrtime.bigint() - before))
    if ((iteration + 1) % period === 0) {
      const memory = process.memoryUsage()
      rssSamples.push({ iteration: iteration + 1, rssBytes: memory.rss, heapUsedBytes: memory.heapUsed })
    }
  }
  const measuredWallNs = Number(process.hrtime.bigint() - wallStart)
  const cpu = process.cpuUsage(cpuStart)
  return { schemaVersion: 1, command: 'benchmark_virtual', source: 'measured_host_virtual_sessions',
    mode: 'simulation', robotCountPerSession: request.robotCount, independentSessionCount: request.sessionCount,
    totalVirtualRobotInstances: request.robotCount * request.sessionCount, iterations: request.iterations,
    repetitionsPerSample: REPETITIONS_PER_SAMPLE,
    workPerSession: ['phase10_virtual_barrier_normal', 'phase15_virtual_link_loss'],
    measuredWallNs, processCpuNs: (cpu.user + cpu.system) * 1000, eventCount,
    workloadLatencyNs: summarize(latencyNs), rssSamples }
}

function benchmarkPhysics(replicaCount, steps = 1000) {
  if (![1, 2, 4].includes(replicaCount) || ![100, 500, 1000].includes(steps)) throw new Error('Physics benchmark request rejected')
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(python)) return reject(new Error('MuJoCo ortamı kurulu değil; pixi install gerekli'))
    const env = { ...process.env, PATH: path.join(prefix, 'Library', 'bin') + path.delimiter + process.env.PATH }
    const child = spawn(python, [physicsScript], { windowsHide: true, env, stdio: ['pipe', 'pipe', 'pipe'] })
    let output = ''
    let settled = false
    const finish = (error, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (error) reject(error)
      else resolve(value)
    }
    const timer = setTimeout(() => { child.kill(); finish(new Error('Physics benchmark timeout')) }, 15_000)
    child.on('error', finish)
    child.stdout.on('data', chunk => {
      output += chunk.toString()
      if (output.length > 100_000) { child.kill(); finish(new Error('Physics benchmark reply too large')) }
    })
    child.on('close', code => {
      try {
        const reply = JSON.parse(output.trim())
        if (code !== 0) throw new Error(reply.error || 'Physics benchmark failed')
        if (reply.schemaVersion !== 1 || reply.command !== 'benchmark_grip_steps' ||
            reply.source !== 'phase13_six_pad_fixture_replicas' || reply.engine !== 'MuJoCo' ||
            reply.fixtureSha256 !== PHYSICS_SHA256 || reply.replicaCount !== replicaCount ||
            reply.stepsPerReplica !== steps || reply.stepLatencyNs.count !== replicaCount * steps ||
            !Array.isArray(reply.rssSamples)) throw new Error('Invalid physics benchmark reply')
        finish(null, reply)
      } catch (error) { finish(error) }
    })
    child.stdin.end(JSON.stringify({ schemaVersion: 1, command: 'benchmark_grip_steps', replicaCount, steps }) + '\n')
  })
}

async function runPerformance(request) {
  validate(request)
  const core = benchmarkCore(request)
  const physics = await benchmarkPhysics(request.sessionCount)
  return { ...core, physics }
}

module.exports = { validate, summarize, benchmarkCore, benchmarkPhysics, runPerformance }
