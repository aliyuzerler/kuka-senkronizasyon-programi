import { describe, expect, it } from 'vitest'
const { FIXTURE_SHA256, validate, loadFixture, runTrajectory } = require('../trajectory.cjs')
const { registerTrajectory } = require('../ipc.cjs')
const request = (robotCount = 6, requestedDurationNs: number | null = null) => ({ schemaVersion: 1, command: 'plan_reference_fixture', robotCount, requestedDurationNs })

describe('Phase 11 reference trajectory process boundary', () => {
  it('loads the pinned six-path fixture with 1–6 robot slots', () => {
    const fixture = loadFixture()
    expect(FIXTURE_SHA256).toHaveLength(64)
    expect(fixture.paths.map((path: { robotId: string; kind: string }) => [path.robotId, path.kind])).toEqual([
      ['R01', 'PTP'], ['R02', 'LIN'], ['R03', 'CIRC'], ['R04', 'PTP'], ['R05', 'LIN'], ['R06', 'CIRC']
    ])
  })

  it('rejects unknown versions, commands, robot counts, durations and extra fields', () => {
    expect(() => validate(request())).not.toThrow()
    for (const bad of [
      { ...request(), schemaVersion: 2 }, { ...request(), command: 'move' },
      { ...request(), robotCount: 0 }, { ...request(), robotCount: 7 },
      { ...request(), requestedDurationNs: -1 }, { ...request(), requestedDurationNs: 1.5 },
      { ...request(), requestedDurationNs: 4_000_000_000 }, { ...request(), host: '192.0.2.1' }
    ]) expect(() => validate(bad)).toThrow('rejected')
  })

  it('runs Pinocchio for six paths, retimes to 2 s and rejects a 1 s request', async () => {
    const planned = await runTrajectory(request())
    expect(planned.paths).toHaveLength(6)
    expect(planned.commonDurationNs).toBe(1_681_701_038)
    expect(planned.paths.every((path: { samples: { sampleTimeNs: number }[]; maxSampledTcpErrorM: number }) => path.samples.length === 21 && path.samples.at(-1)?.sampleTimeNs === planned.commonDurationNs && path.maxSampledTcpErrorM < 1e-7)).toBe(true)
    const longer = await runTrajectory(request(3, 2_000_000_000))
    expect(longer.commonDurationNs).toBe(2_000_000_000)
    expect(longer.paths.map((path: { kind: string }) => path.kind)).toEqual(['PTP', 'LIN', 'CIRC'])
    await expect(runTrajectory(request(6, 1_000_000_000))).rejects.toThrow('duration_below_limit')
  }, 20_000)

  it('accepts only the application frame at IPC', async () => {
    const frame = { url: 'file:///studio/dist/index.html' }
    const webContents = { mainFrame: frame }
    const event = { sender: webContents, senderFrame: frame }
    let handler: (...args: unknown[]) => Promise<unknown> = async () => undefined
    registerTrajectory({ handle: (_channel: string, fn: typeof handler) => { handler = fn } }, () => ({ webContents }), frame.url,
      async (value: unknown) => value)
    expect(await handler(event, request(3, null))).toEqual(request(3, null))
    await expect(handler({ sender: {}, senderFrame: frame }, request())).rejects.toThrow('rejected')
    await expect(handler(event, request(), 'extra')).rejects.toThrow('rejected')
    await expect(handler(event, { ...request(), write: true })).rejects.toThrow('rejected')
  })
})
