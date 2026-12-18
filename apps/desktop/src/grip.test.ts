import { describe, expect, it } from 'vitest'
const { FIXTURE_SHA256, validate, runGrip } = require('../grip.cjs')
const { registerGrip } = require('../ipc.cjs')
const request = (gripCount = 2, mode = 'contact') => ({ schemaVersion: 1, command: 'grip_fixture', gripCount, mode })

describe('Phase 13 MuJoCo grip process boundary', () => {
  it('rejects robot counts above six, unknown modes and extra fields', () => {
    expect(FIXTURE_SHA256).toHaveLength(64)
    expect(() => validate(request())).not.toThrow()
    for (const bad of [
      { ...request(), schemaVersion: 2 }, { ...request(), gripCount: 1 }, { ...request(), gripCount: 7 },
      { ...request(), mode: 'move' }, { ...request(), host: '192.0.2.1' }
    ]) expect(() => validate(bad)).toThrow('rejected')
  })

  it('runs MuJoCo rigid, contact and release cases and rejects conflicting welds', async () => {
    const rigid = await runGrip(request(2, 'rigid'))
    const contact = await runGrip(request(6, 'contact'))
    const lost = await runGrip(request(2, 'grip_loss'))
    expect(rigid.frames.at(-1).equalityConstraintRows).toBe(12)
    expect(rigid.frames.at(-1).contactCount).toBe(0)
    expect(contact.frames.at(-1).equalityConstraintRows).toBe(0)
    expect(contact.frames.at(-1).gripVerticalForceN).toHaveLength(6)
    expect(lost.frames.at(-1).partPositionM[2]).toBeCloseTo(0.05, 2)
    await expect(runGrip(request(2, 'overconstraint'))).rejects.toThrow('incompatible_rigid_grip_targets')
  }, 20_000)

  it('accepts only the main application frame at IPC', async () => {
    const frame = { url: 'file:///studio/dist/index.html' }
    const webContents = { mainFrame: frame }
    const event = { sender: webContents, senderFrame: frame }
    let handler: (...args: unknown[]) => Promise<unknown> = async () => undefined
    registerGrip({ handle: (_channel: string, fn: typeof handler) => { handler = fn } }, () => ({ webContents }), frame.url,
      async (value: unknown) => value)
    expect(await handler(event, request())).toEqual(request())
    await expect(handler({ sender: {}, senderFrame: frame }, request())).rejects.toThrow('rejected')
    await expect(handler(event, request(), 'extra')).rejects.toThrow('rejected')
    await expect(handler(event, { ...request(), write: true })).rejects.toThrow('rejected')
  })
})
