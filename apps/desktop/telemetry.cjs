const ROBOT_ID = /^R0[1-6]$/
const STATES = new Set(['disconnected', 'idle', 'ready', 'running', 'completed'])
const QUALITIES = new Set(['good', 'stale', 'disconnected'])
const DELAY_THRESHOLD_NS = 250_000_000

function validSample(sample) {
  if (!sample || typeof sample !== 'object' || Array.isArray(sample) ||
      Object.keys(sample).sort().join(',') !== 'adapterSequence,alarms,controllerMode,io,jointRad,mode,quality,receiveTimeNs,robotId,sampleTimeNs,schemaVersion,sequence,source,stage,state,tcpPose' ||
      sample.schemaVersion !== 1 || sample.source !== 'simulation' || sample.mode !== 'simulation' ||
      !ROBOT_ID.test(sample.robotId) || !Number.isSafeInteger(sample.sequence) || sample.sequence < 1 ||
      !Number.isSafeInteger(sample.adapterSequence) || sample.adapterSequence < 0 ||
      !Number.isSafeInteger(sample.sampleTimeNs) || sample.sampleTimeNs < 0 ||
      !Number.isSafeInteger(sample.receiveTimeNs) || sample.receiveTimeNs < sample.sampleTimeNs ||
      !STATES.has(sample.state) || !QUALITIES.has(sample.quality) ||
      typeof sample.stage !== 'string' || !/^[a-z_]{1,32}$/.test(sample.stage) ||
      sample.jointRad !== null || sample.tcpPose !== null || sample.io !== null || sample.controllerMode !== null ||
      !Array.isArray(sample.alarms) || sample.alarms.length !== 0) throw new Error('Invalid telemetry sample v1')
  return sample
}

function projectScenario(scenario) {
  if (!scenario || scenario.schemaVersion !== 1 || scenario.mode !== 'simulation' ||
      !Number.isInteger(scenario.robotCount) || scenario.robotCount < 1 || scenario.robotCount > 6 ||
      !['none', 'disconnect', 'stale', 'reconnect'].includes(scenario.fault) ||
      !Array.isArray(scenario.timeline) || scenario.timeline.length < 1 || scenario.timeline.length > 100) throw new Error('Invalid simulation scenario')
  const samples = []
  const sequences = new Map()
  for (const step of scenario.timeline) {
    if (!step || !Number.isSafeInteger(step.simTimeNs) || step.simTimeNs < 0 ||
        !Array.isArray(step.robots) || step.robots.length !== scenario.robotCount || typeof step.stage !== 'string') throw new Error('Invalid simulation step')
    const seen = new Set()
    for (const robot of step.robots) {
      if (!robot || !ROBOT_ID.test(robot.id) || seen.has(robot.id) ||
          robot.source !== 'simulation' || robot.simTimeNs !== step.simTimeNs ||
          !Number.isSafeInteger(robot.sequence) || robot.sequence < 0) throw new Error('Invalid simulation robot snapshot')
      seen.add(robot.id)
      const sequence = (sequences.get(robot.id) ?? 0) + 1
      sequences.set(robot.id, sequence)
      samples.push(validSample({ schemaVersion: 1, source: 'simulation', mode: 'simulation',
        robotId: robot.id, sequence, adapterSequence: robot.sequence,
        sampleTimeNs: robot.simTimeNs, receiveTimeNs: robot.simTimeNs,
        stage: step.stage, state: robot.state, quality: robot.quality,
        jointRad: null, tcpPose: null, io: null, controllerMode: null, alarms: [] }))
    }
  }
  return samples
}

function analyzeTelemetry(samples, delayThresholdNs = DELAY_THRESHOLD_NS) {
  if (!Array.isArray(samples) || samples.length > 100_000 ||
      !Number.isSafeInteger(delayThresholdNs) || delayThresholdNs < 0) throw new Error('Invalid telemetry analysis request')
  const previous = new Map()
  const diagnostics = []
  for (const [index, raw] of samples.entries()) {
    const sample = validSample(raw)
    const last = previous.get(sample.robotId)
    const expected = last ? last.sequence + 1 : 1
    if (sample.sequence > expected) diagnostics.push({ index, robotId: sample.robotId, kind: 'missing', firstSequence: expected, lastSequence: sample.sequence - 1 })
    if (last && sample.sequence === last.sequence) diagnostics.push({ index, robotId: sample.robotId, kind: 'duplicate', sequence: sample.sequence })
    if (last && sample.sequence < last.sequence) diagnostics.push({ index, robotId: sample.robotId, kind: 'out_of_order', sequence: sample.sequence })
    if (last && sample.receiveTimeNs < last.receiveTimeNs) diagnostics.push({ index, robotId: sample.robotId, kind: 'receive_time_regression', sequence: sample.sequence })
    const delayNs = sample.receiveTimeNs - sample.sampleTimeNs
    if (delayNs > delayThresholdNs) diagnostics.push({ index, robotId: sample.robotId, kind: 'delayed', sequence: sample.sequence, delayNs })
    if (sample.quality !== 'good') diagnostics.push({ index, robotId: sample.robotId, kind: 'quality', sequence: sample.sequence, quality: sample.quality })
    previous.set(sample.robotId, { sequence: Math.max(last?.sequence ?? 0, sample.sequence), receiveTimeNs: sample.receiveTimeNs })
  }
  return { schemaVersion: 1, source: 'simulation', sampleCount: samples.length, diagnostics }
}

module.exports = { validSample, projectScenario, analyzeTelemetry, DELAY_THRESHOLD_NS }
