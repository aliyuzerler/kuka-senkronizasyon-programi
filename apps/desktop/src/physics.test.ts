import { describe, expect, it } from 'vitest'
const { validate } = require('../physics.cjs')
const { registerPhysics } = require('../ipc.cjs')

describe('MuJoCo fixture process boundary', () => {
  it('accepts only fixed, finite step counts and no hardware commands', () => {
    expect(() => validate({ schemaVersion: 1, command: 'drop_fixture', steps: 200 })).not.toThrow()
    for (const request of [
      { schemaVersion: 1, command: 'drop_fixture', steps: 301 },
      { schemaVersion: 1, command: 'drop_fixture', steps: 2.5 },
      { schemaVersion: 1, command: 'drop_fixture', steps: 20, robotCount: 7 },
      { schemaVersion: 1, command: 'move', steps: 20 }
    ]) expect(() => validate(request)).toThrow('rejected')
  })
  it('rejects foreign IPC frames and extra arguments', async () => {
    const frame = { url: 'file:///studio/dist/index.html' }
    const webContents = { mainFrame: frame }
    const event = { sender: webContents, senderFrame: frame }
    let handler: (...args: unknown[]) => Promise<unknown> = async () => undefined
    registerPhysics({ handle: (_channel: string, fn: typeof handler) => { handler = fn } }, () => ({ webContents }), frame.url,
      async (request: unknown) => request)
    const request = { schemaVersion: 1, command: 'drop_fixture', steps: 20 }
    expect(await handler(event, request)).toEqual(request)
    await expect(handler({ sender: {}, senderFrame: frame }, request)).rejects.toThrow('rejected')
    await expect(handler(event, request, 1)).rejects.toThrow('rejected')
  })
})
