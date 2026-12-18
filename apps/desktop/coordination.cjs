// Phase 10: deterministic virtual barrier. This module has no network or robot I/O.
const SCENARIOS = Object.freeze(['normal', 'delayed_ready', 'missing_ready', 'duplicate_ready', 'timeout', 'group_cancel'])
const READY_DEADLINE_NS = 100_000_000
const START_DELAY_NS = 15_000_000
const RUN_DURATION_NS = 100_000_000

function validate(request) {
  if (!request || typeof request !== 'object' || Array.isArray(request) ||
      Object.keys(request).sort().join(',') !== 'command,robotCount,scenario,schemaVersion' ||
      request.schemaVersion !== 1 || request.command !== 'coordinate_virtual' ||
      !Number.isInteger(request.robotCount) || request.robotCount < 1 || request.robotCount > 6 ||
      !SCENARIOS.includes(request.scenario)) throw new Error('Coordination request rejected')
  return request
}

function runCoordination(input) {
  const request = validate(input)
  const robots = Array.from({ length: request.robotCount }, (_, index) => ({ id: `R${String(index + 1).padStart(2, '0')}`, state: 'waiting' }))
  const queue = [{ atNs: READY_DEADLINE_NS, kind: 'deadline' }]
  for (let index = 0; index < robots.length; index++) {
    if (request.scenario === 'missing_ready' && index === robots.length - 1) continue
    const atNs = index === robots.length - 1 && request.scenario === 'delayed_ready' ? 80_000_000
      : index === robots.length - 1 && request.scenario === 'timeout' ? 120_000_000
        : 10_000_000 + index * 5_000_000
    queue.push({ atNs, kind: 'ready', robotId: robots[index].id })
  }
  if (request.scenario === 'duplicate_ready') queue.push({ atNs: 12_000_000, kind: 'ready', robotId: 'R01' })

  const timeline = []
  const readyIds = new Set()
  let groupState = 'awaiting_ready'
  let barrierTimeNs = null
  let scheduledStartTimeNs = null
  let commonStartTimeNs = null
  let completionTimeNs = null
  let cancelTimeNs = null
  let cancelReason = null
  const record = (simTimeNs, action, robotId, outcome) => timeline.push({ simTimeNs, action, robotId, outcome, groupState,
    readyCount: readyIds.size, robots: robots.map(robot => ({ ...robot })) })
  record(0, 'created', null, 'accepted')

  const priority = { ready: 0, deadline: 1, cancel: 2, start: 3, complete: 4 }
  while (queue.length) {
    queue.sort((a, b) => a.atNs - b.atNs || priority[a.kind] - priority[b.kind] || (a.robotId || '').localeCompare(b.robotId || ''))
    const event = queue.shift()
    const now = event.atNs
    if (event.kind === 'ready') {
      if (groupState === 'cancelled') { record(now, 'ready', event.robotId, 'ignored_after_cancel'); continue }
      if (readyIds.has(event.robotId)) { record(now, 'ready', event.robotId, 'duplicate_ignored'); continue }
      if (groupState !== 'awaiting_ready') { record(now, 'ready', event.robotId, 'ignored_after_barrier'); continue }
      readyIds.add(event.robotId)
      robots.find(robot => robot.id === event.robotId).state = 'ready'
      record(now, 'ready', event.robotId, 'accepted')
      if (readyIds.size === robots.length) {
        barrierTimeNs = now
        groupState = 'barrier_released'
        record(now, 'barrier', null, 'released')
        scheduledStartTimeNs = now + START_DELAY_NS
        groupState = 'scheduled'
        record(now, 'start_scheduled', null, 'accepted')
        queue.push({ atNs: scheduledStartTimeNs, kind: 'start' })
        if (request.scenario === 'group_cancel') queue.push({ atNs: scheduledStartTimeNs - 5_000_000, kind: 'cancel' })
      }
      continue
    }
    if (event.kind === 'deadline') {
      if (groupState !== 'awaiting_ready') continue
      groupState = 'cancelled'; cancelReason = 'ready_timeout'; cancelTimeNs = now
      robots.forEach(robot => { robot.state = 'cancelled' })
      record(now, 'deadline', null, 'group_cancelled')
      continue
    }
    if (event.kind === 'cancel') {
      if (groupState !== 'scheduled') continue
      groupState = 'cancelled'; cancelReason = 'operator_cancelled'; cancelTimeNs = now
      robots.forEach(robot => { robot.state = 'cancelled' })
      record(now, 'cancel', null, 'group_cancelled')
      continue
    }
    if (event.kind === 'start') {
      if (groupState === 'cancelled') { record(now, 'start', null, 'ignored_after_cancel'); continue }
      if (groupState !== 'scheduled' || readyIds.size !== robots.length) throw new Error('Invalid virtual barrier state')
      commonStartTimeNs = now; groupState = 'running'
      robots.forEach(robot => { robot.state = 'running' })
      record(now, 'start', null, 'released')
      queue.push({ atNs: now + RUN_DURATION_NS, kind: 'complete' })
      continue
    }
    if (event.kind === 'complete') {
      if (groupState !== 'running') throw new Error('Invalid virtual completion state')
      completionTimeNs = now; groupState = 'completed'
      robots.forEach(robot => { robot.state = 'completed' })
      record(now, 'complete', null, 'accepted')
    }
  }
  return { schemaVersion: 1, mode: 'simulation', source: 'virtual_barrier_model', robotCount: request.robotCount,
    scenario: request.scenario, assumptions: { readyDeadlineNs: READY_DEADLINE_NS, startDelayNs: START_DELAY_NS,
      runDurationNs: RUN_DURATION_NS, baselineReadyFirstNs: 10_000_000, baselineReadySpacingNs: 5_000_000 },
    groupState, readyRobotIds: [...readyIds], barrierTimeNs, scheduledStartTimeNs, commonStartTimeNs,
    completionTimeNs, cancelTimeNs, cancelReason, finalSimTimeNs: timeline.at(-1).simTimeNs,
    robots, timeline }
}

module.exports = { SCENARIOS, validate, runCoordination }
