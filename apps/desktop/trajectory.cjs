const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const { spawn } = require('node:child_process')

const root = path.resolve(__dirname, '..', '..')
const prefix = path.join(root, '.pixi', 'envs', 'default')
const python = path.join(prefix, process.platform === 'win32' ? 'python.exe' : 'bin/python')
const script = path.join(root, 'core', 'planning', 'trajectory_service.py')
const fixture = path.join(root, 'scenarios', 'phase11-reference-paths.json')
const FIXTURE_SHA256 = '90c90cb29a6d8e68807c00862addd9437b789f8b7bf97d6c2fdc2a70caec1455'
const MODEL_SHA256 = '0162e3fc0e8cb70548fd789f6343388afaa3a812df7e08f529ce5ea78348c520'

function validate(request) {
  if (!request || typeof request !== 'object' || Array.isArray(request) ||
      Object.keys(request).sort().join(',') !== 'command,requestedDurationNs,robotCount,schemaVersion' ||
      request.schemaVersion !== 1 || request.command !== 'plan_reference_fixture' ||
      !Number.isInteger(request.robotCount) || request.robotCount < 1 || request.robotCount > 6 ||
      ![null, 1_000_000_000, 2_000_000_000, 3_000_000_000].includes(request.requestedDurationNs)) {
    throw new Error('Trajectory request rejected')
  }
  return request
}

function loadFixture() {
  const bytes = fs.readFileSync(fixture)
  if (crypto.createHash('sha256').update(bytes).digest('hex') !== FIXTURE_SHA256) throw new Error('Trajectory fixture hash mismatch')
  const data = JSON.parse(bytes.toString('utf8'))
  if (data.schemaVersion !== 1 || data.modelId !== 'reference-kr6r900sixx' || data.robotCount !== 6 ||
      !Array.isArray(data.paths) || data.paths.length !== 6) throw new Error('Invalid trajectory fixture')
  return data
}

function runTrajectory(input) {
  const request = validate(input)
  const data = loadFixture()
  const payload = { ...data, robotCount: request.robotCount, paths: data.paths.slice(0, request.robotCount) }
  if (request.requestedDurationNs !== null) payload.requestedDurationNs = request.requestedDurationNs
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(python)) return reject(new Error('Pinocchio ortamı kurulu değil; pixi install gerekli'))
    const env = { ...process.env, PATH: path.join(prefix, 'Library', 'bin') + path.delimiter + process.env.PATH }
    const child = spawn(python, [script], { windowsHide: true, env, stdio: ['pipe', 'pipe', 'pipe'] })
    let output = ''
    let settled = false
    const finish = (err, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (err) reject(err)
      else resolve(value)
    }
    const timer = setTimeout(() => { child.kill(); finish(new Error('Trajectory timeout')) }, 15_000)
    child.on('error', finish)
    child.stdout.on('data', chunk => {
      output += chunk.toString()
      if (output.length > 1_000_000) { child.kill(); finish(new Error('Trajectory reply too large')) }
    })
    child.on('close', code => {
      try {
        const reply = JSON.parse(output.trim())
        if (code !== 0) throw new Error(reply.error || 'Trajectory process failed')
        if (reply.schemaVersion !== 1 || reply.mode !== 'reference_simulation' || reply.source !== 'public_reference_urdf' ||
            reply.modelSha256 !== MODEL_SHA256 || reply.robotCount !== request.robotCount || reply.sampleCount !== 21 ||
            !Array.isArray(reply.paths) || reply.paths.length !== request.robotCount ||
            reply.paths.some((item, i) => item.robotId !== `R${String(i + 1).padStart(2, '0')}` || !Array.isArray(item.samples) || item.samples.length !== 21)) {
          throw new Error('Invalid trajectory reply')
        }
        finish(null, reply)
      } catch (e) { finish(e) }
    })
    child.stdin.end(JSON.stringify(payload) + '\n')
  })
}

module.exports = { FIXTURE_SHA256, validate, loadFixture, runTrajectory }
