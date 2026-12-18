const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const { spawn } = require('node:child_process')

const root = path.resolve(__dirname, '..', '..')
const prefix = path.join(root, '.pixi', 'envs', 'default')
const python = path.join(prefix, process.platform === 'win32' ? 'python.exe' : 'bin/python')
const script = path.join(root, 'core', 'planning', 'part_geometry_service.py')
const fixture = path.join(root, 'scenarios', 'phase12-reference-part.json')
const FIXTURE_SHA256 = 'dd52ed38a02e38ff9c1cb0b92271200cebdd2923f44a4c85b3e8c5384607803d'
const MODEL_SHA256 = '0162e3fc0e8cb70548fd789f6343388afaa3a812df7e08f529ce5ea78348c520'
const LAYOUT_SHA256 = 'af6d0977fb5bc7efee8c00730a37ea55688c5d8ca83f966228b85e90961976ce'
const modes = Object.freeze({
  none: null,
  r02_shift_5mm: { robotId: 'R02', worldTranslationM: [0.005, 0, 0], yawRadians: 0 },
  r02_yaw_2deg: { robotId: 'R02', worldTranslationM: [0, 0, 0], yawRadians: Math.PI / 90 }
})

function validate(request) {
  if (!request || typeof request !== 'object' || Array.isArray(request) ||
      Object.keys(request).sort().join(',') !== 'calibrationMode,command,robotCount,schemaVersion' ||
      request.schemaVersion !== 1 || request.command !== 'coordinate_reference_fixture' ||
      ![2, 6].includes(request.robotCount) || !Object.hasOwn(modes, request.calibrationMode)) {
    throw new Error('Part geometry request rejected')
  }
  return request
}

function loadFixture() {
  const bytes = fs.readFileSync(fixture)
  if (crypto.createHash('sha256').update(bytes).digest('hex') !== FIXTURE_SHA256) throw new Error('Part geometry fixture hash mismatch')
  const data = JSON.parse(bytes.toString('utf8'))
  if (data.schemaVersion !== 1 || data.modelId !== 'reference-kr6r900sixx' || data.layoutSha256 !== LAYOUT_SHA256 ||
      data.robotCount !== 6 || !Array.isArray(data.grips) || data.grips.length !== 6 || data.calibrationError !== null) {
    throw new Error('Invalid part geometry fixture')
  }
  return data
}

function runPartGeometry(input) {
  const request = validate(input)
  const data = loadFixture()
  const payload = { ...data, robotCount: request.robotCount, grips: data.grips.slice(0, request.robotCount), calibrationError: modes[request.calibrationMode] }
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(python)) return reject(new Error('Pinocchio ortamı kurulu değil; pixi install gerekli'))
    const env = { ...process.env, PATH: path.join(prefix, 'Library', 'bin') + path.delimiter + process.env.PATH }
    const child = spawn(python, [script], { windowsHide: true, env, stdio: ['pipe', 'pipe', 'pipe'] })
    let output = ''
    let settled = false
    const finish = (error, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (error) reject(error)
      else resolve(value)
    }
    const timer = setTimeout(() => { child.kill(); finish(new Error('Part geometry timeout')) }, 10_000)
    child.on('error', finish)
    child.stdout.on('data', chunk => {
      output += chunk.toString()
      if (output.length > 200_000) { child.kill(); finish(new Error('Part geometry reply too large')) }
    })
    child.on('close', code => {
      try {
        const reply = JSON.parse(output.trim())
        if (code !== 0) throw new Error(reply.error || 'Part geometry process failed')
        if (reply.schemaVersion !== 1 || reply.mode !== 'reference_simulation' || reply.source !== 'illustrative_part_geometry' ||
            reply.modelSha256 !== MODEL_SHA256 || reply.layoutSha256 !== LAYOUT_SHA256 || reply.robotCount !== request.robotCount ||
            !Array.isArray(reply.robots) || reply.robots.length !== request.robotCount ||
            reply.robots.some((robot, index) => robot.robotId !== `R${String(index + 1).padStart(2, '0')}`)) {
          throw new Error('Invalid part geometry reply')
        }
        finish(null, reply)
      } catch (error) { finish(error) }
    })
    child.stdin.end(JSON.stringify(payload) + '\n')
  })
}

module.exports = { FIXTURE_SHA256, validate, loadFixture, runPartGeometry }
