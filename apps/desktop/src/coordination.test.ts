import { describe, expect, it } from 'vitest'
const { runCoordination, validate } = require('../coordination.cjs')
const { registerCoordination } = require('../ipc.cjs')
const request = (scenario: string, robotCount = 6) => ({ schemaVersion: 1, command: 'coordinate_virtual', robotCount, scenario })

describe('Phase 10 virtual barrier', () => {
  it.each([[1, 10, 25], [3, 20, 35], [6, 35, 50]])('starts %i robots only after the last ready at %i ms', (robotCount, readyMs, startMs) => {
    const result = runCoordination(request('normal', robotCount))
    expect(result.mode).toBe('simulation')
    expect(result.source).toBe('virtual_barrier_model')
    expect(result.barrierTimeNs).toBe(readyMs * 1_000_000)
    expect(result.commonStartTimeNs).toBe(startMs * 1_000_000)
    expect(result.completionTimeNs).toBe((startMs + 100) * 1_000_000)
    expect(result.groupState).toBe('completed')
    expect(result.timeline.filter((item: { action: string }) => item.action === 'start')).toHaveLength(1)
    expect(result.timeline.find((item: { action: string }) => item.action === 'start').readyCount).toBe(robotCount)
    expect(result.robots.every((robot: { state: string }) => robot.state === 'completed')).toBe(true)
    expect(result.timeline.map((item: { simTimeNs: number }) => item.simTimeNs)).toEqual([...result.timeline.map((item: { simTimeNs: number }) => item.simTimeNs)].sort((a, b) => a - b))
    expect(runCoordination(request('normal', robotCount))).toEqual(result)
  })

  it('holds the barrier for a delayed sixth robot and shifts the one common start', () => {
    const normal = runCoordination(request('normal'))
    const delayed = runCoordination(request('delayed_ready'))
    expect(normal.barrierTimeNs).toBe(35_000_000)
    expect(delayed.barrierTimeNs).toBe(80_000_000)
    expect(delayed.commonStartTimeNs).toBe(95_000_000)
    expect(delayed.completionTimeNs).toBe(195_000_000)
    expect(delayed.timeline.filter((item: { action: string; outcome: string }) => item.action === 'start' && item.outcome === 'released')).toHaveLength(1)
  })

  it('times out a missing ready signal without releasing start or completion', () => {
    const result = runCoordination(request('missing_ready'))
    expect(result.readyRobotIds).toHaveLength(5)
    expect(result.groupState).toBe('cancelled')
    expect(result.cancelReason).toBe('ready_timeout')
    expect(result.cancelTimeNs).toBe(100_000_000)
    expect(result.barrierTimeNs).toBeNull()
    expect(result.commonStartTimeNs).toBeNull()
    expect(result.completionTimeNs).toBeNull()
    expect(result.robots.every((robot: { state: string }) => robot.state === 'cancelled')).toBe(true)
  })

  it('ignores a duplicate ready without counting it twice or changing start time', () => {
    const duplicate = runCoordination(request('duplicate_ready'))
    const normal = runCoordination(request('normal'))
    expect(duplicate.timeline.filter((item: { outcome: string }) => item.outcome === 'duplicate_ignored')).toHaveLength(1)
    expect(duplicate.readyRobotIds).toHaveLength(6)
    expect(duplicate.commonStartTimeNs).toBe(normal.commonStartTimeNs)
    expect(duplicate.completionTimeNs).toBe(normal.completionTimeNs)
  })

  it('ignores a ready signal after the deadline and keeps the group cancelled', () => {
    const result = runCoordination(request('timeout'))
    expect(result.cancelTimeNs).toBe(100_000_000)
    expect(result.timeline.at(-1)).toMatchObject({ simTimeNs: 120_000_000, action: 'ready', robotId: 'R06', outcome: 'ignored_after_cancel' })
    expect(result.readyRobotIds).toHaveLength(5)
    expect(result.commonStartTimeNs).toBeNull()
  })

  it('cancels the whole group before its scheduled start', () => {
    const result = runCoordination(request('group_cancel'))
    expect(result.barrierTimeNs).toBe(35_000_000)
    expect(result.scheduledStartTimeNs).toBe(50_000_000)
    expect(result.cancelTimeNs).toBe(45_000_000)
    expect(result.cancelReason).toBe('operator_cancelled')
    expect(result.commonStartTimeNs).toBeNull()
    expect(result.completionTimeNs).toBeNull()
    expect(result.timeline.at(-1)).toMatchObject({ action: 'start', outcome: 'ignored_after_cancel' })
    expect(result.robots.every((robot: { state: string }) => robot.state === 'cancelled')).toBe(true)
  })

  it('rejects malformed, oversized and hardware-like requests', () => {
    for (const bad of [
      { ...request('normal'), schemaVersion: 2 }, { ...request('normal'), robotCount: 0 },
      { ...request('normal'), robotCount: 7 }, { ...request('normal'), robotCount: 1.5 },
      { ...request('move') }, { ...request('normal'), host: '192.0.2.1' },
      { ...request('normal'), write: true }
    ]) expect(() => validate(bad)).toThrow('rejected')
  })

  it('rejects foreign Electron frames and extra IPC arguments', async () => {
    const frame = { url: 'file:///studio/dist/index.html' }
    const webContents = { mainFrame: frame }
    const event = { sender: webContents, senderFrame: frame }
    let handler: (...args: unknown[]) => Promise<unknown> = async () => undefined
    registerCoordination({ handle: (_channel: string, fn: typeof handler) => { handler = fn } }, () => ({ webContents }), frame.url, runCoordination)
    expect((await handler(event, request('normal', 1)) as { robotCount: number }).robotCount).toBe(1)
    await expect(handler({ sender: {}, senderFrame: frame }, request('normal'))).rejects.toThrow('rejected')
    await expect(handler(event, request('normal'), 'extra')).rejects.toThrow('rejected')
    await expect(handler(event, request('normal', 7))).rejects.toThrow('rejected')
  })
})
