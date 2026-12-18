const net = require('node:net')

function validateTcpEndpoint(endpoint) {
  if (!endpoint || typeof endpoint !== 'object' || Array.isArray(endpoint) ||
      Object.keys(endpoint).length !== 2 || typeof endpoint.host !== 'string' ||
      endpoint.host.length < 1 || endpoint.host.length > 253 ||
      !/^[a-zA-Z0-9.:-]+$/.test(endpoint.host) ||
      !Number.isInteger(endpoint.port) || endpoint.port < 1 || endpoint.port > 65535) {
    throw new Error('Invalid TCP endpoint')
  }
  return { host: endpoint.host, port: endpoint.port }
}

function probeTcpReadOnly(endpoint, timeoutMs = 1000) {
  const { host, port } = validateTcpEndpoint(endpoint)
  if (!Number.isInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 10_000) throw new Error('Invalid timeout')
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port })
    let settled = false
    const finish = (error, result) => {
      if (settled) return
      settled = true
      socket.destroy()
      if (error) reject(error)
      else resolve(result)
    }
    socket.setTimeout(timeoutMs, () => finish(new Error('TCP connection timeout')))
    socket.once('error', error => finish(error))
    socket.once('connect', () => finish(null, { kind: 'tcp_ip', state: 'reachable', applicationProtocol: 'unknown' }))
  })
}

module.exports = { validateTcpEndpoint, probeTcpReadOnly }
