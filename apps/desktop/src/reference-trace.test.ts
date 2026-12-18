import { describe, expect, it } from 'vitest'
const { loadReferenceJointTrace } = require('../reference-trace.cjs')
const { registerReferenceTrace } = require('../ipc.cjs')

describe('pinned reference joint samples', () => {
  it('loads ordered robot-specific samples without claiming controller telemetry', () => {
    const trace = loadReferenceJointTrace()
    expect(trace.source).toBe('illustrative_joint_samples')
    expect(trace.robotCount).toBe(6)
    expect(trace.samples.map((sample: { sampleTimeNs: number }) => sample.sampleTimeNs)).toEqual([0, 1_000_000_000, 2_000_000_000])
    expect(trace.samples[1].jointRadiansByRobot[0][0]).toBeCloseTo(Math.PI / 2)
    expect(trace.samples[1].jointRadiansByRobot[1][0]).toBeCloseTo(-Math.PI / 2)
    expect(trace.samples[1].jointRadiansByRobot[2][0]).toBe(0)
  })
  it('allows read only from the application main frame', async () => {
    const frame = { url: 'file:///studio/dist/index.html' }
    const webContents = { mainFrame: frame }
    const event = { sender: webContents, senderFrame: frame }
    let handler: (...args: unknown[]) => Promise<unknown> = async () => undefined
    registerReferenceTrace({ handle: (_channel: string, fn: typeof handler) => { handler = fn } }, () => ({ webContents }), frame.url,
      async () => ({ source: 'illustrative_joint_samples' }))
    expect(await handler(event)).toEqual({ source: 'illustrative_joint_samples' })
    await expect(handler({ sender: {}, senderFrame: frame })).rejects.toThrow('rejected')
    await expect(handler(event, { filePath: 'C:/robot.dat' })).rejects.toThrow('rejected')
  })
})
