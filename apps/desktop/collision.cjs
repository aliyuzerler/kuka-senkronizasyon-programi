const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')

const root = path.resolve(__dirname, '..', '..')
const prefix = path.join(root, '.pixi', 'envs', 'default')
const python = path.join(prefix, process.platform === 'win32' ? 'python.exe' : 'bin/python')
const script = path.join(root, 'core', 'planning', 'collision_service.py')
const MODEL_SHA256 = '0162e3fc0e8cb70548fd789f6343388afaa3a812df7e08f529ce5ea78348c520'
const LAYOUT_SHA256 = 'af6d0977fb5bc7efee8c00730a37ea55688c5d8ca83f966228b85e90961976ce'
const PATH_SHA256 = '90c90cb29a6d8e68807c00862addd9437b789f8b7bf97d6c2fdc2a70caec1455'
const scenarios = ['clear', 'robot_robot', 'robot_part', 'robot_cell']

function validate(request) {
  if (!request || typeof request !== 'object' || Array.isArray(request) ||
      Object.keys(request).sort().join(',') !== 'command,robotCount,scenario,schemaVersion' ||
      request.schemaVersion !== 1 || request.command !== 'check_reference_collision' ||
      ![2, 6].includes(request.robotCount) || !scenarios.includes(request.scenario)) throw new Error('Collision request rejected')
  return request
}

function runCollision(input) {
  const request = validate(input)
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
    const timer = setTimeout(() => { child.kill(); finish(new Error('Collision timeout')) }, 15_000)
    child.on('error', finish)
    child.stdout.on('data', chunk => {
      output += chunk.toString()
      if (output.length > 100_000) { child.kill(); finish(new Error('Collision reply too large')) }
    })
    child.on('close', code => {
      try {
        const reply = JSON.parse(output.trim())
        if (code !== 0) throw new Error(reply.error || 'Collision process failed')
        if (reply.schemaVersion !== 1 || reply.command !== 'check_reference_collision' || reply.source !== 'illustrative_capsule_sweep' ||
            reply.mode !== 'reference_simulation' || reply.modelSha256 !== MODEL_SHA256 || reply.layoutSha256 !== LAYOUT_SHA256 ||
            reply.trajectoryFixtureSha256 !== PATH_SHA256 || reply.robotCount !== request.robotCount || reply.scenario !== request.scenario ||
            !['accepted', 'rejected'].includes(reply.result) || !reply.preview || !Array.isArray(reply.preview.robots) ||
            reply.preview.robots.length !== request.robotCount ||
            reply.preview.robots.some((robot, index) => robot.robotId !== `R${String(index + 1).padStart(2, '0')}` ||
              !Array.isArray(robot.chainPointsM) || robot.chainPointsM.length !== 8)) throw new Error('Invalid collision reply')
        finish(null, reply)
      } catch (error) { finish(error) }
    })
    child.stdin.end(JSON.stringify(request) + '\n')
  })
}

module.exports = { validate, runCollision }
