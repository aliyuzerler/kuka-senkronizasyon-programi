import { describe, expect, it } from 'vitest'
const { validate, summarize, benchmarkCore, benchmarkPhysics } = require('../performance.cjs')
const { registerPerformance } = require('../ipc.cjs')
const request = (robotCount = 6, sessionCount = 1, iterations = 100) =>
  ({ schemaVersion: 1, command: 'benchmark_virtual', robotCount, sessionCount, iterations })

describe('Phase 16 measured host benchmark contract', () => {
  it('uses exact nearest-rank percentiles and preserves max', () => {
    expect(summarize(Array.from({ length: 100 }, (_, i) => i + 1))).toEqual({ count: 100, p50: 50, p95: 95, p99: 99, max: 100 })
    expect(summarize([5, 1, 3])).toEqual({ count: 3, p50: 3, p95: 5, p99: 5, max: 5 })
    expect(() => summarize([])).toThrow()
    expect(() => summarize([1, Number.NaN])).toThrow()
  })

  it('keeps the application robot count at six while allowing isolated six-robot replicas', () => {
    expect(() => validate(request(6, 4))).not.toThrow()
    for (const bad of [
      request(12), request(24), request(7), request(0), request(2), request(1, 2), request(6, 3),
      request(6, 1, 1), { ...request(), schemaVersion: 2 }, { ...request(), host: '192.0.2.1' },
      { ...request(), write: true }, { ...request(), command: 'move' }
    ]) expect(() => validate(bad)).toThrow('rejected')
  })

  it.each([[1, 1, 1], [3, 1, 3], [6, 1, 6], [6, 2, 12], [6, 4, 24]])
  ('measures %i robots per session × %i independent sessions', (robotCount, sessionCount, total) => {
    const reply = benchmarkCore(request(robotCount, sessionCount))
    expect(reply.mode).toBe('simulation')
    expect(reply.totalVirtualRobotInstances).toBe(total)
    expect(reply.robotCountPerSession).toBeLessThanOrEqual(6)
    expect(reply.repetitionsPerSample).toBe(50)
    expect(reply.workloadLatencyNs.count).toBe(100)
    expect(reply.workloadLatencyNs.p50).toBeLessThanOrEqual(reply.workloadLatencyNs.p95)
    expect(reply.workloadLatencyNs.p95).toBeLessThanOrEqual(reply.workloadLatencyNs.p99)
    expect(reply.workloadLatencyNs.p99).toBeLessThanOrEqual(reply.workloadLatencyNs.max)
    expect(reply.measuredWallNs).toBeGreaterThan(0)
    expect(reply.processCpuNs).toBeGreaterThanOrEqual(0)
    expect(reply.eventCount).toBeGreaterThan(0)
    expect(reply.rssSamples).toHaveLength(11)
    expect(reply.rssSamples.every((point: { rssBytes: number }) => point.rssBytes > 0)).toBe(true)
  })

  it('measures actual MuJoCo steps and process RSS for one and two independent fixtures', async () => {
    for (const replicas of [1, 2]) {
      const reply = await benchmarkPhysics(replicas, 100)
      expect(reply.engine).toBe('MuJoCo')
      expect(reply.replicaCount).toBe(replicas)
      expect(reply.stepLatencyNs.count).toBe(replicas * 100)
      expect(reply.stepLatencyNs.p50).toBeLessThanOrEqual(reply.stepLatencyNs.p95)
      expect(reply.physicsTimestepNs).toBe(5_000_000)
      expect(reply.rssSamples.every((point: { rssBytes: number }) => point.rssBytes > 0)).toBe(true)
    }
    expect(() => benchmarkPhysics(3)).toThrow('rejected')
  })

  it('rejects foreign Electron frames and extra arguments', async () => {
    const frame = { url: 'file:///studio/dist/index.html' }
    const webContents = { mainFrame: frame }
    const event = { sender: webContents, senderFrame: frame }
    let handler: (...args: unknown[]) => Promise<unknown> = async () => undefined
    registerPerformance({ handle: (_channel: string, fn: typeof handler) => { handler = fn } }, () => ({ webContents }), frame.url,
      async (value: unknown) => value)
    expect(await handler(event, request())).toEqual(request())
    await expect(handler({ sender: {}, senderFrame: frame }, request())).rejects.toThrow('rejected')
    await expect(handler(event, request(), 'extra')).rejects.toThrow('rejected')
    await expect(handler(event, { ...request(), write: true })).rejects.toThrow('rejected')
  })
})
