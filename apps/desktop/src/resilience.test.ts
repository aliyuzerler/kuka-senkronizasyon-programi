import { describe, expect, it } from 'vitest'
const { runResilience, validate, checksum } = require('../resilience.cjs')
const { registerResilience } = require('../ipc.cjs')
const request = (scenario = 'normal', robotCount = 6, operatorAction = 'none') =>
  ({ schemaVersion: 1, command: 'run_virtual_resilience', robotCount, scenario, operatorAction })
const faults = [
  ['coordinator_crash', 'supervisor_heartbeat_timeout', 90_000_000],
  ['link_loss', 'link_timeout', 90_000_000],
  ['controller_freeze', 'controller_heartbeat_timeout', 90_000_000],
  ['data_corruption', 'checksum_mismatch', 70_000_000]
] as const

describe('Phase 15 virtual group cancellation and restart interlock', () => {
  it.each([1, 3, 6])('completes an unfailed %i-robot group with monotonic events', robotCount => {
    const reply = runResilience(request('normal', robotCount))
    expect(reply.mode).toBe('simulation')
    expect(reply.groupState).toBe('completed')
    expect(reply.restartLocked).toBe(false)
    expect(reply.timeline.map((event: { simTimeNs: number }) => event.simTimeNs)).toEqual(
      [...reply.timeline.map((event: { simTimeNs: number }) => event.simTimeNs)].sort((a, b) => a - b))
    expect(reply.timeline.filter((event: { action: string }) => event.action === 'start')).toHaveLength(1)
    expect(reply.robots.every((robot: { state: string }) => robot.state === 'completed')).toBe(true)
  })

  it.each(faults)('%s detects, cancels all six and blocks automatic restart', (scenario, detectionAction, cancelTimeNs) => {
    const reply = runResilience(request(scenario))
    expect(reply.groupState).toBe('cancelled')
    expect(reply.cancelReason).toBe(scenario)
    expect(reply.cancelTimeNs).toBe(cancelTimeNs)
    expect(reply.restartLocked).toBe(true)
    expect(reply.runEpoch).toBe(1)
    expect(reply.restartTimeNs).toBeNull()
    expect(reply.robots).toHaveLength(6)
    expect(reply.robots.every((robot: { state: string }) => robot.state === 'cancelled')).toBe(true)
    const actions = reply.timeline.map((event: { action: string }) => event.action)
    expect(actions).toContain(detectionAction)
    expect(actions).toContain('group_cancelled')
    const detectionIndex = actions.indexOf(detectionAction)
    const cancellationIndex = actions.indexOf('group_cancelled')
    const blockedIndex = actions.indexOf('automatic_restart_attempt')
    expect(detectionIndex).toBeGreaterThan(actions.indexOf('start'))
    expect(cancellationIndex).toBe(detectionIndex + 1)
    expect(blockedIndex).toBe(cancellationIndex + 1)
    expect(reply.timeline[cancellationIndex]).toMatchObject({ groupState: 'cancelled', restartLocked: true })
    expect(reply.timeline[detectionIndex]).toMatchObject({ groupState: 'running', restartLocked: false })
    expect(reply.timeline.at(-1)).toMatchObject({ action: 'automatic_restart_attempt', outcome: 'blocked_by_interlock', restartLocked: true })
    expect(actions.filter((action: string) => action === 'start')).toHaveLength(1)
    expect(actions).not.toContain('complete')
    expect(reply.timeline.map((event: { eventSeq: number }) => event.eventSeq)).toEqual(reply.timeline.map((_: unknown, i: number) => i + 1))
    expect(reply.timeline.map((event: { simTimeNs: number }) => event.simTimeNs)).toEqual(
      [...reply.timeline.map((event: { simTimeNs: number }) => event.simTimeNs)].sort((a, b) => a - b))
    expect(runResilience(request(scenario))).toEqual(reply)
  })

  it.each(faults)('%s requires manual acknowledgement and then an explicit restart', scenario => {
    const acknowledged = runResilience(request(scenario, 6, 'acknowledge'))
    expect(acknowledged.timeline.at(-2)).toMatchObject({ action: 'fault_clear_injected', restartLocked: true })
    expect(acknowledged.timeline.at(-1)).toMatchObject({ action: 'operator_acknowledged', restartLocked: false })
    expect(acknowledged.groupState).toBe('cancelled')
    expect(acknowledged.runEpoch).toBe(1)
    expect(acknowledged.restartTimeNs).toBeNull()
    const restarted = runResilience(request(scenario, 6, 'restart'))
    expect(restarted.groupState).toBe('completed')
    expect(restarted.runEpoch).toBe(2)
    expect(restarted.restartTimeNs).toBeGreaterThan(restarted.cancelTimeNs)
    expect(restarted.timeline.filter((event: { action: string }) => event.action === 'start')).toHaveLength(2)
    expect(restarted.timeline.find((event: { action: string }) => event.action === 'manual_restart_requested')).toMatchObject({ restartLocked: false, runEpoch: 2 })
  })

  it('rejects a changed message against the original SHA-256 checksum', () => {
    const original = { robotId: 'R06', sequence: 4, state: 'running' }
    const changed = { ...original, sequence: 5 }
    expect(checksum(original)).toMatch(/^[a-f0-9]{64}$/)
    expect(checksum(changed)).not.toBe(checksum(original))
    expect(runResilience(request('data_corruption')).checksumValid).toBe(false)
  })

  it('rejects hardware-like and out-of-contract requests', () => {
    for (const bad of [
      { ...request(), schemaVersion: 2 }, { ...request(), robotCount: 0 }, { ...request(), robotCount: 7 },
      { ...request(), robotCount: 1.5 }, { ...request(), scenario: 'move' },
      { ...request(), operatorAction: 'force_start' }, { ...request(), host: '192.0.2.1' },
      { ...request(), write: true }, request('normal', 6, 'restart')
    ]) expect(() => validate(bad)).toThrow('rejected')
  })

  it('accepts only the main application frame and exactly one request', async () => {
    const frame = { url: 'file:///studio/dist/index.html' }
    const webContents = { mainFrame: frame }
    const event = { sender: webContents, senderFrame: frame }
    let handler: (...args: unknown[]) => Promise<unknown> = async () => undefined
    registerResilience({ handle: (_channel: string, fn: typeof handler) => { handler = fn } }, () => ({ webContents }), frame.url, runResilience)
    expect((await handler(event, request()) as { groupState: string }).groupState).toBe('completed')
    await expect(handler({ sender: {}, senderFrame: frame }, request())).rejects.toThrow('rejected')
    await expect(handler(event, request(), 'extra')).rejects.toThrow('rejected')
    await expect(handler(event, { ...request(), write: true })).rejects.toThrow('rejected')
  })
})
