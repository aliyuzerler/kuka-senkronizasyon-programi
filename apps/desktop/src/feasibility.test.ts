import { describe, expect, it } from 'vitest'

const { assess, validate } = require('../feasibility.cjs')
const { registerFeasibility } = require('../ipc.cjs')
const request = (robotId = 'R01') => ({ schemaVersion: 1, robotId, controllerFamily: 'unknown', kssVersion: '', optionPackage: '', optionVersion: '', protocolSpecRef: '', engineerReviewRef: '' })

describe('real-controller feasibility v1', () => {
  it('keeps all real adapters disabled for a bare IP and TCP port', () => {
    const result = assess(request(), { ipAddress: '192.0.2.10', tcpPort: 1234, profinetRole: 'io-device' })
    expect(result.mode).toBe('feasibility_only')
    expect(result.assessment).toBe('adapter_blocked')
    expect(result.capabilities).toEqual({ tcpPortProbe: true, applicationTelemetry: false, profinetIo: false, robotWrite: false, motion: false })
    expect(result.missing).toContain('Uygulama protokolü ve salt okunur veri sözleşmesi belgesi')
  })
  it('treats manufacturer compatibility as a published example, never a device verification', () => {
    const complete = { ...request('R06'), controllerFamily: 'KRC4', kssVersion: '8.6', optionPackage: 'KUKA.PROFINET -/S', optionVersion: '5.0', protocolSpecRef: 'example-spec', engineerReviewRef: 'example-review' }
    const result = assess(complete, { ipAddress: '192.0.2.60', tcpPort: 1234, profinetRole: 'io-device' })
    expect(result.missing).toEqual([])
    expect(result.publishedExamples[0].label).toContain('KSS 8.6')
    expect(result.assessment).toBe('adapter_blocked')
    expect(result.capabilities.applicationTelemetry).toBe(false)
    expect(result.capabilities.profinetIo).toBe(false)
  })
  it('does not claim KRC2 option support for unlisted KSS versions', () => {
    const krc2 = { ...request(), controllerFamily: 'KRC2', kssVersion: '5.4', optionPackage: 'KR C2 PROFINET', optionVersion: '2.3' }
    expect(assess(krc2).publishedExamples).toEqual([])
    expect(assess({ ...krc2, kssVersion: '5.6' }).publishedExamples[0].label).toContain('KSS 5.5–5.6')
  })
  it('does not show a PROFINET product example from controller and KSS alone', () => {
    expect(assess({ ...request(), controllerFamily: 'KRC4', kssVersion: '8.6' }).publishedExamples).toEqual([])
    expect(assess({ ...request(), controllerFamily: 'KRC4', kssVersion: '8.6', optionPackage: 'KUKA.PROFINET -/S', optionVersion: '4.0' }).publishedExamples).toEqual([])
  })
  it('rejects seventh robot and any command/write fields', () => {
    expect(() => validate(request('R07'))).toThrow('Invalid')
    expect(() => validate({ ...request(), command: 'move' })).toThrow('Invalid')
    expect(() => validate({ ...request(), robotWrite: true })).toThrow('Invalid')
  })
  it('exposes only the strict read-only assessment to the trusted frame', async () => {
    const frame = { url: 'file:///studio/dist/index.html' }
    const webContents = { mainFrame: frame }
    const event = { sender: webContents, senderFrame: frame }
    const handlers: Record<string, (...args: unknown[]) => Promise<unknown>> = {}
    registerFeasibility({ handle: (name: string, handler: (...args: unknown[]) => Promise<unknown>) => { handlers[name] = handler } },
      () => ({ webContents }), frame.url, async (item: unknown) => item)
    const channel = 'studio:feasibility:assess:v1'
    expect(await handlers[channel](event, request())).toEqual(request())
    await expect(handlers[channel](event, request('R07'))).rejects.toThrow('rejected')
    await expect(handlers[channel](event, { ...request(), command: 'move' })).rejects.toThrow('rejected')
    await expect(handlers[channel](event, request(), 'extra')).rejects.toThrow('rejected')
    await expect(handlers[channel]({ sender: {}, senderFrame: frame }, request())).rejects.toThrow('rejected')
  })
})
