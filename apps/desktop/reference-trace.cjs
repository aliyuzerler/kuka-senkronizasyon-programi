const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')

const TRACE_SHA256 = '74955bfd81a5132fbd268b2b21b264960dfe18b822e600d1b935d1423034ec70'
const tracePath = path.resolve(__dirname, '..', '..', 'scenarios', 'phase08-reference-joint-trace.json')

function loadReferenceJointTrace() {
  const bytes = fs.readFileSync(tracePath)
  if (crypto.createHash('sha256').update(bytes).digest('hex') !== TRACE_SHA256) throw new Error('Reference trace hash mismatch')
  const trace = JSON.parse(bytes.toString('utf8'))
  if (trace.schemaVersion !== 1 || trace.source !== 'illustrative_joint_samples' ||
      trace.modelId !== 'reference-kr6r900sixx' || trace.robotCount !== 6 ||
      !Array.isArray(trace.samples) || trace.samples.length !== 3 ||
      trace.samples.some((sample, index) => sample.sequence !== index + 1 || sample.sampleTimeNs !== index * 1_000_000_000 ||
        !Array.isArray(sample.jointRadiansByRobot) || sample.jointRadiansByRobot.length !== 6 ||
        sample.jointRadiansByRobot.some(joints => !Array.isArray(joints) || joints.length !== 6 || joints.some(value => typeof value !== 'number' || !Number.isFinite(value))))) {
    throw new Error('Invalid reference trace')
  }
  return { ...trace, traceSha256: TRACE_SHA256 }
}

module.exports = { TRACE_SHA256, loadReferenceJointTrace }
