// Phase 15: deterministic virtual supervisor. No hardware, socket, or motion I/O.
const { createHash } = require('node:crypto')

const SCENARIOS = Object.freeze(['normal', 'coordinator_crash', 'link_loss', 'controller_freeze', 'data_corruption'])
const ACTIONS = Object.freeze(['none', 'acknowledge', 'restart'])
const NS_PER_MS = 1_000_000
const ms = value => value * NS_PER_MS

function validate(request) {
  if (!request || typeof request !== 'object' || Array.isArray(request) ||
      Object.keys(request).sort().join(',') !== 'command,operatorAction,robotCount,scenario,schemaVersion' ||
      request.schemaVersion !== 1 || request.command !== 'run_virtual_resilience' ||
      !Number.isInteger(request.robotCount) || request.robotCount < 1 || request.robotCount > 6 ||
      !SCENARIOS.includes(request.scenario) || !ACTIONS.includes(request.operatorAction) ||
      (request.scenario === 'normal' && request.operatorAction !== 'none')) throw new Error('Resilience request rejected')
  return request
}

function checksum(message) {
  return createHash('sha256').update(JSON.stringify(message)).digest('hex')
}

function runResilience(input) {
  const request = validate(input)
  const robots = Array.from({ length: request.robotCount }, (_, index) => ({
    id: `R${String(index + 1).padStart(2, '0')}`, state: 'waiting', health: 'healthy'
  }))
  const affectedRobotId = robots.at(-1).id
  const timeline = []
  let groupState = 'preparing'
  let coordinatorState = 'running'
  let restartLocked = false
  let runEpoch = 1
  let cancelReason = null
  let faultDetectedTimeNs = null
  let cancelTimeNs = null
  let firstStartTimeNs = null
  let restartTimeNs = null
  let checksumValid = null
  const record = (simTimeNs, action, outcome, robotId = null) => {
    if (timeline.length && simTimeNs < timeline.at(-1).simTimeNs) throw new Error('Nonmonotonic virtual time')
    timeline.push({ eventSeq: timeline.length + 1, simTimeNs, action, outcome, robotId,
      groupState, coordinatorState, restartLocked, runEpoch,
      robots: robots.map(robot => ({ ...robot })) })
  }
  const readyAndStart = (firstReadyMs, epoch) => {
    let lastReadyMs = firstReadyMs
    for (const [index, robot] of robots.entries()) {
      lastReadyMs = firstReadyMs + index * 5
      robot.state = 'ready'
      record(ms(lastReadyMs), 'ready', 'accepted', robot.id)
    }
    groupState = 'scheduled'
    record(ms(lastReadyMs), 'barrier', 'released')
    const startTimeNs = ms(lastReadyMs + 15)
    groupState = 'running'
    robots.forEach(robot => { robot.state = 'running' })
    record(startTimeNs, 'start', 'released')
    if (epoch === 1) firstStartTimeNs = startTimeNs
    else restartTimeNs = startTimeNs
    return startTimeNs
  }
  record(0, 'created', 'accepted')
  const firstStart = readyAndStart(10, 1)
  if (request.scenario === 'normal') {
    groupState = 'completed'
    robots.forEach(robot => { robot.state = 'completed' })
    record(firstStart + ms(100), 'complete', 'accepted')
  } else {
    const faultTimeNs = ms(70)
    const target = robots.at(-1)
    let detectionTimeNs = ms(90)
    let detectionAction
    if (request.scenario === 'coordinator_crash') {
      coordinatorState = 'crashed'
      detectionAction = 'supervisor_heartbeat_timeout'
      record(faultTimeNs, 'coordinator_crash_injected', 'heartbeat_stopped')
    } else if (request.scenario === 'link_loss') {
      target.health = 'disconnected'
      detectionAction = 'link_timeout'
      record(faultTimeNs, 'link_loss_injected', 'messages_stopped', target.id)
    } else if (request.scenario === 'controller_freeze') {
      target.health = 'frozen'
      detectionAction = 'controller_heartbeat_timeout'
      record(faultTimeNs, 'controller_freeze_injected', 'heartbeat_stopped', target.id)
    } else {
      const original = { robotId: target.id, sequence: 4, state: 'running' }
      const received = { ...original, sequence: 5 }
      checksumValid = checksum(original) === checksum(received)
      if (checksumValid) throw new Error('Corrupt fixture unexpectedly passed checksum')
      target.health = 'corrupt_data'
      detectionTimeNs = faultTimeNs
      detectionAction = 'checksum_mismatch'
      record(faultTimeNs, 'data_corruption_injected', 'checksum_invalid', target.id)
    }
    faultDetectedTimeNs = detectionTimeNs
    record(detectionTimeNs, detectionAction, 'fault_detected', request.scenario === 'coordinator_crash' ? null : target.id)
    groupState = 'cancelled'
    restartLocked = true
    cancelReason = request.scenario
    cancelTimeNs = detectionTimeNs
    robots.forEach(robot => { robot.state = 'cancelled' })
    record(detectionTimeNs, 'group_cancelled', 'restart_locked')
    record(detectionTimeNs + ms(10), 'automatic_restart_attempt', 'blocked_by_interlock')
    if (request.operatorAction !== 'none') {
      coordinatorState = 'running'
      robots.forEach(robot => { robot.health = 'healthy' })
      record(detectionTimeNs + ms(20), 'fault_clear_injected', 'conditions_restored')
      restartLocked = false
      record(detectionTimeNs + ms(30), 'operator_acknowledged', 'interlock_released')
      if (request.operatorAction === 'restart') {
        runEpoch = 2
        groupState = 'preparing'
        robots.forEach(robot => { robot.state = 'waiting' })
        record(detectionTimeNs + ms(40), 'manual_restart_requested', 'accepted')
        const secondStart = readyAndStart(detectionTimeNs / NS_PER_MS + 50, 2)
        groupState = 'completed'
        robots.forEach(robot => { robot.state = 'completed' })
        record(secondStart + ms(100), 'complete', 'accepted')
      }
    }
  }
  return { schemaVersion: 1, command: 'run_virtual_resilience', mode: 'simulation', source: 'virtual_supervisor_model',
    robotCount: request.robotCount, scenario: request.scenario, operatorAction: request.operatorAction,
    assumptions: { readyFirstNs: ms(10), readySpacingNs: ms(5), startDelayNs: ms(15),
      injectedFaultTimeNs: request.scenario === 'normal' ? null : ms(70),
      heartbeatOrLinkTimeoutNs: ms(20), runDurationNs: ms(100) },
    affectedRobotId: request.scenario === 'coordinator_crash' || request.scenario === 'normal' ? null : affectedRobotId,
    checksumValid, groupState, coordinatorState, restartLocked, runEpoch, cancelReason, faultDetectedTimeNs,
    cancelTimeNs, firstStartTimeNs, restartTimeNs, finalSimTimeNs: timeline.at(-1).simTimeNs,
    robots, timeline }
}

module.exports = { SCENARIOS, ACTIONS, validate, checksum, runResilience }
