const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')

const root = path.resolve(__dirname, '..', '..')
const prefix = path.join(root, '.pixi', 'envs', 'default')
const python = path.join(prefix, process.platform === 'win32' ? 'python.exe' : 'bin/python')
const script = path.join(root, 'core', 'physics', 'grip_fixture.py')
const FIXTURE_SHA256 = '5a352903cae32b8923cfa539335764f9b84ca9db603245ffef87849b341c1887'
const modes = ['rigid', 'contact', 'grip_loss', 'com_shift', 'overconstraint']

function validate(request) {
  if (!request || typeof request !== 'object' || Array.isArray(request) ||
      Object.keys(request).sort().join(',') !== 'command,gripCount,mode,schemaVersion' ||
      request.schemaVersion !== 1 || request.command !== 'grip_fixture' ||
      ![2, 6].includes(request.gripCount) || !modes.includes(request.mode)) throw new Error('Grip request rejected')
  return request
}

function runGrip(input) {
  const request = validate(input)
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(python)) return reject(new Error('MuJoCo ortamı kurulu değil; pixi install gerekli'))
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
    const timer = setTimeout(() => { child.kill(); finish(new Error('Grip timeout')) }, 10_000)
    child.on('error', finish)
    child.stdout.on('data', chunk => {
      output += chunk.toString()
      if (output.length > 200_000) { child.kill(); finish(new Error('Grip reply too large')) }
    })
    child.on('close', code => {
      try {
        const reply = JSON.parse(output.trim())
        if (code !== 0) throw new Error(reply.error || 'Grip process failed')
        if (reply.schemaVersion !== 1 || reply.command !== 'grip_fixture' || reply.source !== 'illustrative_grip_fixture' ||
            reply.engine !== 'MuJoCo' || reply.fixtureSha256 !== FIXTURE_SHA256 ||
            reply.gripCount !== request.gripCount || reply.mode !== request.mode || reply.timestepNs !== 5_000_000 ||
            !Array.isArray(reply.frames) || reply.frames.length !== 6 ||
            reply.frames.some(frame => !Array.isArray(frame.gripForceWorldN) || frame.gripForceWorldN.length !== request.gripCount)) {
          throw new Error('Invalid grip reply')
        }
        finish(null, reply)
      } catch (error) { finish(error) }
    })
    child.stdin.end(JSON.stringify(request) + '\n')
  })
}

module.exports = { FIXTURE_SHA256, validate, runGrip }
