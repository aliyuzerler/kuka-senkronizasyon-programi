import { describe, expect, it } from 'vitest'
const { runNetworkExperiment, validate } = require('../network-sim.cjs')
const { registerNetworkExperiment } = require('../ipc.cjs')

type Profile = 'clean' | 'delay' | 'jitter' | 'loss' | 'drift' | 'reorder' | 'combined'
const request = (profile: Profile, robotCount = 3, seed = 42) => ({ schemaVersion: 1, command: 'network_experiment', robotCount, seed, profile })

describe('Phase 09 deterministic virtual network', () => {
  it('replays bit-for-bit with the same seed, changes jitter with a different seed, and orders its event clock', () => {
    const first = runNetworkExperiment(request('combined', 6, 42))
    const again = runNetworkExperiment(request('combined', 6, 42))
    const changed = runNetworkExperiment(request('combined', 6, 43))
    expect(again).toEqual(first)
    expect(changed.events).not.toEqual(first.events)
    expect(first.events).toHaveLength(60)
    expect(first.events.every((event: { eventTimeNs: number }, i: number) => i === 0 || first.events[i - 1].eventTimeNs <= event.eventTimeNs)).toBe(true)
    expect(first.finalSimTimeNs).toBe(first.events.at(-1).eventTimeNs)
  })

  it.each([1, 3, 6])('bounds %i virtual robots to 10 sent messages each', robotCount => {
    const result = runNetworkExperiment(request('clean', robotCount))
    expect(result.robots).toHaveLength(robotCount)
    expect(result.events).toHaveLength(robotCount * 10)
    expect(result.robots.every((robot: { sent: number; accepted: number; lost: number; rejectedStale: number }) => robot.sent === 10 && robot.accepted === 10 && robot.lost === 0 && robot.rejectedStale === 0)).toBe(true)
    expect(result.events.every((event: { receiveTimeNs: number; sendTimeNs: number }) => event.receiveTimeNs - event.sendTimeNs === 2_000_000)).toBe(true)
  })

  it('applies each fault as an observable virtual message or clock effect', () => {
    const clean = runNetworkExperiment(request('clean'))
    const delayed = runNetworkExperiment(request('delay'))
    const jitter = runNetworkExperiment(request('jitter'))
    const loss = runNetworkExperiment(request('loss'))
    const drift = runNetworkExperiment(request('drift'))
    const reorder = runNetworkExperiment(request('reorder'))
    const combined = runNetworkExperiment(request('combined'))
    expect(clean.robots[0].meanAcceptedDelayNs).toBe(2_000_000)
    expect(delayed.robots[0].meanAcceptedDelayNs).toBe(8_000_000)
    expect(jitter.events.some((event: { delayNs: number }) => event.delayNs !== 2_000_000)).toBe(true)
    expect(jitter.events.every((event: { delayNs: number }) => event.delayNs >= 0 && event.delayNs <= 4_000_000)).toBe(true)
    expect(loss.robots.every((robot: { lost: number; accepted: number }) => robot.lost === 1 && robot.accepted === 9)).toBe(true)
    expect(drift.robots.every((robot: { finalDeviceClockErrorNs: number }) => robot.finalDeviceClockErrorNs === 9_000)).toBe(true)
    expect(reorder.robots.every((robot: { rejectedStale: number }) => robot.rejectedStale === 1)).toBe(true)
    expect(reorder.events.filter((event: { sequence: number; disposition: string }) => event.sequence === 2).every((event: { disposition: string }) => event.disposition === 'rejected_stale')).toBe(true)
    expect(combined.robots.every((robot: { lost: number; rejectedStale: number; finalDeviceClockErrorNs: number }) => robot.lost === 1 && robot.rejectedStale === 1 && robot.finalDeviceClockErrorNs === 9_000)).toBe(true)
  })

  it('never accepts an older per-robot sequence after a newer one', () => {
    const result = runNetworkExperiment(request('combined', 6))
    for (const robot of result.robots) {
      const accepted = result.events.filter((event: { robotId: string; disposition: string }) => event.robotId === robot.robotId && event.disposition === 'accepted')
      expect(accepted.map((event: { sequence: number }) => event.sequence)).toEqual([...accepted.map((event: { sequence: number }) => event.sequence)].sort((a, b) => a - b))
      expect(robot.sent).toBe(robot.accepted + robot.lost + robot.rejectedStale)
    }
  })

  it('rejects unsupported schema, robot count, seed, fault and extra commands', () => {
    for (const bad of [
      { ...request('clean'), schemaVersion: 2 }, { ...request('clean'), robotCount: 7 },
      { ...request('clean'), robotCount: 0 }, { ...request('clean'), seed: -1 },
      { ...request('clean'), seed: 2 ** 32 }, { ...request('clean'), seed: 1.5 },
      { ...request('clean'), profile: 'move' }, { ...request('clean'), write: true }
    ]) expect(() => validate(bad)).toThrow('rejected')
  })

  it('allows only the trusted Electron frame and exact request shape', async () => {
    const frame = { url: 'file:///studio/dist/index.html' }
    const webContents = { mainFrame: frame }
    const event = { sender: webContents, senderFrame: frame }
    let handler: (...args: unknown[]) => Promise<unknown> = async () => undefined
    registerNetworkExperiment({ handle: (_channel: string, fn: typeof handler) => { handler = fn } }, () => ({ webContents }), frame.url, runNetworkExperiment)
    const result = await handler(event, request('reorder', 1)) as { robots: unknown[] }
    expect(result.robots).toHaveLength(1)
    await expect(handler({ sender: {}, senderFrame: frame }, request('clean'))).rejects.toThrow('rejected')
    await expect(handler(event, request('clean'), 'extra')).rejects.toThrow('rejected')
    await expect(handler(event, { ...request('clean'), command: 'move' })).rejects.toThrow('rejected')
  })
})
