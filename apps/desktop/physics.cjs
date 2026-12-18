const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')

const root = path.resolve(__dirname, '..', '..')
const prefix = path.join(root, '.pixi', 'envs', 'default')
const python = path.join(prefix, process.platform === 'win32' ? 'python.exe' : 'bin/python')
const script = path.join(root, 'core', 'physics', 'drop_fixture.py')
const FIXTURE_SHA256 = 'edae7bbb0da8ab0a276df0410e400e9252fe8211cee87db778105fc98148463a'

function validate(request) {
  if (!request || typeof request !== 'object' || Array.isArray(request) ||
      Object.keys(request).sort().join(',') !== 'command,schemaVersion,steps' ||
      request.schemaVersion !== 1 || request.command !== 'drop_fixture' ||
      !Number.isInteger(request.steps) || request.steps < 1 || request.steps > 300) {
    throw new Error('Physics request rejected')
  }
}

function runPhysicsFixture(request) {
  validate(request)
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(python)) return reject(new Error('MuJoCo ortamı kurulu değil; pixi install gerekli'))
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
    const timer = setTimeout(() => { child.kill(); finish(new Error('Physics timeout')) }, 5000)
    child.on('error', finish)
    child.stdout.on('data', chunk => {
      output += chunk.toString()
      if (output.length > 200_000) { child.kill(); finish(new Error('Physics reply too large')) }
    })
    child.on('close', code => {
      try {
        const reply = JSON.parse(output.trim())
        if (code !== 0) throw new Error(reply.error || 'Physics process failed')
        if (reply.schemaVersion !== 1 || reply.command !== 'drop_fixture' || reply.source !== 'illustrative_physics_fixture' ||
            reply.engine !== 'MuJoCo' || reply.fixtureSha256 !== FIXTURE_SHA256 || !Array.isArray(reply.frames) ||
            reply.frames.length !== request.steps + 1) throw new Error('Invalid physics reply')
        finish(null, reply)
      } catch (e) { finish(e) }
    })
    child.stdin.end(JSON.stringify(request) + '\n')
  })
}
module.exports = { FIXTURE_SHA256, validate, runPhysicsFixture }
