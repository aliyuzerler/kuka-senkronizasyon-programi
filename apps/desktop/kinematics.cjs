const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')

const root = path.resolve(__dirname, '..', '..')
const prefix = path.join(root, '.pixi', 'envs', 'default')
const python = path.join(prefix, process.platform === 'win32' ? 'python.exe' : 'bin/python')
const script = path.join(root, 'core', 'kinematics', 'reference_service.py')
const MODEL_ID = 'reference-kr6r900sixx'
const HASH = '0162e3fc0e8cb70548fd789f6343388afaa3a812df7e08f529ce5ea78348c520'
const LAYOUT_SHA256 = 'af6d0977fb5bc7efee8c00730a37ea55688c5d8ca83f966228b85e90961976ce'

function validVector(value, n) {
  return Array.isArray(value) && value.length === n && value.every(x => typeof x === 'number' && Number.isFinite(x))
}
function validPose(value) {
  return value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).sort().join(',') === 'rotationMatrix,translationM' &&
    validVector(value.translationM, 3) && Array.isArray(value.rotationMatrix) && value.rotationMatrix.length === 3 &&
    value.rotationMatrix.every(row => validVector(row, 3))
}
function validate(request) {
  if (!request || typeof request !== 'object' || Array.isArray(request) || request.schemaVersion !== 1 || request.modelId !== MODEL_ID) throw new Error('Kinematics request rejected')
  const keys = Object.keys(request).sort().join(',')
  if (request.command === 'model' && keys === 'command,modelId,schemaVersion') return
  if (request.command === 'fk' && keys === 'command,jointRadians,modelId,schemaVersion' && validVector(request.jointRadians, 6)) return
  if (request.command === 'ik' && keys === 'command,modelId,schemaVersion,seedRadians,targetBaseToTool0' &&
      validVector(request.seedRadians, 6) && validPose(request.targetBaseToTool0)) return
  if (request.command === 'scene' && keys === 'command,jointRadians,modelId,robotCount,schemaVersion' &&
      Number.isInteger(request.robotCount) && request.robotCount >= 1 && request.robotCount <= 6 && validVector(request.jointRadians, 6)) return
  if (request.command === 'scene_samples' && keys === 'command,jointRadiansByRobot,modelId,robotCount,schemaVersion' &&
      Number.isInteger(request.robotCount) && request.robotCount >= 1 && request.robotCount <= 6 &&
      Array.isArray(request.jointRadiansByRobot) && request.jointRadiansByRobot.length === request.robotCount &&
      request.jointRadiansByRobot.every(joints => validVector(joints, 6))) return
  throw new Error('Kinematics request rejected')
}

function runReferenceKinematics(request) {
  validate(request)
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
    const timer = setTimeout(() => { child.kill(); finish(new Error('Kinematics timeout')) }, 5000)
    child.on('error', finish)
    child.stdout.on('data', chunk => {
      output += chunk.toString()
      if (output.length > 32_000) { child.kill(); finish(new Error('Kinematics reply too large')) }
    })
    child.on('close', code => {
      try {
        const reply = JSON.parse(output.trim())
        if (code !== 0) throw new Error(reply.error || 'Kinematics process failed')
        if (reply.schemaVersion !== 1 || reply.modelId !== MODEL_ID || reply.mode !== 'reference_simulation' || reply.modelSha256 !== HASH) throw new Error('Invalid kinematics reply')
        if (['scene', 'scene_samples'].includes(request.command) && (reply.layoutSha256 !== LAYOUT_SHA256 || reply.robotCount !== request.robotCount ||
            !Array.isArray(reply.robots) || reply.robots.length !== request.robotCount)) throw new Error('Invalid scene reply')
        finish(null, reply)
      } catch (e) { finish(e) }
    })
    child.stdin.end(JSON.stringify(request) + '\n')
  })
}
module.exports = { MODEL_ID, validate, runReferenceKinematics }
