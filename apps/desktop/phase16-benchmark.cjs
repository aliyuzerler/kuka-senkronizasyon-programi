const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { runPerformance, benchmarkCore } = require('./performance.cjs')

const root = path.resolve(__dirname, '..', '..')
const seconds = process.argv[2] === undefined ? 60 : Number(process.argv[2])
if (![10, 60, 120].includes(seconds)) throw new Error('Soak duration must be 10, 60 or 120 seconds')

async function main() {
  const cases = [
    { robotCount: 1, sessionCount: 1 }, { robotCount: 3, sessionCount: 1 },
    { robotCount: 6, sessionCount: 1 }, { robotCount: 6, sessionCount: 2 },
    { robotCount: 6, sessionCount: 4 }
  ]
  const matrix = []
  for (const input of cases) {
    const repeats = []
    for (let repeat = 0; repeat < 5; repeat++) {
      const result = await runPerformance({ schemaVersion: 1, command: 'benchmark_virtual', ...input, iterations: 200 })
      repeats.push({ repeat: repeat + 1, ...result })
    }
    matrix.push({ ...input, totalVirtualRobotInstances: input.robotCount * input.sessionCount,
      description: input.sessionCount === 1 ? 'single_supported_virtual_group' : 'independent_six_robot_session_replicas',
      repeats })
    console.log(`MEASURED ${input.robotCount} × ${input.sessionCount} independent session(s), 5 repeats`)
  }

  const soakRequest = { schemaVersion: 1, command: 'benchmark_virtual', robotCount: 6, sessionCount: 1, iterations: 500 }
  const start = process.hrtime.bigint()
  const targetNs = BigInt(seconds) * 1_000_000_000n
  const samples = [{ elapsedNs: 0, rssBytes: process.memoryUsage().rss, heapUsedBytes: process.memoryUsage().heapUsed }]
  let batches = 0
  let totalWorkEvents = 0
  let totalIterations = 0
  while (process.hrtime.bigint() - start < targetNs) {
    const result = benchmarkCore(soakRequest)
    batches++
    totalIterations += result.iterations * result.repetitionsPerSample
    totalWorkEvents += result.eventCount
    const memory = process.memoryUsage()
    samples.push({ elapsedNs: Number(process.hrtime.bigint() - start), rssBytes: memory.rss,
      heapUsedBytes: memory.heapUsed, batchWallNs: result.measuredWallNs,
      batchCpuNs: result.processCpuNs, batchLatencyNs: result.workloadLatencyNs })
    if (batches % 20 === 0) console.log(`SOAK ${Math.round(samples.at(-1).elapsedNs / 1e9)}s, ${batches} batches`)
  }
  const values = samples.map(sample => sample.rssBytes)
  const report = {
    schemaVersion: 1, source: 'measured_host_virtual_sessions', measuredAtUtc: new Date().toISOString(),
    environment: { platform: process.platform, arch: process.arch, nodeVersion: process.version,
      cpuModel: os.cpus()[0]?.model ?? 'unknown', logicalCpuCount: os.cpus().length,
      totalSystemMemoryBytes: os.totalmem(), note: 'Other desktop load and OS scheduling were not controlled.' },
    robotLimitPerSession: 6, matrix,
    soak: { request: soakRequest, requestedDurationSeconds: seconds, actualDurationNs: samples.at(-1).elapsedNs,
      batchCount: batches, totalWorkloadRepetitions: totalIterations, totalWorkEvents,
      startRssBytes: values[0], endRssBytes: values.at(-1), peakRssBytes: Math.max(...values), samples }
  }
  const output = path.join(root, 'reports', 'FAZ-16-benchmark-raw.json')
  fs.writeFileSync(output, JSON.stringify(report, null, 2))
  console.log(`PASS benchmark written: ${output}; ${batches} soak batches; ${seconds}s target`)
}

main().catch(error => { console.error(error); process.exitCode = 1 })
