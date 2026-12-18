import { describe, it, expect } from 'vitest'
const { registerStatus, registerScenario } = require('../ipc.cjs')

function setup() {
  const mainFrame = { url: 'file:///studio/dist/index.html' }
  const webContents = { mainFrame }
  const window = { webContents }
  let handler: (...args: unknown[]) => Promise<unknown> = async () => undefined
  registerStatus({ handle: (_channel: string, fn: typeof handler) => { handler = fn } }, () => window, mainFrame.url,
    async () => ({ schemaVersion: 1, mode: 'simulation' }))
  return { handler, event: { sender: webContents, senderFrame: mainFrame }, mainFrame, webContents }
}

describe('status IPC boundary', () => {
  it('accepts the main application frame with no arguments', async () => {
    const { handler, event } = setup()
    expect(await handler(event)).toEqual({ schemaVersion: 1, mode: 'simulation' })
  })
  it('rejects a foreign sender and a child frame', async () => {
    const { handler, event, webContents } = setup()
    await expect(handler({ sender: {}, senderFrame: event.senderFrame })).rejects.toThrow('rejected')
    await expect(handler({ sender: webContents, senderFrame: { url: event.senderFrame.url } })).rejects.toThrow('rejected')
  })
  it('rejects an extra argument and changed frame URL', async () => {
    const { handler, event, mainFrame } = setup()
    await expect(handler(event, { command: 'move' })).rejects.toThrow('rejected')
    mainFrame.url = 'https://example.invalid/'
    await expect(handler(event)).rejects.toThrow('rejected')
  })
})

describe('scenario IPC boundary', () => {
  it('accepts only the three supported robot counts and fault names', async () => {
    const mainFrame = { url: 'file:///studio/dist/index.html' }
    const webContents = { mainFrame }
    let handler: (...args: unknown[]) => Promise<unknown> = async () => undefined
    registerScenario({ handle: (_channel: string, fn: typeof handler) => { handler = fn } }, () => ({ webContents }), mainFrame.url,
      async (count: number, fault: string) => ({ count, fault }))
    const event = { sender: webContents, senderFrame: mainFrame }
    expect(await handler(event, { robotCount: 6, fault: 'stale' })).toEqual({ count: 6, fault: 'stale' })
    await expect(handler(event, { robotCount: 7, fault: 'none' })).rejects.toThrow('rejected')
    await expect(handler(event, { robotCount: 6, fault: 'move' })).rejects.toThrow('rejected')
    await expect(handler(event, { robotCount: 6, fault: 'none', command: 'move' })).rejects.toThrow('rejected')
    await expect(handler(event, { robotCount: 6, fault: 'none' }, 1)).rejects.toThrow('rejected')
    await expect(handler({ sender: {}, senderFrame: mainFrame }, { robotCount: 6, fault: 'none' })).rejects.toThrow('rejected')
  })
})

describe('network inventory IPC boundary', () => {
  it('accepts only the application main frame', async () => {
    const mainFrame = { url: 'file:///studio/dist/index.html' }
    const webContents = { mainFrame }
    const handlers: Record<string, (...args: unknown[]) => Promise<unknown>> = {}
    const { registerNetwork } = require('../ipc.cjs')
    registerNetwork({ handle: (name: string, fn: (...args: unknown[]) => Promise<unknown>) => { handlers[name] = fn } },
      () => ({ webContents }), mainFrame.url, async () => ['R01'], async (profile: unknown) => profile, async (id: string) => id)
    const event = { sender: webContents, senderFrame: mainFrame }
    expect(await handlers['studio:network:get:v1'](event)).toEqual(['R01'])
    await expect(handlers['studio:network:get:v1'](event, 1)).rejects.toThrow('rejected')
    await expect(handlers['studio:network:save:v1']({ sender: {}, senderFrame: mainFrame }, {})).rejects.toThrow('rejected')
    await expect(handlers['studio:network:save:v1'](event, {}, 1)).rejects.toThrow('rejected')
    expect(await handlers['studio:tcp-probe:v1'](event, 'R06')).toBe('R06')
    await expect(handlers['studio:tcp-probe:v1'](event, 'R07')).rejects.toThrow('rejected')
    await expect(handlers['studio:tcp-probe:v1']({ sender: {}, senderFrame: mainFrame }, 'R01')).rejects.toThrow('rejected')
  })
})

describe('KRL IPC boundary', () => {
  it('exposes only versioned read, save and symbolic preview to the main frame', async () => {
    const frame = { url: 'file:///studio/dist/index.html' }
    const webContents = { mainFrame: frame }
    const event = { sender: webContents, senderFrame: frame }
    const handlers: Record<string, (...args: unknown[]) => Promise<unknown>> = {}
    const { registerKrl } = require('../ipc.cjs')
    registerKrl({ handle: (name: string, fn: (...args: unknown[]) => Promise<unknown>) => { handlers[name] = fn } },
      () => ({ webContents }), frame.url, {
        list: async () => [], versions: async (name: string) => name,
        get: async (name: string, version: number) => [name, version],
        save: async (request: unknown) => request, preview: async (request: unknown) => request
      })
    const doc = { name: 'CELL', src: 'DEF CELL()\nEND', dat: 'DEFDAT CELL\nENDDAT' }
    expect(await handlers['studio:krl:preview:v1'](event, doc)).toEqual(doc)
    expect(await handlers['studio:krl:save:v1'](event, { ...doc, expectedVersion: 0 })).toEqual({ ...doc, expectedVersion: 0 })
    expect(await handlers['studio:krl:get:v1'](event, { name: 'CELL', version: 1 })).toEqual(['CELL', 1])
    await expect(handlers['studio:krl:save:v1']({ sender: {}, senderFrame: frame }, { ...doc, expectedVersion: 0 })).rejects.toThrow('rejected')
    await expect(handlers['studio:krl:preview:v1'](event, { ...doc, command: 'move' })).rejects.toThrow('rejected')
    await expect(handlers['studio:krl:save:v1'](event, { ...doc, expectedVersion: -1 })).rejects.toThrow('rejected')
    await expect(handlers['studio:krl:versions:v1'](event, 'R07?')).rejects.toThrow('rejected')
  })
})

describe('artifact catalog IPC boundary', () => {
  it('accepts validated metadata only from the application frame and never accepts a renderer file path', async () => {
    const frame = { url: 'file:///studio/dist/index.html' }
    const webContents = { mainFrame: frame }
    const event = { sender: webContents, senderFrame: frame }
    const handlers: Record<string, (...args: unknown[]) => Promise<unknown>> = {}
    const { registerCatalog } = require('../ipc.cjs')
    registerCatalog({ handle: (name: string, fn: (...args: unknown[]) => Promise<unknown>) => { handlers[name] = fn } },
      () => ({ webContents }), frame.url, { list: async () => [], import: async (kind: string) => kind, compare: async () => 'compared' })
    const profile = { label: 'CELL_A', slot: 'R06', controllerFamily: 'KRC4', kssVersion: '', expectedSha256: '', textEncoding: 'utf-8' }
    expect(await handlers['studio:catalog:import:v1'](event, { kind: 'archive', profile })).toBe('archive')
    await expect(handlers['studio:catalog:import:v1'](event, { kind: 'archive', profile, filePath: 'C:/robot.img' })).rejects.toThrow('rejected')
    await expect(handlers['studio:catalog:import:v1'](event, { kind: 'archive', profile: { ...profile, slot: 'R07' } })).rejects.toThrow('rejected')
    await expect(handlers['studio:catalog:import:v1'](event, { kind: 'archive', profile: { ...profile, expectedSha256: 'abc' } })).rejects.toThrow('rejected')
    await expect(handlers['studio:catalog:list:v1']({ sender: {}, senderFrame: frame })).rejects.toThrow('rejected')
    await expect(handlers['studio:catalog:compare:v1'](event, { leftId: 'bad', rightId: 'bad' })).rejects.toThrow('rejected')
  })
})

describe('telemetry IPC boundary', () => {
  it('allows only 1–6 virtual robots and versioned session IDs from the main frame', async () => {
    const frame = { url: 'file:///studio/dist/index.html' }
    const webContents = { mainFrame: frame }
    const event = { sender: webContents, senderFrame: frame }
    const handlers: Record<string, (...args: unknown[]) => Promise<unknown>> = {}
    const { registerTelemetry } = require('../ipc.cjs')
    registerTelemetry({ handle: (name: string, fn: (...args: unknown[]) => Promise<unknown>) => { handlers[name] = fn } },
      () => ({ webContents }), frame.url, { list: async () => [], record: async (count: number) => count, get: async (id: string) => id })
    expect(await handlers['studio:telemetry:record:v1'](event, { robotCount: 6, fault: 'stale' })).toBe(6)
    await expect(handlers['studio:telemetry:record:v1'](event, { robotCount: 7, fault: 'none' })).rejects.toThrow('rejected')
    await expect(handlers['studio:telemetry:record:v1'](event, { robotCount: 1, fault: 'move' })).rejects.toThrow('rejected')
    await expect(handlers['studio:telemetry:record:v1'](event, { robotCount: 1, fault: 'none', write: true })).rejects.toThrow('rejected')
    await expect(handlers['studio:telemetry:list:v1']({ sender: {}, senderFrame: frame })).rejects.toThrow('rejected')
    await expect(handlers['studio:telemetry:get:v1'](event, 'bad-id')).rejects.toThrow('rejected')
  })
})
