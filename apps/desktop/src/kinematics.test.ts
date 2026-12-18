import { describe, expect, it } from 'vitest'
const { validate } = require('../kinematics.cjs')
const { registerKinematics } = require('../ipc.cjs')

describe('reference kinematics boundary', () => {
  it('accepts only fixed model read/solve requests with six finite joints', () => {
    expect(() => validate({ schemaVersion: 1, modelId: 'reference-kr6r900sixx', command: 'fk', jointRadians: [0, 0, 0, 0, 0, 0] })).not.toThrow()
    expect(() => validate({ schemaVersion: 1, modelId: 'reference-kr6r900sixx', command: 'fk', jointRadians: [0, 0, 0, 0, 0, Infinity] })).toThrow()
    expect(() => validate({ schemaVersion: 1, modelId: 'actual-robot', command: 'model' })).toThrow()
    expect(() => validate({ schemaVersion: 1, modelId: 'reference-kr6r900sixx', command: 'fk', jointRadians: [0, 0, 0, 0, 0, 0], filePath: 'C:/data' })).toThrow()
    expect(() => validate({ schemaVersion: 1, modelId: 'reference-kr6r900sixx', command: 'move' })).toThrow()
    expect(() => validate({ schemaVersion: 1, modelId: 'reference-kr6r900sixx', command: 'scene', robotCount: 6, jointRadians: [0, 0, 0, 0, 0, 0] })).not.toThrow()
    expect(() => validate({ schemaVersion: 1, modelId: 'reference-kr6r900sixx', command: 'scene', robotCount: 24, jointRadians: [0, 0, 0, 0, 0, 0] })).toThrow()
    expect(() => validate({ schemaVersion: 1, modelId: 'reference-kr6r900sixx', command: 'scene_samples', robotCount: 2, jointRadiansByRobot: [[0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]] })).not.toThrow()
    expect(() => validate({ schemaVersion: 1, modelId: 'reference-kr6r900sixx', command: 'scene_samples', robotCount: 2, jointRadiansByRobot: [[0, 0, 0, 0, 0, 0]] })).toThrow()
  })
  it('refuses foreign IPC senders and extra fields', async () => {
    const frame = { url: 'file:///studio/dist/index.html' }
    const webContents = { mainFrame: frame }
    const event = { sender: webContents, senderFrame: frame }
    let handler: (...args: unknown[]) => Promise<unknown> = async () => undefined
    registerKinematics({ handle: (_channel: string, fn: typeof handler) => { handler = fn } }, () => ({ webContents }), frame.url,
      async (request: unknown) => request)
    const request = { schemaVersion: 1, modelId: 'reference-kr6r900sixx', command: 'model' }
    expect(await handler(event, request)).toEqual(request)
    await expect(handler({ sender: {}, senderFrame: frame }, request)).rejects.toThrow('rejected')
    await expect(handler(event, { ...request, robotCount: 7 })).rejects.toThrow('rejected')
    await expect(handler(event, request, 1)).rejects.toThrow('rejected')
  })
})
