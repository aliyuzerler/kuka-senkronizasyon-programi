const net = require('node:net')
const robotIds = Array.from({ length: 6 }, (_, i) => 'R' + String(i + 1).padStart(2, '0'))

function blankProfile(robotId) {
  return { robotId, switchPort: '', ipAddress: '', tcpPort: null, tcpService: '', profinetRole: 'unknown', deviceName: '', verified: false }
}

function validateProfile(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).sort().join(',') !== 'deviceName,ipAddress,profinetRole,robotId,switchPort,tcpPort,tcpService,verified') throw new Error('Invalid network profile')
  if (!robotIds.includes(value.robotId) || typeof value.switchPort !== 'string' || value.switchPort.length > 32 ||
      !/^[a-zA-Z0-9/._-]*$/.test(value.switchPort) || typeof value.ipAddress !== 'string' ||
      (value.ipAddress !== '' && net.isIP(value.ipAddress) !== 4) ||
      (value.tcpPort !== null && (!Number.isInteger(value.tcpPort) || value.tcpPort < 1 || value.tcpPort > 65535)) ||
      typeof value.tcpService !== 'string' || value.tcpService.length > 60 ||
      !['unknown', 'io-device', 'io-controller'].includes(value.profinetRole) ||
      typeof value.deviceName !== 'string' || value.deviceName.length > 63 ||
      !/^[a-zA-Z0-9.-]*$/.test(value.deviceName) || value.verified !== false) throw new Error('Invalid network profile')
  return { ...value }
}

module.exports = { robotIds, blankProfile, validateProfile }
