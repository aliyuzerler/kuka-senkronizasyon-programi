import { describe, expect, it } from 'vitest'
const { validate, runCollision } = require('../collision.cjs')
const { registerCollision } = require('../ipc.cjs')
const request = (robotCount = 2, scenario = 'clear') => ({ schemaVersion: 1, command: 'check_reference_collision', robotCount, scenario })

describe('Phase 14 conservative capsule collision boundary', () => {
  it('rejects unknown commands, counts, scenarios and extra fields', () => {
    expect(() => validate(request())).not.toThrow()
    for (const bad of [
      { ...request(), schemaVersion: 2 }, { ...request(), robotCount: 1 }, { ...request(), robotCount: 7 },
      { ...request(), scenario: 'move' }, { ...request(), command: 'move' }, { ...request(), host: '192.0.2.1' }
    ]) expect(() => validate(bad)).toThrow('rejected')
  })

  it('runs six clear and three distinct rejecting scenarios', async () => {
    const clear = await runCollision(request(6))
    expect(clear.result).toBe('accepted')
    expect(clear.checkedIntervals).toBe(20)
    expect(clear.minimumClearanceLowerBoundM).toBeGreaterThan(0)
    for (const scenario of ['robot_robot', 'robot_part', 'robot_cell']) {
      const rejected = await runCollision(request(2, scenario))
      expect(rejected.result).toBe('rejected')
      expect(rejected.firstRejection.kind).toBe(scenario)
      expect(rejected.firstRejection.clearanceLowerBoundM).toBeLessThanOrEqual(0)
    }
  }, 20_000)

  it('accepts only the main application frame at IPC', async () => {
    const frame = { url: 'file:///studio/dist/index.html' }
    const webContents = { mainFrame: frame }
    const event = { sender: webContents, senderFrame: frame }
    let handler: (...args: unknown[]) => Promise<unknown> = async () => undefined
    registerCollision({ handle: (_channel: string, fn: typeof handler) => { handler = fn } }, () => ({ webContents }), frame.url,
      async (value: unknown) => value)
    expect(await handler(event, request())).toEqual(request())
    await expect(handler({ sender: {}, senderFrame: frame }, request())).rejects.toThrow('rejected')
    await expect(handler(event, request(), 'extra')).rejects.toThrow('rejected')
    await expect(handler(event, { ...request(), write: true })).rejects.toThrow('rejected')
  })
})
