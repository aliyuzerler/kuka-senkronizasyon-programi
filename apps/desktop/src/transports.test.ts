import { describe, it, expect } from 'vitest'
import { createServer } from 'node:net'
const { probeTcpReadOnly, validateTcpEndpoint } = require('../transports.cjs')

describe('read only TCP transport foundation', () => {
  it('connects to a local test server without application data', async () => {
    let bytes = 0
    const server = createServer(socket => socket.on('data', chunk => { bytes += chunk.length }))
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('No TCP port')
    try {
      const result = await probeTcpReadOnly({ host: '127.0.0.1', port: address.port })
      expect(result).toEqual({ kind: 'tcp_ip', state: 'reachable', applicationProtocol: 'unknown' })
      expect(bytes).toBe(0)
    } finally { await new Promise<void>(resolve => server.close(() => resolve())) }
  })
  it('rejects incomplete endpoints and does not guess protocol details', async () => {
    expect(() => validateTcpEndpoint({ host: '127.0.0.1', port: 0 })).toThrow()
    expect(() => validateTcpEndpoint({ host: '127.0.0.1', port: 70000 })).toThrow()
    expect(() => validateTcpEndpoint({ host: '127.0.0.1', port: 1234, command: 'move' })).toThrow()
    expect(() => probeTcpReadOnly({ host: '127.0.0.1', port: 1234 }, 0)).toThrow()
  })
})
