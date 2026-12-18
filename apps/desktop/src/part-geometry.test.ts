import { describe, expect, it } from 'vitest'
const { FIXTURE_SHA256, validate, loadFixture, runPartGeometry } = require('../part-geometry.cjs')
const { registerPartGeometry } = require('../ipc.cjs')
const request = (robotCount = 6, calibrationMode = 'none') => ({ schemaVersion: 1, command: 'coordinate_reference_fixture', robotCount, calibrationMode })

describe('Phase 12 part geometry process boundary', () => {
  it('loads the pinned six-grip part fixture', () => {
    const fixture = loadFixture()
    expect(FIXTURE_SHA256).toHaveLength(64)
    expect(fixture.grips.map((grip: { robotId: string }) => grip.robotId)).toEqual(['R01', 'R02', 'R03', 'R04', 'R05', 'R06'])
  })

  it('rejects versions, counts, commands, unknown calibration and extra fields', () => {
    expect(() => validate(request(2))).not.toThrow()
    for (const bad of [
      { ...request(), schemaVersion: 2 }, { ...request(), robotCount: 1 }, { ...request(), robotCount: 7 },
      { ...request(), command: 'move' }, { ...request(), calibrationMode: 'write' },
      { ...request(), host: '192.0.2.1' }
    ]) expect(() => validate(bad)).toThrow('rejected')
  })

  it('runs two then six reference transforms with injected calibration error', async () => {
    const two = await runPartGeometry(request(2))
    expect(two.robots).toHaveLength(2)
    expect(two.robots.every((robot: { nominalError: { positionM: number } }) => robot.nominalError.positionM < 1e-7)).toBe(true)
    const six = await runPartGeometry(request(6, 'r02_shift_5mm'))
    expect(six.robots).toHaveLength(6)
    expect(six.robots[1].perturbedError.positionM).toBeCloseTo(0.005, 6)
    const yaw = await runPartGeometry(request(6, 'r02_yaw_2deg'))
    expect(yaw.robots[1].perturbedError.orientationRad).toBeCloseTo(Math.PI / 90, 6)
  }, 20_000)

  it('accepts only the application frame at IPC', async () => {
    const frame = { url: 'file:///studio/dist/index.html' }
    const webContents = { mainFrame: frame }
    const event = { sender: webContents, senderFrame: frame }
    let handler: (...args: unknown[]) => Promise<unknown> = async () => undefined
    registerPartGeometry({ handle: (_channel: string, fn: typeof handler) => { handler = fn } }, () => ({ webContents }), frame.url,
      async (value: unknown) => value)
    expect(await handler(event, request(2))).toEqual(request(2))
    await expect(handler({ sender: {}, senderFrame: frame }, request())).rejects.toThrow('rejected')
    await expect(handler(event, request(), 'extra')).rejects.toThrow('rejected')
    await expect(handler(event, { ...request(), write: true })).rejects.toThrow('rejected')
  })
})
